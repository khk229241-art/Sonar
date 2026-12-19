# SonarPlay Pro

게임 발소리·총소리 구분을 극대화하는 초저지연 사운드플레이 증폭기 및 360° 방향 인식 자동 보정 데스크톱/웹 앱입니다.

## 바로가기 링크

- **Windows EXE 다운로드 (Releases)**: [https://github.com/khk229241-art/Sonar/releases/latest](https://github.com/khk229241-art/Sonar/releases/latest)
- **HTML 사용 설명서 (온라인 매뉴얼)**: [https://khk229241-art.github.io/Sonar/manual.html](https://khk229241-art.github.io/Sonar/manual.html)

## 주요 기능

- **피시방 발소리 키우기 DSP**: 180Hz(타격감)·3.2kHz(발소리·장전 마찰음) 증폭, 520Hz 폭발/잔향 컷, 1ms 초고속 총성 컴프레션 및 브릭월 리미터
- **모든 PC 게임 지원**: 모든 게임 공통, 델타 포스(Delta Force), 서든어택(Sudden Attack), 발로란트, 배틀그라운드, CS2, 에이펙스 레전드, 타르코프 + **내 게임 직접 추가**
- **360° 화면 회전 방향 인식 보정**: 들리는 소리 쪽으로 화면을 돌려 앞/뒤 혼동률과 좌우 편향을 측정하고 개인 맞춤 사운드 커브 자동 적용
- **백그라운드 초저지연 & EqualizerAPO 내보내기**: Electron 데스크톱(.exe) `backgroundThrottling: false` 지원 및 `<1ms` Windows 커널 EqualizerAPO `config.txt` 생성

## 자동 EXE 빌드 및 HTML 설명서 배포

이 저장소에 코드가 푸시되면 GitHub Actions가 자동으로 실행됩니다.

1. `.github/workflows/build-exe.yml`: Windows 환경에서 설치형(`Setup.exe`)과 무설치 포터블(`Portable.exe`)을 빌드해 **GitHub Releases**에 자동 배포합니다.
2. `.github/workflows/deploy-pages.yml`: `manual.html` 사용 설명서와 웹 앱을 **GitHub Pages**에 자동 배포합니다.
