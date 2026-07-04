import base64
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()

image_path = Path(__file__).resolve().parents[2] / "data" / "openai-api" / "poster.png"
image_b64 = base64.b64encode(image_path.read_bytes()).decode("ascii")

resp = client.responses.create(
    model="gpt-4.1-mini",
    input=[{"role": "user", "content": [
        {"type": "input_text", "text": "이 그림을 간결하게 설명해줘."},
        {"type": "input_image", "image_url": f"data:image/png;base64,{image_b64}"},
    ]}],
)

print(resp.output_text)
