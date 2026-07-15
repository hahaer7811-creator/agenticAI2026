from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from docx import Document

from .config import EXPORTS_DIR
from .utils import sanitize_filename


class Exporter:
    def __init__(self, export_dir: str | Path | None = None) -> None:
        self.export_dir = Path(export_dir or EXPORTS_DIR)
        self.export_dir.mkdir(parents=True, exist_ok=True)

    def export_txt(self, article: dict[str, Any], title: str = "blog") -> Path:
        content = article.get("article_markdown", "") or article.get("article_plain_text", "")
        filename = f"{sanitize_filename(title)}.txt"
        path = self.export_dir / filename
        path.write_text(content, encoding="utf-8")
        return path

    def export_markdown(self, article: dict[str, Any], title: str = "blog") -> Path:
        path = self.export_dir / f"{sanitize_filename(title)}.md"
        path.write_text(article.get("article_markdown", ""), encoding="utf-8")
        return path

    def export_docx(self, article: dict[str, Any], title: str = "blog") -> Path:
        document = Document()
        document.add_heading(article.get("recommended_title", title), level=1)
        document.add_paragraph(f"생성일: {article.get('created_at', '')}")
        document.add_paragraph(f"핵심 키워드: {', '.join(article.get('hashtags', []))}")
        document.add_paragraph("제목 후보")
        for candidate in article.get("title_candidates", []):
            document.add_paragraph(candidate, style="List Bullet")
        document.add_heading("최종 원고", level=2)
        document.add_paragraph(article.get("article_markdown", ""))
        document.add_heading("FAQ", level=2)
        for item in article.get("faq", []):
            document.add_paragraph(f"Q: {item.get('question', '')}")
            document.add_paragraph(f"A: {item.get('answer', '')}")
        document.add_heading("해시태그", level=2)
        document.add_paragraph(", ".join(article.get("hashtags", [])))
        document.add_heading("이미지 제작 프롬프트", level=2)
        for image in article.get("image_prompts", []):
            document.add_paragraph(f"위치: {image.get('position', '')}")
            document.add_paragraph(f"프롬프트: {image.get('prompt', '')}")
        document.add_heading("사실 확인 체크리스트", level=2)
        fact_check = article.get("fact_check", {})
        for item in fact_check.get("claims_to_verify", []):
            document.add_paragraph(item, style="List Bullet")

        filename = f"{sanitize_filename(title)}.docx"
        path = self.export_dir / filename
        document.save(path)
        return path
