# SonarPlay Pro

게임 발소리·총소리 구분을 극대화하는 초저지연 사운드플레이 증폭기 및 360° 방향 인식 자동 보정 데스크톱/웹 앱입니다.

## 바로가기 링크

- **무설치 포터블 Windows EXE**: [SonarPlay-Pro-1.0.0-Portable.exe](https://github.com/khk229241-art/Sonar/releases/download/v1.0.0-latest/SonarPlay-Pro-1.0.0-Portable.exe)
- **설치형 Windows EXE**: [SonarPlay-Pro-1.0.0-Setup.exe](https://github.com/khk229241-art/Sonar/releases/download/v1.0.0-latest/SonarPlay-Pro-1.0.0-Setup.exe)
- **릴리스 전체 보기**: [https://github.com/khk229241-art/Sonar/releases/tag/v1.0.0-latest](https://github.com/khk229241-art/Sonar/releases/tag/v1.0.0-latest)
- **HTML 사용 설명서 (GitHub Pages)**: [https://khk229241-art.github.io/Sonar/manual.html](https://khk229241-art.github.io/Sonar/manual.html) *(저장소 Settings → Pages → Source: Deploy from a branch / `gh-pages` 활성화 시)*
- **HTML 사용 설명서 (미리보기 링크)**: [https://htmlpreview.github.io/?https://github.com/khk229241-art/Sonar/blob/main/public/manual.html](https://htmlpreview.github.io/?https://github.com/khk229241-art/Sonar/blob/main/public/manual.html)

## 주요 기능

- **피시방 발소리 키우기 DSP**: 180Hz(타격감)·3.2kHz(발소리·장전 마찰음) 증폭, 520Hz 폭발/잔향 컷, 1ms 초고속 총성 컴프레션 및 브릭월 리미터
- **모든 PC 게임 지원**: 모든 게임 공통, 델타 포스(Delta Force), 서든어택(Sudden Attack), 발로란트, 배틀그라운드, CS2, 에이펙스 레전드, 타르코프 + **내 게임 직접 추가**
- **360° 화면 회전 방향 인식 보정**: 들리는 소리 쪽으로 화면을 돌려 앞/뒤 혼동률과 좌우 편향을 측정하고 개인 맞춤 사운드 커브 자동 적용
- **백그라운드 초저지연 & EqualizerAPO 내보내기**: Electron 데스크톱(.exe) `backgroundThrottling: false` 지원 및 `<1ms` Windows 커널 EqualizerAPO `config.txt` 생성
