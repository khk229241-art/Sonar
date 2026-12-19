const { app, BrowserWindow, desktopCapturer, ipcMain, session, shell } = require('electron');
const { exec, execFile } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const os = require('os');

// Prevent two SonarPlay Pro instances from running simultaneously and causing double audio
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

// Low-latency & uninterrupted background audio switches
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-features', 'WebRtcAllowInputVolumeAdjustment');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const APO_BASE_DIR = 'C:\\Program Files\\EqualizerAPO';
const APO_CONFIG_DIR = path.join(APO_BASE_DIR, 'config');
const APO_CONFIG_FILE = path.join(APO_CONFIG_DIR, 'config.txt');
const APO_BACKUP_FILE = path.join(APO_CONFIG_DIR, 'config.sonarplay.backup.txt');
const APO_CONFIGURATOR = path.join(APO_BASE_DIR, 'Configurator.exe');

let localServer = null;
let mainWindow = null;

function execPromise(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { windowsHide: true }, (err, stdout) => {
      resolve({ ok: !err, stdout: stdout || '' });
    });
  });
}

function runElevatedCmd(cmdArgs) {
  return new Promise((resolve) => {
    const escaped = cmdArgs.replace(/'/g, "''");
    const psCmd = `powershell -NoProfile -Command "Start-Process -FilePath 'cmd.exe' -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '/c ${escaped}'"`;
    exec(psCmd, { windowsHide: true }, (err) => {
      resolve(!err);
    });
  });
}

function startStaticServer(distDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(distDir, safeRel === '/' || safeRel === '\\' ? 'index.html' : safeRel);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, '127.0.0.1', () => {
      localServer = server;
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

function registerIpcHandlers() {
  ipcMain.handle('sonar:check-apo', async () => {
    const installed = fs.existsSync(APO_CONFIG_DIR);
    const hasBackup = fs.existsSync(APO_BACKUP_FILE);
    const hasConfigurator = fs.existsSync(APO_CONFIGURATOR);

    let isAdmin = false;
    let hasVbCable = false;
    if (process.platform === 'win32') {
      const adminCheck = await execPromise('net session');
      isAdmin = adminCheck.ok;
      const cableCheck = await execPromise(
        'powershell -NoProfile -Command "if (Get-PnpDevice -Class AudioEndpoint,MEDIA -ErrorAction SilentlyContinue | Where-Object { $_.FriendlyName -match \'VB-Audio|Virtual Cable|CABLE Input\' }) { \'YES\' }"'
      );
      hasVbCable = cableCheck.stdout.includes('YES');
    }

    return {
      installed,
      hasBackup,
      hasConfigurator,
      isAdmin,
      hasVbCable,
      configPath: APO_CONFIG_FILE,
    };
  });

  ipcMain.handle('sonar:apply-apo', async (_event, configText) => {
    if (!fs.existsSync(APO_CONFIG_DIR)) {
      return {
        ok: false,
        error:
          'EqualizerAPO가 설치되어 있지 않습니다 (C:\\Program Files\\EqualizerAPO). 설치 후 다시 적용하면 이중 소리 없이 0ms대로 작동합니다.',
      };
    }
    try {
      if (fs.existsSync(APO_CONFIG_FILE) && !fs.existsSync(APO_BACKUP_FILE)) {
        fs.copyFileSync(APO_CONFIG_FILE, APO_BACKUP_FILE);
      }
      fs.writeFileSync(APO_CONFIG_FILE, String(configText), 'utf8');
      return { ok: true, configPath: APO_CONFIG_FILE };
    } catch (err) {
      if (process.platform === 'win32') {
        const tmpFile = path.join(os.tmpdir(), `sonarplay-apo-${Date.now()}.txt`);
        try {
          fs.writeFileSync(tmpFile, String(configText), 'utf8');
          const backupStep =
            fs.existsSync(APO_CONFIG_FILE) && !fs.existsSync(APO_BACKUP_FILE)
              ? `copy /Y "${APO_CONFIG_FILE}" "${APO_BACKUP_FILE}" && `
              : '';
          const elevated = await runElevatedCmd(`${backupStep}copy /Y "${tmpFile}" "${APO_CONFIG_FILE}"`);
          try {
            fs.unlinkSync(tmpFile);
          } catch {
            // ignore cleanup error
          }
          if (elevated) {
            return { ok: true, configPath: APO_CONFIG_FILE };
          }
        } catch {
          // fall through to error return
        }
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : '관리자 권한 승인이 취소되었거나 config.txt를 쓰지 못했습니다.',
      };
    }
  });

  ipcMain.handle('sonar:restore-apo', async () => {
    if (!fs.existsSync(APO_BACKUP_FILE)) {
      return { ok: false, error: '저장된 백업 파일이 없습니다.' };
    }
    try {
      fs.copyFileSync(APO_BACKUP_FILE, APO_CONFIG_FILE);
      return { ok: true };
    } catch (err) {
      if (process.platform === 'win32') {
        const elevated = await runElevatedCmd(`copy /Y "${APO_BACKUP_FILE}" "${APO_CONFIG_FILE}"`);
        if (elevated) {
          return { ok: true };
        }
      }
      return { ok: false, error: err instanceof Error ? err.message : '복원 중 오류가 발생했습니다.' };
    }
  });

  ipcMain.handle('sonar:open-sound-settings', async () => {
    if (process.platform === 'win32') {
      await shell.openExternal('ms-settings:sound');
    }
    return { ok: true };
  });

  ipcMain.handle('sonar:open-app-volume', async () => {
    if (process.platform === 'win32') {
      await shell.openExternal('ms-settings:apps-volume');
    }
    return { ok: true };
  });

  ipcMain.handle('sonar:open-volume-mixer', () => {
    if (process.platform === 'win32') {
      exec('sndvol.exe', { windowsHide: true });
    }
    return { ok: true };
  });

  ipcMain.handle('sonar:open-apo-configurator', () => {
    if (process.platform === 'win32' && fs.existsSync(APO_CONFIGURATOR)) {
      execFile(APO_CONFIGURATOR, { windowsHide: false }, () => {});
      return { ok: true };
    }
    return { ok: false, error: 'EqualizerAPO Configurator를 찾을 수 없습니다.' };
  });

  ipcMain.handle('sonar:open-external', async (_event, url) => {
    if (typeof url === 'string' && /^https:\/\//i.test(url)) {
      await shell.openExternal(url);
      return { ok: true };
    }
    return { ok: false };
  });

  ipcMain.handle('sonar:elevate-priority', () => {
    if (process.platform === 'win32') {
      exec(
        `powershell -NoProfile -Command "Get-Process -Id ${process.pid} | ForEach-Object { $_.PriorityClass = 'High' }"`,
        { windowsHide: true }
      );
    }
    return { ok: true };
  });
}

async function createWindow() {
  const localDist = path.join(__dirname, 'dist');
  const parentDist = path.join(__dirname, '..', 'dist');
  const distDir = fs.existsSync(localDist) ? localDist : parentDist;
  const appUrl = await startStaticServer(distDir);

  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(true);
  });

  // Enable Windows system audio loopback capture excluding Electron's own output to prevent self-echo
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen'] });
      if (sources.length > 0) {
        callback({ video: sources[0], audio: 'loopback' });
        return;
      }
    } catch {
      // fallback if no source
    }
    callback({});
  });

  registerIpcHandlers();

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 680,
    title: 'SonarPlay Pro',
    backgroundColor: '#0B0E14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  // Elevate main audio process priority on Windows for minimum latency
  if (process.platform === 'win32') {
    exec(
      `powershell -NoProfile -Command "Get-Process -Id ${process.pid} | ForEach-Object { $_.PriorityClass = 'High' }"`,
      { windowsHide: true }
    );
  }

  await mainWindow.loadURL(appUrl);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

if (gotSingleInstanceLock) {
  app.whenReady().then(createWindow);
}

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
