# 📘 Learning Assistant Agent 설정 가이드

## ✅ Step 0: 사전 준비

다음을 준비하세요.

- [ ] Google 계정
- [ ] OpenAI API 키
- [ ] Gmail 사용 가능
- [ ] Google Form 사용 가능

## 🚀 Step 1: Google Form 만들기

1. [Google Forms](https://forms.google.com) 접속
2. `빈 양식` 선택
3. 제목: `학습 도우미`
4. 질문 4개 추가
   - `학생 이름` : 단답형
   - `학생 이메일` : 단답형
   - `주제` : 단답형
   - `난이도` : 드롭다운
5. 난이도 보기값 입력
   - `쉬움`
   - `보통`
   - `어려움`
6. 네 질문 모두 `필수`로 설정
7. `응답` 탭에서 스프레드시트 아이콘 클릭
8. 새 응답 스프레드시트 생성 (learning-assistant-agent-responses)

## 🔑 Step 2: Apps Script와 API 키 설정

1. Form 우측 상단 `⋮` 또는 상단 메뉴에서 `Apps Script` 열기
2. 저장소의 `projects/learning-assistant-agent/Code.gs` 내용을 그대로 복사
3. GAS 편집기의 기본 파일 내용을 지우고 붙여넣기
4. 저장소 루트 `projects/.env`에서 `OPENAI_API_KEY` 값을 확인
5. GAS 편집기 `프로젝트 설정` → `스크립트 속성`
6. 아래 키를 추가
   - 속성: `OPENAI_API_KEY`
   - 값: `projects/.env`의 실제 API 키

## 📌 Step 3: 트리거 설정

트리거는 2개가 필요합니다.

1. `onFormSubmit`
   - Select event source: `From form`
   - Select event type: `On form submit`

2. `processQuizReplies`
   - Select event source: `Time-driven`
   - Select type of time based trigger: `Minutes timer`
   - Select minute interval: `Every 5 minutes`

이유:
- 첫 번째 트리거는 퀴즈 생성과 이메일 발송 담당
- 두 번째 트리거는 학생 답장을 읽고 채점하는 담당

## ✅ Step 4: 테스트

### 방법 1: 샘플 퀴즈 발송 테스트

1. GAS 편집기에서 `sendSampleQuiz` 실행
2. 본인 Gmail로 퀴즈 메일이 오는지 확인
3. 받은 퀴즈 메일에 아래 형식(`테스트 ID`, `Q1`, `Q2`, `Q3`)으로 답장
4. `processQuizReplies`를 수동 실행하거나 트리거 실행까지 대기
5. 피드백 메일 수신 및 `답장기록`/`채점결과` 시트 반영 확인

### 방법 2: 실제 Form 테스트

1. Form을 직접 제출
2. 이메일에서 퀴즈 수신 확인
3. 아래 형식으로 그대로 답장

```text
테스트 ID: T-20260629-123000
Q1: A
Q2: B
Q3: C
```

4. `processQuizReplies` 트리거가 실행될 때까지 기다리거나 수동 실행
5. 채점 결과 이메일 수신 확인

## 📊 Step 5: 결과 확인

응답 스프레드시트에서 아래 시트를 확인하세요.

1. `퀴즈요청`
   - 누가 어떤 주제로 요청했는지
   - 현재 상태가 무엇인지

2. `퀴즈문항`
   - 각 테스트의 Q1, Q2, Q3
   - 정답과 해설

3. `답장기록`
   - 학생 답장이 형식에 맞게 파싱됐는지

4. `채점결과`
   - 점수
   - 문항별 정오답
   - 오답 피드백

5. `실행로그`
   - 생성/발송/채점 흐름의 실행 로그

## 🔧 자주 생기는 문제

### 퀴즈 메일이 안 옴

- `학생 이메일` 입력값 확인
- Gmail 발송 권한 승인 여부 확인
- Form에서 연 GAS 프로젝트인지 확인 (`FormApp.getActiveForm()`이 `null`이면 잘못 연 것)
- Form `응답` 탭에서 응답 스프레드시트가 연결되어 있는지 확인

### 답장을 보냈는데 채점이 안 됨

- 답장에 `테스트 ID`, `Q1`, `Q2`, `Q3`가 그대로 있는지 확인
- `processQuizReplies` 트리거가 설정됐는지 확인

### OpenAI 오류가 남

- Script Properties의 `OPENAI_API_KEY` 확인
- OpenAI 크레딧과 사용량 한도 확인
