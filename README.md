# SonarPlay Pro

게임 발소리·총소리 구분을 극대화하는 초저지연 사운드플레이 증폭기 및 360° 방향 인식 자동 보정 데스크톱/웹 앱입니다.

## 바로가기 링크

- **🌐 웹 앱 바로 접속 (설치 없이 브라우저 즉시 실행)**: [https://khk229241-art.github.io/Sonar/](https://khk229241-art.github.io/Sonar/)
- **📄 공식 PDF 사용 설명서 다운로드**: [manual.pdf](https://github.com/khk229241-art/Sonar/raw/main/docs/manual.pdf) (또는 웹 설명서: [manual.html](https://khk229241-art.github.io/Sonar/manual.html))
- **무설치 포터블 Windows EXE**: [SonarPlay-Pro-1.0.0-Portable.exe](https://github.com/khk229241-art/Sonar/releases/download/v1.0.0-latest/SonarPlay-Pro-1.0.0-Portable.exe)
- **설치형 Windows EXE**: [SonarPlay-Pro-1.0.0-Setup.exe](https://github.com/khk229241-art/Sonar/releases/download/v1.0.0-latest/SonarPlay-Pro-1.0.0-Setup.exe)
- **전체 무설치 ZIP 패키지**: [SonarPlay-Pro-1.0.0-Win64.zip](https://github.com/khk229241-art/Sonar/releases/download/v1.0.0-latest/SonarPlay-Pro-1.0.0-Win64.zip)
- **릴리스 전체 보기**: [https://github.com/khk229241-art/Sonar/releases/tag/v1.0.0-latest](https://github.com/khk229241-art/Sonar/releases/tag/v1.0.0-latest)
- {설치형-exe 추천/ 아직 개선 중 수정할 점은 디코로}
---

## 🛡️ Windows의 PC 보호(SmartScreen) 및 백신 일시 해제 & 다시 켜기 가이드

오픈소스 개인 개발 프로그램은 유료 기업 코드 서명 인증서가 없어 첫 다운로드/실행 시 Windows Defender SmartScreen("Windows의 PC 보호") 경고가 뜰 수 있습니다. 아래 방법 중 편한 방법으로 실행하세요.

### 방법 1. 가장 안전한 파일 단위 차단 해제 (보호 기능 안 꺼도 됨 · 권장)
1. 다운로드받은 `SonarPlay-Pro-1.0.0-Portable.exe` (또는 ZIP) 파일 **우클릭 → [속성]**
2. 창 하단의 **보안: [차단 해제(K)]** 체크박스에 체크한 뒤 **[확인]** 클릭
3. 실행 시 파란색 경고 창이 뜨면 **[추가 정보]** 클릭 → **[실행]** 클릭
- **PowerShell 한 줄 해제 명령어**:
  ```powershell
  Unblock-File -Path .\SonarPlay-Pro-1.0.0-Portable.exe
  ```

---

### 방법 2. 명령 프롬프트(CMD) 및 PowerShell (관리자 권한)으로 끄기 & 다시 켜기

> **주의**: 시작 메뉴에서 `cmd` 또는 `PowerShell` 검색 후 **[관리자 권한으로 실행]**으로 열어야 합니다. 앱 실행 후에는 보안을 위해 반드시 **다시 켜기** 명령어를 실행해 주세요.

#### ① SmartScreen (Windows의 PC 보호) 일시 끄기 & 켜기
- **일시 끄기 (CMD 관리자)**:
  ```cmd
  reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer" /v "SmartScreenEnabled" /t REG_SZ /d "Off" /f
  ```
- **다시 켜기 (CMD 관리자 · 기본값 복원)**:
  ```cmd
  reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer" /v "SmartScreenEnabled" /t REG_SZ /d "RequireAdmin" /f
  ```

#### ② Windows Defender 실시간 감시 일시 끄기 & 켜기
- **일시 끄기 (PowerShell 관리자)**:
  ```powershell
  Set-MpPreference -DisableRealtimeMonitoring $true
  ```
- **다시 켜기 (PowerShell 관리자 · 기본값 복원)**:
  ```powershell
  Set-MpPreference -DisableRealtimeMonitoring $false
  ```

---

### 방법 3. Windows 보안 설정(GUI 화면)에서 잠시 끄기 & 다시 켜기
1. **SmartScreen 끄기**:
   - `Windows 시작` → **Windows 보안** 검색 후 실행
   - **[앱 및 브라우저 컨트롤]** → **[평판 기반 보호 설정]** 클릭
   - **[앱 및 파일 검사]** 토글을 **[끔]**으로 변경 (실행 후 다시 **[켬]**으로 전환)
2. **실시간 보호 끄기**:
   - `Windows 보안` → **[바이러스 및 위협 방지]** 클릭
   - `바이러스 및 위협 방지 설정` 아래 **[설정 관리]** 클릭
   - **[실시간 보호]** 토글을 **[끔]**으로 변경 (작업 완료 후 반드시 다시 **[켬]**으로 전환)

---

## 주요 기능

- **피시방 발소리 키우기 DSP**: 180Hz(타격감)·3.2kHz(발소리·장전 마찰음) 증폭, 520Hz 폭발/잔향 컷, 1ms 초고속 총성 컴프레션 및 브릭월 리미터
- **모든 PC 게임 지원**: 모든 게임 공통, 델타 포스(Delta Force), 서든어택(Sudden Attack), 발로란트, 배틀그라운드, CS2, 에이펙스 레전드, 타르코프 + **내 게임 직접 추가**
- **360° 화면 회전 방향 인식 보정**: 들리는 소리 쪽으로 화면을 돌려 앞/뒤 혼동률과 좌우 편향을 측정하고 개인 맞춤 사운드 커브 자동 적용
- **백그라운드 초저지연 & EqualizerAPO 내보내기**: Electron 데스크톱(.exe) `backgroundThrottling: false` 지원 및 `<1ms` Windows 커널 EqualizerAPO `config.txt` 생성
- **Windows PC 보호 없는 PWA 데스크톱 앱 설치**: 브라우저 주소창 앱 설치 버튼으로 바이러스 오진 없이 데스크톱 앱으로 즉시 설치
