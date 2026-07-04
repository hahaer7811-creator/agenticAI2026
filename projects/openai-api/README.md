# OpenAI API 예제

`projects/openai-api/`는 OpenAI API를 실습할 수 있는 실행형 Python 예제 모음입니다.

## 빠른 시작

1. 공용 환경 파일을 설정합니다.
   - `projects/.env`에 `OPENAI_API_KEY`를 입력합니다.
2. 의존성을 설치합니다.
   - `pip install -r projects/openai-api/requirements.txt`

## 예제 실행

저장소 루트 기준으로 아래 명령을 실행합니다.

- 텍스트 생성
   - `python projects/openai-api/text_generation.py`
- 이미지 생성 (`data/openai-api/poster.png` 저장)
   - `python projects/openai-api/image_generate.py`
- 임베딩 예제
   - `python projects/openai-api/embedding_search.py`
- 분류/추출 (JSON)
   - `python projects/openai-api/classify_extract.py`
- 비전 이해 (`data/openai-api/poster.png` 읽기)
   - `python projects/openai-api/vision_understanding.py`
- 구조화 출력 (JSON)
   - `python projects/openai-api/structured_output.py`

## 참고

- `vision_understanding.py`는 저장소 루트의 `data/openai-api/poster.png`를 사용합니다.
- 모든 스크립트는 `load_dotenv(..., override=True)`로 `projects/.env` 값을 불러옵니다.

## 파일 구성

- `text_generation.py`: 최소 텍스트 응답 예제
- `image_generate.py`: 이미지 생성 예제
- `embedding_search.py`: 임베딩 생성 예제
- `classify_extract.py`: 구조화 추출 예제
- `vision_understanding.py`: 이미지+텍스트 입력 예제
- `structured_output.py`: JSON 출력 파싱 예제

## 주의사항

- `projects/.env`는 Git에 커밋하지 않습니다.
- `load_dotenv(..., override=True)`를 사용하므로 `projects/.env` 값이 기존 프로세스 환경변수보다 우선합니다.
