# 📧 Gmail Summary Agent

받은 Gmail의 **최근 5개 스레드를 읽어** OpenAI로 요약하고, 결과를 Google Sheets에 자동 기록하는 에이전트입니다.

## 🎯 기능

- **Gmail 조회**: Inbox의 최근 5개 스레드를 읽어옴
- **최신 메일 추출**: 각 스레드에서 가장 최근 메시지만 선택
- **AI 요약**: OpenAI로 이메일 내용을 3개 bullet point로 요약
- **기록 저장**: Google Sheets에 요약 결과를 누적 저장

## 🏗️ 구조

```
gmail-summary-agent/
├── Code.gs               # 전체 앱 코드
├── README.md
└── SETUP.md
```

## 🚀 동작 흐름

```
runEmailSummaryAgent 실행
    ↓
Gmail 최근 5개 스레드 조회
    ↓
각 스레드의 최신 메일 추출
    ↓
OpenAI로 3개 bullet point 요약 생성
    ↓
Google Sheets에 기록
    ↓
완료
```

## 📋 준비물

- Google 계정
- OpenAI API Key (gpt-4o-mini)
- Google Apps Script 프로젝트

## ⚙️ 설정

**상세 가이드는 [SETUP.md](SETUP.md) 참고**

1. GAS 프로젝트 생성 → OpenAI API 키 저장
2. `Code.gs` 코드 복사
3. Script Properties에 `OPENAI_API_KEY` 설정
4. `runEmailSummaryAgent` 실행
5. 첫 실행 시 요약용 스프레드시트가 자동 생성되고 ID가 Script Properties에 저장됨
6. 생성된 `Sheet1` 시트 확인

## 📚 학습 목표

- Gmail 데이터를 읽고 필요한 메시지만 추출하는 흐름 이해
- LLM으로 비정형 이메일 내용을 요약하는 방법 학습
- Google Sheets를 에이전트 결과 저장소로 활용하는 패턴 익히기

## ⚠️ 주의사항

- **처리 범위**: 현재 코드는 Inbox의 최근 5개 스레드만 대상으로 동작함
- **저장 방식**: 첫 실행 때 생성된 스프레드시트에 이후 실행 결과가 계속 누적 저장됨
- **권한 승인**: 첫 실행 시 Gmail, Sheets, 외부 요청 권한 승인이 필요함
- **오류 처리**: API 키가 없거나 OpenAI 호출이 실패하면 상태 코드와 응답 내용이 포함된 오류 문구가 반환될 수 있음

## 💡 확장 아이디어

- 특정 라벨 또는 검색 조건의 메일만 요약
- 요약 결과를 Slack 또는 이메일로 자동 전송
- 이미 처리한 스레드 중복 저장 방지
- 요약 결과를 한국어 형식으로 고정
