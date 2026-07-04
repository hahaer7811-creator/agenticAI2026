# OpenClaw 설정 가이드

## Step 0. 사전 준비

다음을 먼저 확인하세요.

- Host OS: macOS/Windows/Linux
- VirtualBox 설치 가능
- Ubuntu Server ISO 다운로드 가능
- OpenAI API 키 발급 완료
- 게스트 OS가 외부 인터넷 접속 가능

권장 사양:
- RAM 4GB 이상
- CPU 2코어 이상
- 디스크 20GB 이상 (권장 40GB)

## Step 1. VirtualBox와 Ubuntu 준비

1. VirtualBox를 설치합니다.
2. Ubuntu Server ISO를 다운로드합니다.
3. VirtualBox에서 새 VM을 생성합니다.
4. ISO를 연결하고 설치를 진행합니다.

권장 설정:
- VirtualBox 7.2.10 이상
- Ubuntu 26.04 LTS Server
- VM 이름 예: `openclaw-vm`

## Step 2. Ubuntu 초기 설정

1. Ubuntu 설치 완료 후 로그인합니다.
2. 네트워크 연결을 확인합니다.
3. 초기 스냅샷을 생성합니다. (권장)

네트워크 확인 예시:

```bash
ping -c 3 8.8.8.8
```

## Step 3. SSH 활성화

게스트 OS에서 아래를 실행합니다.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
hostname -I
```

호스트에서 SSH 접속:

```bash
ssh <ubuntu-user>@<guest-ip>
```

## Step 4. OpenClaw 설치

게스트 OS에서 아래를 실행합니다.

```bash
curl -fsSL https://openclaw.ai/install-cli.sh | bash
~/.openclaw/bin/openclaw --version
```

버전이 출력되면 설치 성공입니다.

## Step 5. OpenClaw 온보딩

아래 명령으로 기본 설정을 진행합니다.

```bash
~/.openclaw/bin/openclaw onboard --install-daemon
```

권장 선택값:
- Setup Mode: QuickStart
- Auth Mode: Personal
- Provider: OpenAI
- Auth Method: OpenAI API Key
- Gateway Host: 127.0.0.1
- Gateway Port: 18789
- Default Model: `openai/gpt-5.5`

## Step 6. 설치 확인 및 TUI 테스트

```bash
~/.openclaw/bin/openclaw gateway status
~/.openclaw/bin/openclaw devices list
~/.openclaw/bin/openclaw tui --session new
```

테스트 입력 예시:
- `Tell me about yourself.`
- `What time is it now?`
- `List the files in my home directory.`

## Step 7. 선택 확장

필요할 때 아래를 추가할 수 있습니다.

1. Ollama 로컬 모델 연동
2. DuckDuckGo 플러그인 활성화
3. NVIDIA GPU 최적화

## 문제 해결

### 설치 스크립트 실행 실패

원인 가능성:
- 네트워크 문제
- `curl` 미설치

해결:

```bash
sudo apt update
sudo apt install -y curl
curl -fsSL https://openclaw.ai/install-cli.sh | bash
```

### SSH 접속 실패

원인 가능성:
- SSH 서비스 미기동
- 잘못된 IP/계정

해결:

```bash
sudo systemctl status ssh
sudo systemctl restart ssh
hostname -I
```

### OpenAI 인증 오류

원인 가능성:
- API 키 오입력
- 크레딧/권한 문제

해결:
1. OpenAI 키를 다시 발급하고 재입력
2. Billing/Usage 상태 확인
3. 온보딩 과정을 다시 실행

### Gateway 상태 비정상

원인 가능성:
- 데몬 등록 실패
- 설정 불일치

해결:
1. `openclaw onboard --install-daemon` 재실행
2. `openclaw gateway status`로 상태 재확인
3. 필요 시 VM 재부팅 후 재확인
