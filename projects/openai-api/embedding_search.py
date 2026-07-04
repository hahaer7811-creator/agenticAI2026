from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)  # projects/.env에서 OPENAI_API_KEY 로드
client = OpenAI()

query = "환불은 언제 처리돼?"
docs = ["환불 절차", "배송 지연", "계정 삭제"]
vectors = client.embeddings.create(model="text-embedding-3-small", input=[*docs, query]).data
doc_vecs, q_vec = vectors[:-1], vectors[-1].embedding

# Cosine similarity = dot product (embeddings are unit vectors)
similarities = [
    (doc, sum(a * b for a, b in zip(vec.embedding, q_vec)))
    for doc, vec in zip(docs, doc_vecs)
]
for doc, score in sorted(similarities, key=lambda x: x[1], reverse=True):
    print(f"{score:.4f}  {doc}")

print()
for doc, vec in zip(docs, doc_vecs):
    print(f"dim={len(vec.embedding)}  {doc}")
print(f"dim={len(q_vec)}  {query}")
