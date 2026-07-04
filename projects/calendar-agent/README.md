# 📅 Calendar Agent

"내일 오전 10시에 회의 잡아줘"처럼 **자연언어로 일정을 입력받아** Google Calendar에 자동 등록하는 에이전트입니다.

## 🎯 기능

- **자연언어 입력**: Google Form에서 "내일 오전 10시 회의" 형태로 입력
- **AI 파싱**: OpenAI가 날짜, 시간, 제목을 자동으로 추출
- **캘린더 등록**: Google Calendar API로 자동 입력
- **실행 로그**: Google Sheets에 실행 상태만 간단히 기록

## 🏗️ 구조

```
calendar-agent/
├── Code.gs               # 폼 제출 처리, 일정 파싱, Calendar 등록, Sheets 기록
├── README.md
└── SETUP.md
```

## 🚀 동작 흐름

```
사용자 입력 (Google Form)
    ↓
응답 스프레드시트에 저장
    ↓
Apps Script 트리거 실행
    ↓
OpenAI 파싱
    ↓ {date: "2026-06-23", startTime: "10:00", title: "회의"}
    ↓
Google Calendar 등록
    ↓
Google Sheets 실행 로그 기록
    ↓
✅ 완료
```

## 📋 필수 준비물

- Google Account
- OpenAI API Key (gpt-4o-mini)
- Google Apps Script 프로젝트

## ⚙️ 설정

**상세 가이드는 [SETUP.md](SETUP.md) 참고**

1. GAS 프로젝트 생성 → OpenAI API 키 저장
2. `Code.gs` 코드 복사
3. Google Form 생성 + 응답 스프레드시트 연결
4. 응답 스프레드시트 기준 트리거 설정 (`onFormSubmit`)
5. 테스트 함수 `testCalendarAgent` 또는 Form 제출로 동작 확인

## 📚 학습 목표

- AI가 자연언어를 구조화된 데이터로 변환하는 원리 이해
- LLM과 Google API를 연동한 Agent 구현
- GAS Trigger를 활용한 자동화 시스템 구축

## ⚠️ 주의사항

- **OpenAI API 비용**: 요청당 약 $0.01-0.02 (월 $5-10 정도)
- **Google Calendar 권한**: GAS가 Calendar에 접근할 수 있어야 함
- **트리거 방식**: 현재 코드는 `e.values[1]`를 사용하므로 Google Form 자체가 아니라 응답 스프레드시트 제출 이벤트 기준으로 설정해야 함
- **상대 날짜 해석**: `내일`, `모레` 같은 표현은 실행 시점의 Apps Script 날짜를 기준으로 해석함
- **시간대**: 현재 스크립트는 Apps Script 프로젝트의 시간대 기준으로 동작함
- **로그 시트**: `execution_log`는 실행 상태 추적용이며 일정 데이터의 원본은 Google Calendar임

## 💡 확장 아이디어

- ⭐ Slack 명령어로 일정 추가
- 반복 일정 지원 ("매주 월요일 10시")
- 시간대 충돌 자동 감지
- 준비 시간 자동 추가
- 이메일 알림 또는 Slack 알림 연동
