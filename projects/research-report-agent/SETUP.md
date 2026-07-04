# 연구 및 보고서 생성 에이전트 설정 가이드

## 1) 시작 순서 (권장)

1. 먼저 Google Form을 생성합니다.
2. Form 화면에서 Apps Script를 열어 Form 바인딩 스크립트로 시작합니다.
3. Script Properties에 OpenAI 키를 설정합니다.

왜 이렇게 하나요?

- Form에서 시작하면 onFormSubmit 트리거 연결이 가장 안정적입니다.
- Form과 코드 연결 누락(standalone script) 실수를 줄일 수 있습니다.

## 2) 사전 준비

```text
OPENAI_API_KEY=your_key
```

## 3) 코드 추가

GAS 프로젝트에 아래 파일을 복사합니다.

- Code.gs

## 4) 권한 승인

첫 실행 시 아래 권한을 승인합니다.

- Gmail 읽기/전송
- Google Docs 생성/수정
- Google Drive 파일 접근
- Google Sheets 생성/수정
- UrlFetchApp 외부 요청

## 5) 트리거 설정

### A. 신규 요청 처리

옵션 1: Form 제출 트리거

- 함수: onFormSubmit
- 이벤트 소스: Form에서
- 이벤트 유형: 양식 제출 시

옵션 2: 수동 데모 실행

- 함수: startResearchReport(title, email)

### B. 답장 메일 처리

- 함수: processResearchReplies
- 이벤트 소스: 시간 기반
- 권장 주기: 5분마다

## 6) 권장 Form 필드

1. 제목 (필수)
2. 이메일 (필수)

스크립트는 키워드 매칭으로 필드를 찾기 때문에 라벨 문구는 유연하게 설정할 수 있습니다.

권장: 필드명을 `제목`, `이메일`로 두면 가장 단순하게 동작합니다.

참고: 코드에서 데모 일관성을 위해 최종 보고서 길이는 항상 500단어 이하로 제한됩니다.

## 7) 1분 데모

1. 아래 함수를 실행합니다.

```javascript
startResearchReport("How smartphone use before sleep affects learning performance", "you@example.com")
```

2. 받은 이메일에 A, B, C, 또는 NEW: ... 형식으로 답장합니다.
3. processResearchReplies()를 실행합니다.
4. 아래 결과를 확인합니다.

- Docs 초안이 업데이트되었는지
- Gmail 업데이트 메일에 변경 요약과 다음 옵션이 포함되었는지
- Sheets의 reports/changes/snapshots/execution_log에 로그가 남는지

## 8) 저장 위치

- Docs 폴더: 연구 및 보고서 생성 에이전트 문서
- 로그 스프레드시트: 연구 및 보고서 생성 에이전트 로그
- 스프레드시트 ID는 Script Properties의 RESEARCH_LOG_SPREADSHEET_ID에 자동 저장

## 9) 문제 해결

### OPENAI_API_KEY 오류

Script Properties 값과 키 유효성을 확인합니다.

### 답장 처리가 안 되는 경우

- processResearchReplies 트리거가 활성화되었는지 확인합니다.
- 이메일 제목에 [연구 및 보고서 생성 에이전트 {ID}]가 포함되어 있는지 확인합니다.
- 답장 메일이 읽지 않음 상태인지 확인합니다.

### 기존 보고서를 찾지 못하는 경우

Title을 기존과 동일하게 입력하면 같은 보고서를 이어서 수정합니다.

### 로그가 누락되는 경우

첫 실행 시 Sheets/Drive 권한을 승인했는지 확인합니다.
