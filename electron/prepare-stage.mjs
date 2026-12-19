import fs from 'fs';
import path from 'path';

fs.rmSync('electron-stage', { recursive: true, force: true });
fs.mkdirSync('electron-stage', { recursive: true });
fs.cpSync('dist', path.join('electron-stage', 'dist'), {
  recursive: true,
  filter: (src) => !src.includes(`${path.sep}downloads`) && !src.endsWith('/downloads'),
});
fs.copyFileSync(path.join('electron', 'main.cjs'), path.join('electron-stage', 'main.cjs'));
fs.copyFileSync(path.join('electron', 'preload.cjs'), path.join('electron-stage', 'preload.cjs'));

let electronVer = '35.1.5';
for (const candidate of [
  path.join('node_modules', 'electron', 'package.json'),
  '/tmp/eb-pack/node_modules/electron/package.json',
]) {
  if (fs.existsSync(candidate)) {
    electronVer = JSON.parse(fs.readFileSync(candidate, 'utf8')).version;
    break;
  }
}

const pkg = {
  name: 'sonarplay-pro',
  version: '1.0.0',
  description: 'SonarPlay Pro - Low-Latency Game Soundplay DSP & 360 Spatial Calibration',
  author: 'SonarPlay Pro',
  main: 'main.cjs',
  devDependencies: {
    electron: electronVer,
  },
  build: {
    appId: 'com.sonarplay.pro',
    productName: 'SonarPlay Pro',
    electronVersion: electronVer,
    npmRebuild: false,
    nodeGypRebuild: false,
    directories: {
      output: '../release',
    },
    files: ['dist/**/*', 'main.cjs', 'preload.cjs', 'package.json'],
    win: {
      signAndEditExecutable: false,
      requestedExecutionLevel: 'asInvoker',
      artifactName: 'SonarPlay-Pro-${version}-Win64.${ext}',
      target: [
        { target: 'portable', arch: ['x64'] },
        { target: 'zip', arch: ['x64'] },
        { target: 'nsis', arch: ['x64'] },
      ],
    },
    portable: {
      requestExecutionLevel: 'user',
      artifactName: 'SonarPlay-Pro-${version}-Portable.${ext}',
    },
    nsis: {
      oneClick: false,
      allowToChangeInstallationDirectory: true,
      artifactName: 'SonarPlay-Pro-${version}-Setup.${ext}',
    },
  },
};

fs.writeFileSync(
  path.join('electron-stage', 'package.json'),
  JSON.stringify(pkg, null, 2),
  'utf8'
);
