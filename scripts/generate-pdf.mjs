import fs from 'fs';
import path from 'path';
import PDFDocument from '/tmp/pdf-pack/node_modules/pdfkit/js/pdfkit.js';

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 40, bottom: 40, left: 45, right: 45 },
  info: {
    Title: 'SonarPlay Pro 공식 사용자 설명서',
    Author: 'SonarPlay Pro',
    Subject: '모든 게임 발소리 증폭 & 360도 사운드플레이 매뉴얼',
  },
});

const fontRegular = '/tmp/fonts/NanumGothic.ttf';
const fontBold = '/tmp/fonts/NanumGothic-Bold.ttf';

doc.registerFont('Nanum', fontRegular);
doc.registerFont('NanumBold', fontBold);

const outPaths = [
  'public/manual.pdf',
  'docs/manual.pdf',
  'dist/manual.pdf',
];

for (const p of outPaths) {
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const writeStream = fs.createWriteStream(outPaths[0]);
doc.pipe(writeStream);

// Helpers
function pageHeader(title) {
  doc.font('NanumBold').fontSize(10).fillColor('#06B6D4').text('SONARPLAY PRO · TACTICAL AUDIO DSP & 360 CALIBRATION', { align: 'left' });
  doc.strokeColor('#1E293B').lineWidth(0.8).moveTo(45, doc.y + 4).lineTo(550, doc.y + 4).stroke();
  doc.moveDown(0.8);
}

// Cover / Hero
pageHeader();

doc.font('NanumBold').fontSize(22).fillColor('#0F172A').text('SonarPlay Pro 공식 사용자 설명서');
doc.font('Nanum').fontSize(12).fillColor('#475569').text('모든 PC 게임 발소리 증폭 · 360° 방향 인식 자동 보정 · Windows 최적화 가이드');
doc.moveDown(0.6);

const heroImg = 'src/assets/images/hero_tactical_headset_1797688405048.jpg';
if (fs.existsSync(heroImg)) {
  doc.image(heroImg, 45, doc.y, { width: 505, height: 160 });
  doc.y += 170;
}

// Section 1
doc.font('NanumBold').fontSize(14).fillColor('#0891B2').text('01. 초보자 3단계 빠른 시작');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  '1단계 [게임 프리셋 선택]: 발소리 증폭 콘솔에서 "모든 게임 공통", "델타 포스", "서든어택", "발로란트", "배틀그라운드" 등 전용 프리셋을 선택하거나 "+ 내 게임 추가"로 원하는 설정을 저장합니다.\n' +
  '2단계 [게임 소리 연결]: Windows 실행 파일 또는 웹 브라우저에서 "게임 오디오 연결"을 누르고 전체 화면 및 "시스템 오디오 공유"를 켭니다.\n' +
  '3단계 [360° 내 귀 보정]: "360° 방향 인식 보정" 탭에서 소리가 들리는 방향으로 화면을 돌린 뒤 Space를 누르면, 개인 청력 편향을 분석해 맞춤 EQ 커브가 자동 주입됩니다.',
  { lineGap: 3 }
);
doc.moveDown(1.2);

// Section 2
doc.font('NanumBold').fontSize(14).fillColor('#0891B2').text('02. 주요 게임별 사운드플레이 커브');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  '• 델타 포스 (Delta Force): 전차 포격과 로켓 폭음 등 75~520Hz 웅웅거림을 억제하고 180Hz 건물 침투 발소리를 극대화합니다.\n' +
  '• 서든어택 (Sudden Attack): 3.2kHz 고스트스텝, 무기 스왑, 재장전 금속음을 강조하고 TRG/AK 순간 총성을 1ms 리미터로 압축합니다.\n' +
  '• 발로란트 / 배그 / 타르코프: 뒤치기 침투음과 풀숲 바스락거림을 선명하게 부스팅하고 7.8kHz 귓바퀴 단서로 앞/뒤 구분을 명확히 합니다.',
  { lineGap: 3 }
);
doc.moveDown(1.2);

// Page 2
doc.addPage();
pageHeader();

// Section 3
doc.font('NanumBold').fontSize(14).fillColor('#0891B2').text('03. 이중 소리(메아리) 방지 & 관리자 드라이버 적용');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  '게임 소리와 SonarPlay 증폭 소리가 동시에 들려 소리가 울리는 현상을 막으려면 아래 2가지 중 하나를 선택하세요.\n' +
  '1. 관리자 드라이버 직접 적용 (권장 · 이중 소리 0% · <1ms 지연): 데스크톱 앱에서 "관리자 드라이버 직접 적용(EqualizerAPO)"을 누르면 기존 실시간 루프백을 자동 종료하고 Windows 오디오 드라이버에 직접 필터를 주입합니다.\n' +
  '2. 가상 케이블 분리: Windows 소리 설정에서 게임 출력을 CABLE Input으로 보내고 SonarPlay에서 해당 케이블 소리만 헤드셋으로 출력합니다.',
  { lineGap: 3 }
);
doc.moveDown(1.2);

const panelImg = 'src/assets/images/acoustic_chamber_panel_1797688404767.jpg';
if (fs.existsSync(panelImg)) {
  doc.image(panelImg, 45, doc.y, { width: 505, height: 130 });
  doc.y += 140;
}

// Section 4
doc.font('NanumBold').fontSize(14).fillColor('#DC2626').text('04. Windows PC 보호(SmartScreen) 및 백신 잠시 끄기 & 다시 켜기');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  '오픈소스 개인 개발 프로그램은 유료 기업 인증서가 없어 첫 실행 시 "Windows의 PC 보호(SmartScreen)" 또는 백신 차단이 발생할 수 있습니다. 아래 방법으로 안전하게 실행할 수 있습니다.',
  { lineGap: 3 }
);
doc.moveDown(0.6);

doc.font('NanumBold').fontSize(11).fillColor('#0F172A').text('방법 A. 가장 안전한 파일 단위 차단 해제 (보호 기능 끄지 않아도 됨)');
doc.font('Nanum').fontSize(10).fillColor('#475569').text(
  '• 탐색기: SonarPlay-Pro-1.0.0-Portable.exe 우클릭 → [속성] → 맨 아래 [차단 해제(K)] 체크 → [확인]\n' +
  '• 실행 시 파란색 경고 창이 뜨면: [추가 정보] 클릭 → [실행] 버튼 클릭\n' +
  '• PowerShell 명령어: Unblock-File -Path .\\SonarPlay-Pro-1.0.0-Portable.exe',
  { lineGap: 2.5 }
);
doc.moveDown(0.6);

doc.font('NanumBold').fontSize(11).fillColor('#0F172A').text('방법 B. Windows 보안 설정(GUI)에서 잠시 끄기 & 다시 켜기');
doc.font('Nanum').fontSize(10).fillColor('#475569').text(
  '1. SmartScreen 끄기: [시작] → "Windows 보안" 검색 → [앱 및 브라우저 컨트롤] → [평판 기반 보호 설정] → "앱 및 파일 검사"를 [끔]으로 변경 (설치 후 다시 [켬])\n' +
  '2. 실시간 보호 끄기: "Windows 보안" → [바이러스 및 위협 방지] → [설정 관리] → "실시간 보호"를 [끔]으로 변경 (작업 완료 후 반드시 다시 [켬])',
  { lineGap: 2.5 }
);
doc.moveDown(0.6);

doc.font('NanumBold').fontSize(11).fillColor('#0F172A').text('방법 C. 명령 프롬프트(CMD) 및 PowerShell (관리자 권한)으로 끄기 & 켜기');
doc.font('Nanum').fontSize(9.5).fillColor('#1E293B').text(
  '• SmartScreen 일시 끄기 (CMD 관리자 권한):\n' +
  '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v "SmartScreenEnabled" /t REG_SZ /d "Off" /f\n' +
  '• SmartScreen 다시 켜기 (기본값 복원):\n' +
  '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v "SmartScreenEnabled" /t REG_SZ /d "RequireAdmin" /f\n' +
  '• Windows Defender 실시간 감시 일시 끄기 (PowerShell 관리자 권한):\n' +
  '  Set-MpPreference -DisableRealtimeMonitoring $true\n' +
  '• Windows Defender 실시간 감시 다시 켜기 (필수 복원):\n' +
  '  Set-MpPreference -DisableRealtimeMonitoring $false',
  { lineGap: 2.5 }
);

// Page 3
doc.addPage();
pageHeader();

// Section 5
doc.font('NanumBold').fontSize(14).fillColor('#0891B2').text('05. Windows EqualizerAPO 무지연 커널 적용 가이드');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  '1. 무료 EqualizerAPO (sourceforge.net/projects/equalizerapo) 설치\n' +
  '2. 설치 중 Configurator에서 현재 사용하는 게이밍 헤드셋 재생 장치를 체크\n' +
  '3. SonarPlay Pro에서 "EqualizerAPO 파일 저장(.txt)"을 누르거나 데스크톱 앱에서 "관리자 드라이버 직접 적용" 클릭\n' +
  '4. C:\\Program Files\\EqualizerAPO\\config\\config.txt 파일이 업데이트되며, 앱을 꺼두어도 모든 게임에 0ms 오디오 DSP가 상시 유지됩니다.',
  { lineGap: 3 }
);
doc.moveDown(1.2);

// Section 6
doc.font('NanumBold').fontSize(14).fillColor('#0891B2').text('06. 자주 묻는 질문 (FAQ)');
doc.moveDown(0.3);
doc.font('Nanum').fontSize(10.5).fillColor('#334155').text(
  'Q. 블루투스 이어폰에서 소리가 먹먹해지고 모노로 바뀌어요.\n' +
  'A. Windows가 마이크를 동시 활성화하면 16kHz 전화 통화 음질(Hands-Free)로 강제 전환됩니다. Windows 소리 제어판에서 헤드셋의 Hands-Free 장치를 사용 중지하고 Stereo 장치만 사용하세요.\n\n' +
  'Q. 게임 전체 화면 시 사운드가 멈추나요?\n' +
  'A. 데스크톱 앱(.exe)은 backgroundThrottling이 완전히 꺼져 있고 오디오 프로세스가 High 우선순위로 작동하므로 어떤 게임 전체 화면 뒤에서도 절대 꺼지지 않습니다.',
  { lineGap: 3 }
);
doc.moveDown(1.5);

doc.font('Nanum').fontSize(9.5).fillColor('#64748B').text(
  'SonarPlay Pro · 공식 배포 저장소: https://github.com/khk229241-art/Sonar · 웹 앱: https://khk229241-art.github.io/Sonar/',
  { align: 'center' }
);

doc.end();

writeStream.on('finish', () => {
  // Copy to docs and dist
  for (let i = 1; i < outPaths.length; i++) {
    fs.copyFileSync(outPaths[0], outPaths[i]);
  }
  console.log('PDF generated successfully across:', outPaths);
});
