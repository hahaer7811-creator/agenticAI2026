import base64
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()

img = client.images.generate(
    model="gpt-image-1",
    prompt="봄 캠퍼스 홍보 포스터, 따뜻한 톤",
    size="1024x1024",
)

output_dir = Path(__file__).resolve().parents[2] / "data" / "openai-api"
output_dir.mkdir(parents=True, exist_ok=True)
output_path = output_dir / "poster.png"

output_path.write_bytes(base64.b64decode(img.data[0].b64_json))
print(f"saved: {output_path}")
