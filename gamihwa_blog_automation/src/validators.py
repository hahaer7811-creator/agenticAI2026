from __future__ import annotations

import re
from typing import Any


def validate_inputs(topic: str, primary_keyword: str, audience: str, purpose: str) -> dict[str, Any]:
    errors: list[str] = []
    if not topic.strip():
        errors.append("블로그 주제를 입력해 주세요.")
    if not primary_keyword.strip():
        errors.append("핵심 키워드를 입력해 주세요.")
    if not audience.strip():
        errors.append("대상 독자를 선택해 주세요.")
    if not purpose.strip():
        errors.append("글의 목적을 선택해 주세요.")

    personal_info_pattern = re.compile(r"\b(\d{2,3}-?\d{3,4}-?\d{4}|[가-힣]{2,3}\s?\d{6})\b")
    if personal_info_pattern.search(topic + " " + primary_keyword + " " + audience + " " + purpose):
        errors.append("개인정보로 보이는 내용은 포함하지 마세요.")

    return {"valid": not errors, "errors": errors}


def detect_personal_info(text: str) -> list[str]:
    pattern = re.compile(r"\b(\d{2,3}-?\d{3,4}-?\d{4}|[가-힣]{2,3}\s?\d{6})\b")
    return pattern.findall(text)
