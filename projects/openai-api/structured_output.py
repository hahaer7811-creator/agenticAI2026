from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()


def ask(prompt: str) -> str:
    return client.responses.create(model="gpt-4.1-mini", input=prompt).output_text

minutes_text = ask("팀 주간회의 회의록 예시를 간단히 작성해줘. (의사결정, 할 일, 담당자, 일정 포함)")
print(minutes_text)

print(ask(
    "아래 회의록을 JSON으로 변환해줘. 설명 문장/마크다운 없이 JSON 객체 하나만 출력해.\n\n"
    f"{minutes_text}\n\n"
    "스키마: {meeting_title, date, attendees[], decisions[], action_items[{owner, due_date, task}]}"
))
