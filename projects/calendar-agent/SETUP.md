# 📋 Calendar Agent 설정 가이드

## ✅ Step 0: 사전 준비 체크리스트

다음을 확인하고 준비하세요:

- [ ] Google Account (Gmail 있음)
- [ ] OpenAI API 키 발급됨 (https://platform.openai.com)
- [ ] OpenAI 계정에 크레딧 있음 ($5+)
- [ ] Chrome/Safari 최신 버전
- [ ] 메모장이나 텍스트 에디터 준비

**크레딧 확인 방법**:
1. https://platform.openai.com/account/billing/overview 방문
2. "Credits" 또는 "Usage" 확인

---

## 🚀 Step 1: Google Apps Script 프로젝트 생성

1. [Google Forms](https://forms.google.com) 접속
2. "빈 양식" 선택
3. 제목: "개인 일정 관리 에이전트"
4. 질문 1개 추가:
   - 질문: "일정을 입력해주세요"
   - 유형: "단답식 텍스트"
   - 필수: 체크
5. "응답" 탭 → 스프레드시트 아이콘 클릭
6. "새 스프레드시트 만들기" 선택 후 이름을 `calendar-agent-responses`로 지정
7. 생성된 응답 스프레드시트 열기
8. 응답 스프레드시트에서 "확장 프로그램" → "Apps Script" 클릭
9. Apps Script 프로젝트 이름을 `calendar-agent`로 변경

이 방식이 중요한 이유:
- 현재 코드는 `e.values[1]`를 사용합니다.
- 따라서 Form 자체보다 응답 스프레드시트의 제출 이벤트에 맞춰 연결하는 편이 가장 단순합니다.

## 🔑 Step 2: OpenAI API 키 설정

1. 저장소 루트 `projects/.env`에서 `OPENAI_API_KEY` 값을 먼저 확인합니다 (`projects/.env.example` 참고).
2. `projects/.env`에 `OPENAI_API_KEY`가 없으면 [OpenAI Platform](https://platform.openai.com)에서 새 키를 발급받아 `projects/.env`에 저장합니다.
3. `projects/.env`에 `OPENAI_API_KEY`가 있으면 그 값을 그대로 사용합니다.
4. GAS 편집기에서:
   - 왼쪽 메뉴 → "프로젝트 설정"
   - "스크립트 속성" 탭
   - `OPENAI_API_KEY`가 이미 있으면 기존 값을 재사용하거나 값만 업데이트
   - `OPENAI_API_KEY`가 없으면 "새로운 행 추가"
   - 속성: `OPENAI_API_KEY`
   - 값: `projects/.env`의 `OPENAI_API_KEY` 값
   - "저장"

## 📋 Step 3: 코드 추가

Apps Script 편집기에 아래 한 파일만 추가합니다.

### 파일: `Code.gs`
1. GAS 편집기 왼쪽 메뉴 → "+" 아이콘
2. "새 파일" 클릭
3. 파일 이름: `Code.gs`
4. 저장소에서 `projects/calendar-agent/Code.gs` 내용 복사
5. GAS 편집기에 붙여넣기

결과적으로 편집기에는 `Code.gs` 한 파일만 있으면 됩니다.

## 🔄 Step 4: 트리거 설정

GAS 편집기에서:

1. 왼쪽 메뉴 → "트리거" (⏰ 아이콘)
2. "새 트리거" 클릭
3. 설정:
   - **실행 함수**: `onFormSubmit`
   - **이벤트 소스**: `From spreadsheet` 선택
   - **이벤트 유형**: `On form submit`
   - **알림**: 실패 시 이메일 받기
4. "저장"

## ✅ Step 5: 테스트

테스트 전에 아래를 먼저 확인하세요.

```
1. Form 질문이 정확히 1개인지 확인
2. 질문 제목이 "일정을 입력해주세요"인지 확인
3. 응답이 연결된 스프레드시트에 저장되는지 확인
```

### 방법 1: 코드 테스트
```
GAS 편집기 → 함수 선택 → testCalendarAgent
→ "실행" 클릭 → 로그 확인
```

주의:
- `testCalendarAgent`는 파싱 후 실제 테스트 일정을 생성합니다.
- 테스트 일정 제목에는 `[TEST]` 접두사가 붙습니다.
- 동일 제목/동일 시작 시각 일정이 이미 있으면 중복 생성을 건너뜁니다.
- 필요하면 `Code.gs`의 `ENABLE_REAL_CREATE_IN_TEST` 값을 `false`로 바꿔 테스트 생성만 끌 수 있습니다.

### 방법 2: Form 테스트
```
1. Google Form 우측 상단 "보내기" 클릭
2. 링크 아이콘 선택 후 URL 복사
3. Safari 시크릿 창(개인 정보 보호 브라우징) 열기
4. 복사한 URL 접속
5. "일정을 입력해주세요"에 입력
   예: "내일 오전 10시에 회의"
6. 제출
7. Google Calendar 확인
8. GAS 편집기 → 로그 확인
```

문제가 있으면 아래 설정을 먼저 확인하세요.

```
1. Form의 "응답" 수집이 ON 상태인지 확인
2. "응답 1회로 제한"이 테스트 중에는 OFF인지 확인
3. 조직 제한(도메인 사용자만 허용)이 테스트 계정과 일치하는지 확인
```

## 📊 결과 확인

1. **Google Calendar**
   - [calendar.google.com](https://calendar.google.com)
   - 새 일정이 추가되었는지 확인

2. **Google Sheets (기록)**
   - 응답 스프레드시트 안에 `execution_log` 시트가 생겼는지 확인
   - `run_id`, `level`, `message`가 기록되는지 확인

3. **GAS 로그**
   - GAS 편집기 → "실행 로그" 확인
   - `완료: ...` 또는 오류 메시지가 출력되는지 확인
