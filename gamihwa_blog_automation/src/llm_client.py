from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Protocol

from dotenv import load_dotenv

logger = logging.getLogger(__name__)


class LLMClientProtocol(Protocol):
    def generate(self, prompt: str) -> dict[str, Any]:
        ...


class OpenAICompatClient:
    def __init__(self, api_key: str | None = None, base_url: str | None = None, model: str | None = None, timeout: int = 60) -> None:
        load_dotenv()
        self.api_key = api_key or os.getenv("OPENAI_API_KEY", "")
        self.base_url = base_url or os.getenv("OPENAI_BASE_URL", "")
        self.model = model or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.image_model = "dall-e-3"
        self.timeout = timeout

    def _validate(self) -> None:
        if not self.api_key:
            raise ValueError("OpenAI API 키가 설정되지 않았습니다. 프로젝트 폴더의 .env 파일에 OPENAI_API_KEY를 입력한 뒤 앱을 다시 실행해 주세요.")

    def generate(self, prompt: str) -> dict[str, Any]:
        self._validate()
        try:
            from openai import OpenAI
        except ImportError as exc:
            raise RuntimeError("openai 패키지가 설치되지 않았습니다. requirements.txt를 확인해 주세요.") from exc

        client = OpenAI(api_key=self.api_key, base_url=self.base_url or None, timeout=self.timeout)
        for attempt in range(2):
            try:
                response = client.responses.create(
                    model=self.model,
                    input=prompt,
                    temperature=0.7,
                    max_output_tokens=1800,
                )
                content = response.output_text
                return self._parse_json(content)
            except Exception as exc:
                logger.warning("LLM 요청 실패 (%s/%s): %s", attempt + 1, 2, exc)
                if attempt == 1:
                    raise RuntimeError(f"LLM 응답 생성에 실패했습니다: {exc}") from exc

        raise RuntimeError("LLM 응답 생성에 실패했습니다.")

    def _parse_json(self, content: str) -> dict[str, Any]:
        cleaned = re.sub(r"```(?:json)?", "", content).strip()
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            try:
                return json.loads(cleaned.replace("\n", ""))
            except json.JSONDecodeError as exc:
                raise RuntimeError("LLM 응답을 JSON으로 파싱하지 못했습니다. 응답 형식을 확인해 주세요.") from exc

    def generate_images(self, image_prompts: list[dict[str, str]]) -> list[dict[str, Any]]:
        """생성된 이미지 프롬프트로부터 실제 이미지를 생성합니다."""
        self._validate()
        try:
            from openai import OpenAI
        except ImportError as exc:
            raise RuntimeError("openai 패키지가 설치되지 않았습니다. requirements.txt를 확인해 주세요.") from exc

        client = OpenAI(api_key=self.api_key, base_url=self.base_url or None, timeout=self.timeout)
        images = []

        for idx, image_data in enumerate(image_prompts):
            if idx >= 1:  # 무료 테스트를 위해 최대 1개만 생성
                logger.info("이미지 생성 개수 제한에 도달했습니다. (최대 1개)")
                break

            try:
                prompt = image_data.get("prompt", "")
                if not prompt:
                    logger.warning(f"이미지 {idx + 1}: 프롬프트가 비어있습니다.")
                    continue

                logger.info(f"이미지 {idx + 1} 생성 중: {prompt[:50]}...")
                response = client.images.generate(
                    model=self.image_model,
                    prompt=prompt,
                    size="1024x1024",
                    quality="standard",
                    n=1,
                )

                image_url = response.data[0].url if response.data else None
                if image_url:
                    images.append({
                        "position": image_data.get("position", f"이미지{idx + 1}"),
                        "prompt": prompt,
                        "url": image_url,
                        "alt_text": image_data.get("alt_text", "생성된 이미지"),
                    })
                    logger.info(f"이미지 {idx + 1} 생성 완료")
                else:
                    logger.warning(f"이미지 {idx + 1}: URL을 받지 못했습니다.")

            except Exception as exc:
                logger.warning(f"이미지 {idx + 1} 생성 실패: {exc}")
                continue

        return images


class MockLLMClient:
    def __init__(self, response: dict[str, Any] | None = None) -> None:
        self.response = response or {
            "title_candidates": ["미용사 자격증 준비, 이렇게 시작해보세요", "미용학원 선택 전 꼭 확인할 점", "국비지원 과정과 학원 선택의 기준"],
            "recommended_title": "미용사 자격증 준비, 학원 선택 전 꼭 확인할 내용",
            "search_intent": "미용사 자격증 준비 과정과 학원 선택 정보를 찾는 사용자",
            "summary": "미용사 국가자격증을 준비하는 학생과 학부모가 학원 선택과 과정 이해에 도움을 받을 수 있도록 핵심 내용을 정리한 글입니다.",
            "outline": ["도입", "준비 과정 이해", "학원 선택 기준", "FAQ", "상담 유도"],
            "article_markdown": "# 미용사 자격증 준비, 학원 선택 전 꼭 확인할 내용\n\n미용사 국가자격증을 준비하는 분들에게는 체계적인 과정 이해와 학원 선택 기준이 중요합니다.\n\n## 이번 글에서 알 수 있는 내용\n- 과정의 기본 구조\n- 학원 선택 시 확인할 포인트\n- 상담 전 준비할 내용\n\n## 학원 선택 시 확인할 점\n- 교육 과정과 실습 비중\n- 국비지원 가능 여부\n- 상담과 커리큘럼의 적합성\n\n## 자주 묻는 질문\n- Q. 국비지원이 가능한가요?\n- A. 개인 상황과 과정 승인 상태에 따라 달라질 수 있습니다.\n\n## 상담 문의\n과정별 일정과 국비지원 가능 여부는 개인 상황에 따라 달라질 수 있으므로 상담을 통해 확인해 주세요.",
            "faq": [{"question": "국비지원이 가능한가요?", "answer": "개인 상황과 과정 승인 상태에 따라 달라질 수 있습니다."}],
            "cta": "과정별 일정과 국비지원 가능 여부는 개인 상황에 따라 달라질 수 있으므로 상담을 통해 확인해 주세요.",
            "hashtags": ["#미용사자격증", "#미용학원", "#국비지원"],
            "thumbnail_texts": ["미용사 자격증 준비", "학원 선택 체크리스트"],
            "image_prompts": [{"position": "상단", "purpose": "소개", "prompt": "미용학원 수업실에서 학생들이 실습하는 자연스러운 분위기", "negative_prompt": "비정상적인 손, 잘못된 도구, 왜곡된 얼굴", "ratio": "4:3", "overlay_text": "미용사 자격증 준비", "alt_text": "미용학원 실습 수업 장면"}],
            "fact_check": {"verified_claims": ["근거자료가 있는 경우만 반영됨"], "claims_to_verify": ["날짜, 수강료, 훈련시간 확인 필요"], "prohibited_claims_found": []},
        }

    def generate(self, prompt: str) -> dict[str, Any]:
        return self.response
