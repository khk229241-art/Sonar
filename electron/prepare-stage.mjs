import fs from 'fs';
import path from 'path';

fs.rmSync('electron-stage', { recursive: true, force: true });
fs.mkdirSync('electron-stage', { recursive: true });
fs.cpSync('dist', path.join('electron-stage', 'dist'), { recursive: true });
fs.copyFileSync(path.join('electron', 'main.cjs'), path.join('electron-stage', 'main.cjs'));

const electronVer = JSON.parse(
  fs.readFileSync(path.join('node_modules', 'electron', 'package.json'), 'utf8')
).version;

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
    npmRebuild: false,
    nodeGypRebuild: false,
    directories: {
      output: '../release',
    },
    files: ['dist/**/*', 'main.cjs', 'package.json'],
    win: {
      signAndEditExecutable: false,
      target: [
        { target: 'portable', arch: ['x64'] },
        { target: 'nsis', arch: ['x64'] },
      ],
    },
    portable: {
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
