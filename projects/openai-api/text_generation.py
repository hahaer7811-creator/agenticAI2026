from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()

response = client.responses.create(
    model="gpt-4.1",
    input="한 문장으로 OpenAI API를 설명해줘.",
)

print(response.output_text)
