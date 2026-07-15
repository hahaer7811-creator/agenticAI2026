from __future__ import annotations

import re
from typing import Any


class SEOAnalyzer:
    def __init__(self, primary_keyword: str = "") -> None:
        self.primary_keyword = primary_keyword
        self.default_forbidden_expressions = ["무조건 합격", "전액 무료", "최고", "유일", "가장 많은", "정부 인증"]

    def analyze(self, text: str, keywords: list[str] | None = None, forbidden_expressions: list[str] | None = None) -> dict[str, Any]:
        keywords = keywords or [self.primary_keyword]
        forbidden_expressions = forbidden_expressions or self.default_forbidden_expressions
        paragraphs = [p for p in re.split(r"\n\s*\n", text) if p.strip()]
        sentences = re.split(r"(?<=[.!?])\s+", text)
        words = re.findall(r"[가-힣A-Za-z0-9]+", text)
        heading_count = len(re.findall(r"^#{1,6}\s", text, flags=re.MULTILINE))
        keyword_count = sum(text.count(keyword) for keyword in keywords if keyword)
        avg_sentence_length = round(sum(len(re.findall(r"[가-힣A-Za-z0-9]+", s)) for s in sentences) / max(len(sentences), 1), 1)
        forbidden_found = [item for item in forbidden_expressions if item and item.lower() in text.lower()]

        score = 70
        if keyword_count > 0:
            score += 8
        if heading_count >= 3:
            score += 5
        if len(paragraphs) >= 3:
            score += 5
        if len(sentences) >= 5:
            score += 5
        if not forbidden_found:
            score += 5
        score = min(score, 100)

        return {
            "word_count": len(words),
            "paragraph_count": len(paragraphs),
            "heading_count": heading_count,
            "average_sentence_length": avg_sentence_length,
            "keyword_count": keyword_count,
            "forbidden_expressions_found": forbidden_found,
            "cta_present": "상담" in text or "문의" in text,
            "faq_present": "질문" in text and "답변" in text,
            "score": score,
            "warning": self._build_warnings(paragraphs, keyword_count, forbidden_found),
        }

    def _build_warnings(self, paragraphs: list[str], keyword_count: int, forbidden_found: list[str]) -> list[str]:
        warnings: list[str] = []
        if any(len(p) > 400 for p in paragraphs):
            warnings.append("문단이 너무 깁니다.")
        if keyword_count > 8:
            warnings.append("핵심 키워드가 과도하게 반복됩니다.")
        if forbidden_found:
            warnings.append("금지 표현이 포함되어 있습니다.")
        return warnings
