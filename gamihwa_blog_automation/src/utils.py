from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path
from typing import Any


def sanitize_filename(text: str) -> str:
    cleaned = re.sub(r"[^0-9A-Za-z가-힣._-]+", "_", text).strip("._-")
    return cleaned or "download"


def now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def safe_json_dumps(value: Any) -> str:
    import json

    return json.dumps(value, ensure_ascii=False, indent=2)


def ensure_text(value: str | None) -> str:
    return value or ""
