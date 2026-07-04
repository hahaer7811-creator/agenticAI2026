# Slack Automation Agent 설정 가이드

목표: 최소 구성으로 DM과 `@claw` 멘션이 모두 동작하도록 설정합니다.

중요 원칙:
1. Slack 앱은 반드시 하나만 사용합니다.
2. 이전 테스트용 앱은 삭제하거나 사용하지 않습니다.
3. 토큰이 노출된 적이 있다면 재발급(rotate) 후 사용합니다.

## Step 1. 사전 준비

다음을 먼저 확인하세요.

- Slack Workspace 접근 가능
- Slack App 생성 권한 보유
- OpenClaw 실행 환경 준비 (`projects/openclaw`)
- Linux 서버에서 OpenClaw 서비스 실행 가능
- `OPENAI_API_KEY` 확보

## Step 2. Slack App 생성

1. Slack API 앱 페이지로 이동합니다: https://api.slack.com/apps
2. `Create New App` -> `From scratch`를 선택합니다.
3. App Name을 `claw`로 입력합니다.
4. 사용할 Workspace를 선택하고 앱을 생성합니다.

## Step 3. Socket Mode 설정 (`xapp` 토큰 발급)

1. Slack App 설정의 `Socket Mode`로 이동합니다.
2. Socket Mode를 ON으로 전환합니다.
3. 토큰 이름(예: `claw-socket`)을 입력합니다.
4. scope에 `connections:write`를 추가합니다.
5. `Generate Token`으로 앱 레벨 토큰을 생성합니다.
6. 발급된 `xapp-...` 토큰을 복사해둡니다.

## Step 4. OAuth & Permissions 설정

`OAuth & Permissions`에서 Bot Token Scopes를 설정합니다.

- `app_mentions:read`
- `channels:history`
- `chat:write`
- `groups:history`
- `im:history`
- `users:read`

## Step 5. App Home 설정

`App Home`에서 아래 항목을 활성화합니다.

- Messages Tab
- Allow users to send messages

## Step 6. Event Subscriptions 설정

1. `Event Subscriptions`를 ON으로 전환합니다.
2. `Subscribe to bot events`에 아래 이벤트를 추가합니다.
   - `app_mention`
   - `message.im`
   - `message.channels`
3. `Save Changes`를 클릭합니다.

## Step 7. Install App (`xoxb` 토큰 발급)

1. `Install App`으로 이동합니다.
2. `Install to Workspace`를 클릭하고 승인합니다.
3. 발급된 Bot User OAuth Token(`xoxb-...`)을 복사해둡니다.

## Step 8. OpenClaw 설정

Linux 서버에서 온보딩 명령을 실행합니다.

```bash
~/.openclaw/bin/openclaw onboard --install-daemon
```

온보딩 중 아래 항목만 선택/입력하면 됩니다.

1. `Setup mode`: `QuickStart`
2. `Model/auth provider`: `OpenAI` -> API Key 입력
3. `Select channel`: `Slack (Socket Mode)`
4. Slack 토큰 입력
  - Bot token: `xoxb-...`
  - App token: `xapp-...`
5. `Configure Slack channels access?`: `Yes`
  - 권장: `Allowlist`
  - 처음에는 비워둬도 됩니다 (DM 우선 테스트).
  - 예: `C0123456789,C0987654321`
  - 채널 ID 확인: Slack에서 채널 열기 -> 채널 이름 클릭 -> About -> Channel ID 복사

주의: 토큰은 문서/채팅에 남기지 말고, 노출되었다면 즉시 교체하세요.

## Step 9. 동작 테스트

DM 먼저 테스트:

1. Slack에서 `claw` 앱과 DM을 엽니다.
2. `hello`를 보냅니다.
3. 응답이 오면 기본 연결은 정상입니다.

Slack에서 `access not configured`가 나올 때:

1. Slack DM에 표시된 pairing 코드를 확인합니다.
2. Linux 서버에서 아래 명령을 실행합니다.

```bash
~/.openclaw/bin/openclaw pairing approve slack <PAIRING_CODE>
```

3. 승인 후 gateway를 다시 시작합니다.

```bash
~/.openclaw/bin/openclaw gateway restart
```

DM에 응답이 없을 때:

1. gateway 로그를 열고 DM을 다시 보냅니다.

```bash
journalctl --user -u openclaw-gateway -f
```

2. 로그에 `socket mode connected`가 없으면 gateway를 다시 시작합니다.

```bash
~/.openclaw/bin/openclaw gateway restart
```

3. 여전히 응답이 없으면 상태 점검을 실행합니다.

```bash
~/.openclaw/bin/openclaw doctor
```

채널 멘션 테스트 (선택):

DM만 사용할 경우 이 단계는 건너뛰어도 됩니다.

1. 공개 채널(예: `claw-test`)을 만듭니다.
2. `claw-test` 채널 ID(`C...`)를 확인합니다.
3. Step 8에서 `Allowlist`를 비워뒀다면 온보딩을 재실행해 `Allowlist`에 채널 ID를 추가합니다.
4. `/invite @claw`로 봇을 초대합니다.
5. `@claw hello`를 보냅니다.
6. 로그 활동과 봇 응답을 확인합니다.


## Step 10. Calendar App webhook 연동 (선택)

Slack 기본 응답이 정상 동작한 뒤에만 진행하세요.

이 단계의 목적:
- OpenClaw가 `CALENDAR_AGENT_WEBHOOK_URL`로 실제 POST 호출을 보낼 수 있게 구성
- Apps Script의 `OPENCLAW_WEBHOOK_SECRET`과 OpenClaw 서버의 시크릿 값을 일치
- Slack 요청 -> OpenClaw -> calendar-agent(`doPost`)까지 end-to-end 연결 확인

1. Calendar Agent를 Apps Script Web App으로 배포합니다.
  - `projects/calendar-agent/Code.gs`를 Apps Script에 붙여넣은 상태에서 진행합니다.
  - Apps Script 상단 메뉴 -> `배포(Deploy)` -> `새 배포(New deployment)`
  - 유형(Select type): `웹 앱(Web app)`
  - 실행 사용자(Web app: Executed as): `나(Me)`
  - 액세스 권한: `링크가 있는 모든 사용자(Anyone)`
  - 배포(Deploy) 후 URL(예: `https://script.google.com/macros/s/.../exec`)을 복사합니다.

2. Apps Script에 webhook 시크릿을 추가합니다.
  - Apps Script -> `프로젝트 설정(Project settings)` -> `스크립트 속성`
  - 새 속성 추가:
    - 이름: `OPENCLAW_WEBHOOK_SECRET`
    - 값: 임의의 긴 문자열

중요:
- 이 값은 OpenClaw 서버 환경변수 `OPENCLAW_WEBHOOK_SECRET`와 반드시 동일해야 합니다.
- 값이 다르면 calendar-agent `doPost`에서 인증 실패가 발생합니다.

3. OpenClaw 서버에서 같은 값을 환경 변수로 둡니다.

```bash
export CALENDAR_AGENT_WEBHOOK_URL="https://script.google.com/macros/s/xxxxx/exec"
export OPENCLAW_WEBHOOK_SECRET="same_secret_as_apps_script"
```

4. webhook만 먼저 단독 검증합니다.

```bash
curl -sS -L "$CALENDAR_AGENT_WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  --data '{"input":"내일 오전 10시에 제품 기획 회의 잡아줘","secret":"'$OPENCLAW_WEBHOOK_SECRET'"}'
```

성공 기대값:
- JSON 응답에 `"ok":true` 포함
- Google Calendar에 일정 생성

참고:
- `curl -i`만 사용하면 `HTTP/2 302`와 `Moved Temporarily`가 보일 수 있습니다. 이 응답은 1차 리다이렉트이므로 정상입니다.
- 반드시 `-L` 옵션으로 최종 `script.googleusercontent.com` 응답(JSON)까지 확인하세요.
- Apps Script Web App 검증에서는 `-X POST`를 함께 쓰지 마세요. `-L`과 조합될 때 리다이렉트 단계에서 메서드 처리 충돌로 `405 (Allow: HEAD, GET)`가 날 수 있습니다.

5. Slack 경유 호출을 위해 gateway 서비스 환경변수도 설정합니다.
   - 셸 `export`만으로는 systemd user 서비스(`openclaw-gateway`)에 전달되지 않을 수 있습니다.

```bash
mkdir -p ~/.config/systemd/user/openclaw-gateway.service.d
: "${CALENDAR_AGENT_WEBHOOK_URL:?CALENDAR_AGENT_WEBHOOK_URL is not set}"
: "${OPENCLAW_WEBHOOK_SECRET:?OPENCLAW_WEBHOOK_SECRET is not set}"
cat > ~/.config/systemd/user/openclaw-gateway.service.d/env.conf <<EOF
[Service]
Environment=CALENDAR_AGENT_WEBHOOK_URL=${CALENDAR_AGENT_WEBHOOK_URL}
Environment=OPENCLAW_WEBHOOK_SECRET=${OPENCLAW_WEBHOOK_SECRET}
EOF

systemctl --user daemon-reload
systemctl --user restart openclaw-gateway
systemctl --user show openclaw-gateway --property=Environment --no-pager
```

검증 포인트:
- 출력에 `CALENDAR_AGENT_WEBHOOK_URL`과 `OPENCLAW_WEBHOOK_SECRET`가 둘 다 보여야 합니다.
- 오타 주의: `ALENDAR_AGENT...`처럼 첫 글자가 빠지면 실패합니다.

6. Slack에서 먼저 실제 요청을 1회 테스트합니다.

Slack에 아래처럼 요청을 보냅니다.

```text
@claw 앞으로 일정에 관련된 것은 CALENDAR_AGENT_WEBHOOK_URL과 실제 웹훅 호출을 이용해. 내일 일정에 오후 2시 미팅 추가.
```

판정:
- 일정이 정상 생성되었다는 응답이 나오면 여기서 종료합니다.
- 응답이 모호하거나 실패하면 아래 메시지를 순서대로 보내고, 그래도 실패하면 `문제 해결` 섹션 절차를 진행합니다.

실패 시 추가 메시지(순서대로 시도):

```text
@claw Linux 서버 셸에서 아래 한 줄 명령을 그대로 실행하고 stdout 원문 전체를 그대로 출력해.
curl -sS -L "$CALENDAR_AGENT_WEBHOOK_URL" -H "Content-Type: application/json" --data '{"input":"내일 오후 2시 미팅 추가","secret":"'"$OPENCLAW_WEBHOOK_SECRET"'"}'
```

## 문제 해결

### 여전히 동작하지 않을 때

진단:

```bash
~/.openclaw/bin/openclaw doctor
```

자동 수정:

```bash
~/.openclaw/bin/openclaw doctor --fix
```

### 점검 체크리스트

1. Slack 앱을 1개만 사용하는지 확인
2. `xoxb`/`xapp` 토큰이 서로 바뀌지 않았는지 확인
3. OAuth scope 변경 후 앱을 재설치했는지 확인
4. OpenClaw 재시작 후 로그를 확인했는지 확인
5. webhook secret 값이 OpenClaw와 Apps Script에서 동일한지 확인
6. webhook URL이 최신 배포 URL인지 확인
7. `tools.profile`이 `full`인지 확인
8. 요청 직후 로그를 확인했는지 확인 (`journalctl --user -u openclaw-gateway -n 80 --no-pager`)

## 기대 결과

- DM 동작
- 채널 `@claw` 멘션 동작
