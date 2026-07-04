from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()
model = "gpt-4.1-mini"

examples_resp = client.responses.create(
    model=model,
    input="제품 구입 관련 고객 문의 예시 3개만 번호와 함께 작성해줘.",
)
examples_text = examples_resp.output_text
print(examples_text)

classification_resp = client.responses.create(
    model=model,
    input=(
        f"다음 문의 3개를 각각 환불, 배송 지연, 계정 삭제 중 하나로 분류해줘.\n\n{examples_text}\n\n"
        "형식: 문의 번호 - 분류 - 짧은 근거"
    ),
)

print(classification_resp.output_text)
