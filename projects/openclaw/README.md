# 🐾 OpenClaw

OpenClaw를 로컬/가상머신 환경에 설치하고, TUI로 에이전트를 실행해 보는 실습 프로젝트입니다.

## 🎯 기능

- **에이전트 실행 환경 구성**: Ubuntu 게스트 OS에서 OpenClaw 설치
- **기본 상호작용 학습**: TUI(Terminal UI) 세션 기반 사용
- **LLM 연동**: OpenAI API 기반 기본 모델 연결
- **확장 가능성 확인**: Ollama, 웹 검색 플러그인, GPU 최적화 등 선택 확장

## 🏗️ 구조

```text
openclaw/
├── README.md
└── SETUP.md
```

## 🚀 동작 흐름

```text
VirtualBox 준비
    ↓
Ubuntu 게스트 OS 설치
    ↓
OpenClaw CLI 설치 및 온보딩
    ↓
Gateway/Device 상태 확인
    ↓
TUI 세션 시작
    ↓
기본 프롬프트 테스트
```

## 📋 준비물

- Host OS (macOS/Windows/Linux)
- VirtualBox
- Ubuntu Server ISO
- OpenAI API Key
- 인터넷 연결

## ⚙️ 설정

상세 단계는 [SETUP.md](SETUP.md)를 참고하세요.

1. VirtualBox 설치 및 VM 생성
2. Ubuntu 설치 및 SSH 접속 확인
3. OpenClaw CLI 설치
4. `openclaw onboard --install-daemon` 실행
5. TUI 세션으로 동작 확인

## 📚 학습 목표

- 로컬 에이전트 실행 환경을 단계별로 구성하는 방법 이해
- CLI/Daemon/TUI 기반 에이전트 사용 흐름 학습
- SaaS LLM(OpenAI)과 로컬 확장(Ollama)의 차이점 파악

## ⚠️ 주의사항

- 설치 스크립트와 버전이 수시로 변경될 수 있으므로 공식 문서 확인이 필요합니다.
- API 키와 토큰은 문서나 코드에 하드코딩하지 않습니다.
- 운영 환경에서는 네트워크/접근제어/로그 보안 구성이 추가로 필요합니다.

## 💡 확장 아이디어

- Ollama 기반 로컬 모델로 전환
- DuckDuckGo 플러그인으로 웹 검색 기능 활성화
- GPU 환경에서 추론 성능 최적화

## 🔗 참고 링크

- OpenClaw: https://openclaw.ai
- VirtualBox: https://www.virtualbox.org/wiki/Documentation
- Ubuntu Server: https://ubuntu.com/server
- Ollama: https://ollama.com
