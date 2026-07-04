# 💬 Slack Automation Agent

Slack에서 bot에게 일정을 요청하면 OpenClaw가 요청을 해석하고, `calendar-agent` 웹훅으로 전달해 Google Calendar 이벤트를 생성하는 자동화 프로젝트입니다.

## 🎯 기능

- **Slack 입력 수집**: `@claw` 멘션 메시지 수신
- **의도 분류**: OpenClaw가 일정 생성 요청인지 판단
- **캘린더 연동**: `calendar-agent` 웹훅(`doPost`) 호출
- **결과 회신**: 성공/실패 결과를 Slack thread로 반환

## 🏗️ 구조

```text
slack-automation-agent/
├── README.md
└── SETUP.md
```

관련 프로젝트:
- `projects/openclaw/`: OpenClaw 설치/실행
- `projects/calendar-agent/`: Google Calendar 등록 웹훅

## 🚀 동작 흐름

```text
Slack에서 일정 요청 메시지 입력
    ↓
OpenClaw가 메시지 의도 분류
    ↓
일정 요청이면 calendar-agent 웹훅 호출
    ↓
Google Calendar 이벤트 생성
    ↓
Slack thread에 결과 응답
```

## 📝 입력 / 출력

### 입력
- `@claw 내일 오전 10시에 제품 기획 회의 잡아줘`
- `@claw 다음주 화요일 오후 2시에 1:1 미팅 추가해줘`

웹훅 요청 예시:

```json
{
  "input": "내일 오전 10시에 제품 기획 회의 잡아줘",
  "secret": "OPENCLAW_WEBHOOK_SECRET_VALUE"
}
```

### 출력
- 일정 생성 성공: 제목, 시작/종료 시각 안내
- 일정 생성 실패: 실패 원인과 재입력 예시 안내

## 📋 준비물

- Slack Workspace 및 Slack App 생성 권한
- OpenClaw 실행 환경
- Google 계정
- `projects/calendar-agent` 설정 완료
- OpenAI API 키

## ⚙️ 설정

상세 가이드는 [SETUP.md](SETUP.md)를 참고하세요.

1. `calendar-agent`를 Web App으로 배포하고 웹훅 URL 준비
2. Apps Script Script Properties에 `OPENCLAW_WEBHOOK_SECRET` 설정
3. OpenClaw 서버에 `CALENDAR_AGENT_WEBHOOK_URL`, `OPENCLAW_WEBHOOK_SECRET` 환경변수 설정
2. Slack App 생성 및 Socket Mode 토큰 발급 (`xoxb` Bot Token, `xapp` App Token)
3. OpenClaw에 Slack 이벤트 수신 및 라우팅 규칙 설정
4. OpenClaw에서 calendar-agent 웹훅 호출 연결
5. Slack에서 end-to-end 테스트

웹훅 설정 핵심:
- Apps Script와 OpenClaw 서버의 `OPENCLAW_WEBHOOK_SECRET` 값은 반드시 동일해야 합니다.
- Webhook 단독 검증(curl) -> Slack 경유 검증 순서로 진행하면 원인 분리가 쉽습니다.

## 📚 학습 목표

- Slack 이벤트 기반 자동화 구조 이해
- OpenClaw를 중간 라우터로 사용하는 패턴 학습
- 자연어 일정 문장을 캘린더 이벤트로 변환하는 흐름 파악

## ⚠️ 주의사항

- 기본 구성(Socket Mode)에서는 `xoxb`/`xapp` 토큰 구성이 핵심입니다.
- `Signing Secret` 검증은 Slack HTTP 이벤트 엔드포인트를 직접 운영할 때만 필수입니다.
- `OPENCLAW_WEBHOOK_SECRET`은 `projects/.env`에서 관리합니다.
- 운영 환경에서는 Apps Script Web App 접근 범위를 최소화하세요.

## 💡 확장 아이디어

- 일정 생성 후 캘린더 링크를 자동 첨부
- 채널별 허용 명령어 정책 적용
- 반복 일정/참석자 지정 지원
