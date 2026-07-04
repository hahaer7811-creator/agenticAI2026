# Gmail Summary Agent 설정 가이드

## Step 0. 사전 준비

다음을 먼저 확인하세요.

- Google 계정 사용 가능
- Gmail 받은편지함에 테스트용 메일 존재
- OpenAI API 키 발급 완료
- OpenAI 계정에 사용 가능한 크레딧 존재

## Step 1. Apps Script 프로젝트 만들기

1. https://script.google.com 에 접속합니다.
2. 새 프로젝트를 만듭니다.
3. 프로젝트 이름을 `gmail-summary-agent`로 설정합니다.

## Step 2. 코드 추가

Apps Script 편집기에 아래 한 파일만 추가합니다.

### 파일: `Code.gs`
1. 새 스크립트 파일을 만듭니다.
2. 이름을 `Code.gs`로 지정합니다.
3. `projects/gmail-summary-agent/Code.gs` 내용을 복사해 붙여넣습니다.

결과적으로 편집기에는 `Code.gs` 한 파일만 있으면 됩니다.

## Step 3. OpenAI API 키 설정

1. 저장소 루트 `projects/.env`에서 `OPENAI_API_KEY` 값을 먼저 확인합니다 (`projects/.env.example` 참고).
2. `projects/.env`에 `OPENAI_API_KEY`가 없으면 OpenAI에서 새 키를 발급받아 `projects/.env`에 저장합니다.
3. `projects/.env`에 `OPENAI_API_KEY`가 있으면 그 값을 그대로 사용합니다.
4. Apps Script 편집기에서 프로젝트 설정을 엽니다.
5. 스크립트 속성으로 이동합니다.
6. 아래 값을 추가합니다.
   - Key: `OPENAI_API_KEY`
   - Value: `projects/.env`의 `OPENAI_API_KEY` 값
7. 저장합니다.

`SUMMARY_SPREADSHEET_ID`는 직접 넣지 않아도 됩니다.
첫 실행 시 코드가 요약 결과용 스프레드시트를 만들고 자동으로 저장합니다.

## Step 4. 첫 실행

1. 함수 선택 드롭다운에서 `runEmailSummaryAgent`를 선택합니다.
2. 실행 버튼을 클릭합니다.
3. 처음 한 번은 권한 승인 화면이 나오면 승인합니다.

권한 승인 대상은 보통 아래와 같습니다.
- Gmail 읽기
- Google Sheets 쓰기
- 외부 URL 호출

## Step 5. 결과 확인

정상 동작 시 아래 순서로 처리됩니다.

1. Inbox에서 최근 5개 스레드 조회
2. 각 스레드의 최신 메시지 추출
3. OpenAI로 3개 bullet point 요약 생성
4. 요약 결과용 스프레드시트를 처음 한 번 자동 생성
5. Google Sheets에 요약 행 추가

확인 방법:

1. Google Drive에서 `gmail-summary-agent`를 찾습니다.
2. 생성된 스프레드시트를 엽니다.
3. `Sheet1` 시트를 확인합니다.
4. 프로젝트 설정의 Script Properties에서 `SUMMARY_SPREADSHEET_ID`가 저장되었는지 확인할 수 있습니다.

## Step 6. 로그 확인

Apps Script 편집기에서 실행 로그를 보면 아래와 같은 흐름을 확인할 수 있습니다.

- 저장된 메일 수
- 완료 로그

## 문제 해결

### "API 키가 없습니다"

원인:
- 스크립트 속성에 `OPENAI_API_KEY`가 저장되지 않았음

해결:
1. 프로젝트 설정을 엽니다.
2. 스크립트 속성에 `OPENAI_API_KEY`가 있는지 확인합니다.
3. 값이 비어 있지 않은지 확인한 뒤 다시 실행합니다.

### OpenAI 호출 실패 (`401`, `429` 등)

원인:
- 잘못된 API 키
- 사용량 초과 또는 크레딧 부족

해결:
1. OpenAI 대시보드에서 키를 다시 확인합니다.
2. Billing 또는 Usage 상태를 확인합니다.
3. 잠시 후 다시 실행합니다.

실행 결과에는 보통 아래와 같이 상태 코드와 응답 본문이 함께 표시됩니다.

- `API 오류: 401 / ...`
- `API 오류: 429 / ...`

### 시트가 보이지 않음

원인:
- 스프레드시트가 새로 생성되었지만 찾지 못함

해결:
1. Google Drive에서 `gmail-summary-agent`를 검색합니다.
2. 현재 실행한 Google 계정과 같은 계정인지 확인합니다.

### 저장되던 시트가 더 이상 열리지 않음

원인:
- Script Properties에 저장된 `SUMMARY_SPREADSHEET_ID`가 삭제된 스프레드시트를 가리킴

해결:
1. 프로젝트 설정을 엽니다.
2. Script Properties에서 `SUMMARY_SPREADSHEET_ID` 값을 확인합니다.
3. 해당 스프레드시트가 이미 삭제되었다면 `SUMMARY_SPREADSHEET_ID`를 지운 뒤 다시 실행합니다.

### 요약 결과가 이상하거나 영어로 나옴

원인:
- 현재 프롬프트가 영어 요약 기준으로 작성되어 있음

해결:
1. `Code.gs`의 프롬프트를 수정합니다.
2. 예: `Summarize this email in 3 bullet points in Korean.`

## 확장 팁

- `MAX_THREADS` 값을 바꾸면 한 번에 처리하는 메일 수를 조정할 수 있습니다.
- Gmail 검색 조건을 추가하면 특정 메일만 처리하도록 확장할 수 있습니다.
- 시트 저장 전에 중복 여부를 확인하면 같은 메일의 반복 기록을 줄일 수 있습니다.
