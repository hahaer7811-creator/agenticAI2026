# 감미화미용학원 블로그 콘텐츠 자동화

이 프로젝트는 감미화미용학원 담당자가 주제와 핵심 키워드만 입력하면, 네이버 블로그용 제목, 본문, FAQ, 이미지 제작 프롬프트, 사실 검증 항목, 다운로드 파일을 자동으로 생성할 수 있도록 만든 Streamlit 앱입니다.

## 1. 프로그램 소개
- 블로그 초안 생성
- 제목 후보 5개와 추천 제목 생성
- 본문, 목차, 요약, FAQ 생성
- 이미지 프롬프트 생성
- SQLite 저장
- TXT, Markdown, DOCX 다운로드
- 자동 발행 기능은 포함하지 않고, 향후 연동을 위한 인터페이스를 분리해 두었습니다.

## 2. Python 설치 확인 방법
PowerShell 또는 CMD에서 아래 명령으로 확인합니다.

```powershell
python --version
```

Python 3.11 이상이 필요합니다.

## 3. 가상환경 생성 방법
PowerShell:

```powershell
python -m venv .venv
```

CMD:

```cmd
python -m venv .venv
```

## 4. 가상환경 실행 방법
PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

CMD:

```cmd
.venv\Scripts\activate.bat
```

## 5. 라이브러리 설치 방법

```powershell
pip install -r requirements.txt
```

## 6. .env.example을 .env로 복사하는 방법
PowerShell:

```powershell
copy .env.example .env
```

CMD:

```cmd
copy .env.example .env
```

## 7. API 키 입력 방법
.env 파일을 열고 다음처럼 입력합니다.

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=
OPENAI_MODEL=gpt-4o-mini
```

## 8. 프로그램 실행 방법

```powershell
streamlit run app.py
```

## 9. 종료 방법
실행 중인 터미널에서 Ctrl + C를 누르면 종료됩니다.

## 10. 데이터 저장 위치
- SQLite DB: data/blog_history.db
- 학원 프로필: data/academy_profile.json
- 다운로드 파일: exports/

## 11. 글 다운로드 위치
- TXT, Markdown, DOCX는 exports 폴더에 저장됩니다.

## 12. 자주 발생하는 오류
- ModuleNotFoundError: 패키지를 다시 설치합니다.
- Streamlit 실행 오류: Python 환경이 올바른지 확인합니다.
- API 키 오류: .env 파일의 키가 올바른지 확인합니다.

## 13. API 키가 없을 때 나타나는 오류
OpenAI API 키가 없으면 앱에서 명확한 오류 메시지를 표시합니다.

## 14. streamlit run app.py 실행 방법
PowerShell 기준:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
streamlit run app.py
```

## 15. Windows PowerShell 명령어
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
streamlit run app.py
```

## 16. CMD 명령어
```cmd
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
copy .env.example .env
streamlit run app.py
```

## 17. 기능별 사용 방법
- 블로그 글 생성: 주제, 키워드, 교육 분야, 대상 독자 등을 입력하고 생성 버튼을 누릅니다.
- 콘텐츠 캘린더: 한 달치 주제 추천을 확인합니다.
- 글 보관함: 저장된 글을 열람하고 삭제할 수 있습니다.
- 설정: 학원 기본 정보와 생성 옵션을 수정합니다.

## 18. 개인정보 및 사실 검증 주의사항
- 개인정보를 자동으로 넣지 않습니다.
- 근거자료가 없는 수치나 날짜는 만들지 않습니다.
- 확인이 필요한 내용은 [확인 필요]로 표시합니다.
