from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

from .config import DB_PATH
from .utils import now_str


class BlogStorage:
    def __init__(self, db_path: str | Path | None = None) -> None:
        self.db_path = Path(db_path or DB_PATH)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS blog_articles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    topic TEXT,
                    category TEXT,
                    target_audience TEXT,
                    purpose TEXT,
                    primary_keyword TEXT,
                    secondary_keywords TEXT,
                    recommended_title TEXT,
                    title_candidates TEXT,
                    article_markdown TEXT,
                    article_plain_text TEXT,
                    faq TEXT,
                    hashtags TEXT,
                    image_prompts TEXT,
                    fact_check TEXT,
                    seo_result TEXT,
                    source_material TEXT,
                    status TEXT,
                    memo TEXT
                )
                """
            )
            conn.commit()

    def save_article(
        self,
        topic: str,
        category: str,
        target_audience: str,
        purpose: str,
        primary_keyword: str,
        secondary_keywords: list[str],
        recommended_title: str,
        title_candidates: list[str],
        article_markdown: str,
        article_plain_text: str,
        faq: list[dict[str, str]],
        hashtags: list[str],
        image_prompts: list[dict[str, str]],
        fact_check: dict[str, Any],
        seo_result: dict[str, Any],
        source_material: str,
        status: str = "draft",
        memo: str = "",
    ) -> int:
        timestamp = now_str()
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.execute(
                """
                INSERT INTO blog_articles (
                    created_at, updated_at, topic, category, target_audience, purpose,
                    primary_keyword, secondary_keywords, recommended_title, title_candidates,
                    article_markdown, article_plain_text, faq, hashtags, image_prompts,
                    fact_check, seo_result, source_material, status, memo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    timestamp,
                    topic,
                    category,
                    target_audience,
                    purpose,
                    primary_keyword,
                    json.dumps(secondary_keywords, ensure_ascii=False),
                    recommended_title,
                    json.dumps(title_candidates, ensure_ascii=False),
                    article_markdown,
                    article_plain_text,
                    json.dumps(faq, ensure_ascii=False),
                    json.dumps(hashtags, ensure_ascii=False),
                    json.dumps(image_prompts, ensure_ascii=False),
                    json.dumps(fact_check, ensure_ascii=False),
                    json.dumps(seo_result, ensure_ascii=False),
                    source_material,
                    status,
                    memo,
                ),
            )
            conn.commit()
            return int(cursor.lastrowid)

    def get_article(self, article_id: int) -> dict[str, Any] | None:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute("SELECT * FROM blog_articles WHERE id = ?", (article_id,)).fetchone()
        if row is None:
            return None
        return self._row_to_dict(row)

    def list_articles(self, limit: int = 50) -> list[dict[str, Any]]:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT * FROM blog_articles ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [self._row_to_dict(row) for row in rows]

    def update_article(self, article_id: int, **fields: Any) -> None:
        fields["updated_at"] = now_str()
        assignments = ", ".join(f"{key} = ?" for key in fields)
        values = list(fields.values()) + [article_id]
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(f"UPDATE blog_articles SET {assignments} WHERE id = ?", values)
            conn.commit()

    def delete_article(self, article_id: int) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("DELETE FROM blog_articles WHERE id = ?", (article_id,))
            conn.commit()

    def _row_to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        result = dict(row)
        for key in ["secondary_keywords", "title_candidates", "faq", "hashtags", "image_prompts", "fact_check", "seo_result"]:
            value = result.get(key)
            if isinstance(value, str):
                try:
                    result[key] = json.loads(value)
                except json.JSONDecodeError:
                    result[key] = [] if key in {"secondary_keywords", "title_candidates", "faq", "hashtags", "image_prompts"} else {}
        return result
