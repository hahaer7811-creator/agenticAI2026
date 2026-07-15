from __future__ import annotations

import json
import logging
from typing import Any

from .config import load_academy_profile
from .llm_client import LLMClientProtocol, MockLLMClient, OpenAICompatClient
from .prompt_builder import PromptBuilder
from .seo_analyzer import SEOAnalyzer
from .storage import BlogStorage
from .validators import validate_inputs

logger = logging.getLogger(__name__)


class BlogGenerator:
    def __init__(self, llm_client: LLMClientProtocol | None = None, storage: BlogStorage | None = None) -> None:
        self.profile = load_academy_profile()
        self.prompt_builder = PromptBuilder(self.profile)
        self.seo_analyzer = SEOAnalyzer()
        self.llm_client = llm_client or OpenAICompatClient()
        self.storage = storage or BlogStorage()

    def generate_article(
        self,
        topic: str,
        primary_keyword: str,
        secondary_keywords: list[str],
        audience: str,
        purpose: str,
        education_fields: list[str],
        tone: str,
        evidence_material: str,
        include_region_keyword: bool,
        region_keyword: str,
        prohibited_content: list[str],
        consultation_cta: bool,
        length: str = "보통",
        extra_requirements: str = "",
        category: str = "일반",
        memo: str = "",
    ) -> dict[str, Any]:
        validation = validate_inputs(topic, primary_keyword, audience, purpose)
        if not validation["valid"]:
            raise ValueError("; ".join(validation["errors"]))

        prompt = self.prompt_builder.build_prompt(
            topic=topic,
            primary_keyword=primary_keyword,
            secondary_keywords=secondary_keywords,
            audience=audience,
            purpose=purpose,
            education_fields=education_fields,
            tone=tone,
            evidence_material=evidence_material,
            include_region_keyword=include_region_keyword,
            region_keyword=region_keyword,
            prohibited_content=prohibited_content,
            consultation_cta=consultation_cta,
            length=length,
            extra_requirements=extra_requirements,
        )

        try:
            result = self.llm_client.generate(prompt)
        except Exception as exc:
            logger.exception("LLM 호출 중 오류 발생")
            result = self._build_fallback_result(topic, primary_keyword, secondary_keywords, audience, purpose, evidence_material)

        seo_result = self.seo_analyzer.analyze(
            result.get("article_markdown", ""),
            keywords=[primary_keyword, *secondary_keywords],
            forbidden_expressions=prohibited_content,
        )

        # 이미지 생성 시도
        generated_images = []
        try:
            image_prompts = result.get("image_prompts", [])
            if image_prompts and hasattr(self.llm_client, 'generate_images'):
                logger.info(f"이미지 생성 시작: {len(image_prompts)}개")
                generated_images = self.llm_client.generate_images(image_prompts)
                logger.info(f"이미지 생성 완료: {len(generated_images)}개")
        except Exception as exc:
            logger.warning(f"이미지 생성 중 오류 발생: {exc}")

        article_id = self.storage.save_article(
            topic=topic,
            category=category,
            target_audience=audience,
            purpose=purpose,
            primary_keyword=primary_keyword,
            secondary_keywords=secondary_keywords,
            recommended_title=result.get("recommended_title", ""),
            title_candidates=result.get("title_candidates", []),
            article_markdown=result.get("article_markdown", ""),
            article_plain_text=result.get("article_markdown", ""),
            faq=result.get("faq", []),
            hashtags=result.get("hashtags", []),
            image_prompts=result.get("image_prompts", []),
            fact_check=result.get("fact_check", {}),
            seo_result=seo_result,
            source_material=evidence_material,
            status="draft",
            memo=memo,
        )

        return {
            "id": article_id,
            "title_candidates": result.get("title_candidates", []),
            "recommended_title": result.get("recommended_title", ""),
            "search_intent": result.get("search_intent", ""),
            "summary": result.get("summary", ""),
            "outline": result.get("outline", []),
            "article_markdown": result.get("article_markdown", ""),
            "faq": result.get("faq", []),
            "cta": result.get("cta", ""),
            "hashtags": result.get("hashtags", []),
            "thumbnail_texts": result.get("thumbnail_texts", []),
            "image_prompts": result.get("image_prompts", []),
            "generated_images": generated_images,
            "fact_check": result.get("fact_check", {}),
            "seo_result": seo_result,
            "source_material": evidence_material,
            "profile": self.profile,
        }

    def _build_fallback_result(
        self,
        topic: str,
        primary_keyword: str,
        secondary_keywords: list[str],
        audience: str,
        purpose: str,
        evidence_material: str,
    ) -> dict[str, Any]:
        secondary_text = ", ".join(secondary_keywords) if secondary_keywords else "기본 키워드"
        return {
            "title_candidates": [f"{topic}을 준비하는 방법", f"{topic}에 대한 이해하기 쉬운 가이드"],
            "recommended_title": f"{topic}을 준비하는 방법",
            "search_intent": f"{topic}에 대한 정보를 찾는 {audience}",
            "summary": f"{topic}에 대해 {primary_keyword} 중심으로 정리한 기본 가이드입니다.",
            "outline": ["도입", "핵심 포인트", "주의할 점", "상담 유도"],
            "article_markdown": f"# {topic}\n\n{topic}에 대한 내용을 {primary_keyword} 중심으로 정리해 보았습니다.\n\n## 이번 글에서 알 수 있는 내용\n- 핵심 키워드: {primary_keyword}\n- 보조 키워드: {secondary_text}\n- 대상 독자: {audience}\n\n## 핵심 내용\n{topic}에 대한 기본 정보를 먼저 확인하고, 실제 상담 전 필요한 내용을 함께 점검해 보시기 바랍니다.\n\n## 자주 묻는 질문\n- Q. 관련 과정은 어떻게 확인하나요?\n- A. 상담을 통해 과정별 일정과 지원 가능 여부를 확인해 주세요.\n\n## 상담 문의\n{purpose}에 필요한 내용은 상담을 통해 확인해 주세요.\n\n근거자료: {evidence_material or '없음'}",
            "faq": [{"question": "관련 상담은 어떻게 하나요?", "answer": "상담을 통해 자세히 확인할 수 있습니다."}],
            "cta": "과정별 일정과 지원 가능 여부는 상담을 통해 확인해 주세요.",
            "hashtags": [f"#{primary_keyword}", "#미용학원", "#상담"],
            "thumbnail_texts": [topic],
            "image_prompts": [{"position": "상단", "purpose": "소개", "prompt": f"{topic}를 설명하는 미용학원 수업 장면", "negative_prompt": "비정상적인 손, 잘못된 도구", "ratio": "4:3", "overlay_text": topic, "alt_text": topic}],
            "fact_check": {"verified_claims": ["근거자료가 있는 경우만 반영"], "claims_to_verify": ["날짜와 수강료 확인 필요"], "prohibited_claims_found": []},
        }
