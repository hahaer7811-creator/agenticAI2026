from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
EXPORTS_DIR = BASE_DIR / "exports"
DB_PATH = DATA_DIR / "blog_history.db"
ACADEMY_PROFILE_PATH = DATA_DIR / "academy_profile.json"
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)


def load_academy_profile() -> dict[str, Any]:
    if ACADEMY_PROFILE_PATH.exists():
        with ACADEMY_PROFILE_PATH.open("r", encoding="utf-8") as f:
            return json.load(f)
    default_profile = {
        "academy_name": "감미화미용학원",
        "region": "경상남도 김해시",
        "founded_year": "1986년",
        "education_fields": [
            "미용사 일반",
            "이용사",
            "피부미용",
            "네일미용",
            "메이크업",
            "헤어 실무",
            "과정평가형 국가자격 과정",
            "국민내일배움카드 국비지원 과정",
            "일반고 위탁교육",
        ],
        "target_audiences": [
            "미용 국가자격증을 준비하는 학생",
            "고등학생",
            "취업 준비생",
            "경력단절 여성",
            "미용실 창업 준비자",
            "직장인",
        ],
        "tone": "전문적이지만 어렵지 않은 말투",
        "cta": "과정별 일정과 국비지원 가능 여부는 개인 상황에 따라 달라질 수 있으므로 상담을 통해 확인해 주세요.",
        "phone": "",
        "homepage": "",
        "default_model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "default_temperature": 0.7,
        "default_max_tokens": 1800,
        "default_image_count": 3,
        "forbidden_expressions": ["무조건 합격", "전액 무료", "최고", "유일", "가장 많은", "정부 인증"],
        "claims_to_verify": ["날짜", "수강료", "훈련시간", "자격 과정 명칭", "국비지원 여부"],
        "default_length": "보통",
        "default_region_keyword": "김해 미용학원",
        "intro": "감미화미용학원은 학생과 학부모가 이해하기 쉬운 방식으로 실무 중심 교육과 상담을 함께 제공합니다.",
    }
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with ACADEMY_PROFILE_PATH.open("w", encoding="utf-8") as f:
        json.dump(default_profile, f, ensure_ascii=False, indent=2)
    return default_profile


def save_academy_profile(profile: dict[str, Any]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with ACADEMY_PROFILE_PATH.open("w", encoding="utf-8") as f:
        json.dump(profile, f, ensure_ascii=False, indent=2)


def ensure_directories() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
