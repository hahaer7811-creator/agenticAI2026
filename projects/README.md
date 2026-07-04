# Projects Overview

이 디렉터리는 수업/실습 단위의 프로젝트 모음입니다.

## 공통 원칙

- 공통 규칙은 `projects/PROGRAMMING_GUIDELINES.md`를 따릅니다.
- 공통 환경 변수는 `projects/.env`를 사용합니다.
- 예시 값은 `projects/.env.example`를 기준으로 관리합니다.
- Google Apps Script 프로젝트는 비밀값을 코드에 하드코딩하지 않고 Script Properties에 저장합니다.

## 프로젝트 목록

- `calendar-agent`: 자연어 일정 입력을 Google Calendar에 등록
- `decision-support-agent`: 3개 페르소나 기반 의사결정 질문/분석
- `gmail-summary-agent`: Gmail 요약 후 Sheets 기록
- `learning-assistant-agent`: 퀴즈 생성/채점/피드백 자동화
- `openai-api`: OpenAI API Python 실행 예제
- `research-report-agent`: 보고서 초안 생성 + 이메일 기반 반복 개선
- `slack-automation-agent`: Slack + OpenClaw 자동화 워크플로

## 시작 순서 (권장)

1. `projects/.env.example`를 보고 `projects/.env`를 준비합니다.
2. 실행하려는 프로젝트의 `README.md`를 읽습니다.
3. Google Apps Script 기반 프로젝트는 각 `SETUP.md` 순서대로 설정합니다.
4. Python 예제는 VS Code에서 `projects/openai-api/*.py`를 실행합니다.
