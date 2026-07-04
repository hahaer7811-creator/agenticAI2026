# 필수 조건

## 권장 소프트웨어

- VS Code: 1.125.1
- VirtualBox: 7.2.10 이상 (로컬 AI 환경 구성용)
- Ubuntu: 26.04 LTS Server (VirtualBox 게스트 OS)
  - 다운로드: https://ubuntu.com/download/server
- Slack: 4.50 이상
  - 다운로드: https://slack.com/downloads

## Windows 사용자 필수 요구사항

- **Visual C++ 2019 Redistributable** (VirtualBox 7.2.10 설치 전 필수)
  - 64-bit: https://aka.ms/vs/17/release/vc_redist.x64.exe
  - 32-bit: https://aka.ms/vs/17/release/vc_redist.x86.exe

## 필수 계정 및 설정

- GitHub 계정
  - GitHub Copilot 사용 가능
  - 평가판 또는 유료 플랜 활성화 상태 권장
- Google 계정
  - Gmail 사용 가능
  - Google Drive / Google Sheets / Google Forms / Google Calendar 사용 가능
- OpenAI 계정
  - API 키 발급 가능
  - 이미 생성된 API 키가 있으면 OpenAI 대안 경로로 바로 진행 가능
  - 결제 또는 사용 가능한 크레딧 활성화됨

## 보안 체크리스트

- OpenAI API 키는 Apps Script의 Script Properties에 저장
- API 키를 코드에 직접 하드코딩하지 않기
- 시크릿 또는 키가 포함된 파일을 Git에 커밋하지 않기
- 키 누출이 의심되면 즉시 폐기하고 재발급하기

## 참고 사항

- 이 저장소의 예제는 Google Apps Script 기반으로 진행됩니다.
- 첫 실행 시 Gmail, Sheets, Calendar, 외부 URL 호출 권한 승인이 필요할 수 있습니다.
- OpenAI API 응답 실패가 발생하면 키 상태, 사용량, 결제 상태를 먼저 확인하세요.
