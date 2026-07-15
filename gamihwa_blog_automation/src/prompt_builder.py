from __future__ import annotations

from typing import Any


class PromptBuilder:
    def __init__(self, academy_profile: dict[str, Any] | None = None) -> None:
        self.academy_profile = academy_profile or {}

    def build_prompt(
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
    ) -> str:
        academy_name = self.academy_profile.get("academy_name", "감미화미용학원")
        region = self.academy_profile.get("region", "경상남도 김해시")
        founded_year = self.academy_profile.get("founded_year", "1986년")
        education_summary = ", ".join(education_fields) if education_fields else "미용사 일반"
        tone_style = tone or self.academy_profile.get("tone", "친절한 전문가")
        cta = self.academy_profile.get("cta", "상담을 통해 확인해 주세요.") if consultation_cta else ""
        
        # 글 길이별 상세 지침
        length_instructions = {
            "짧게": "최소 800자, 최대 1200자. 핵심만 간결하게.",
            "보통": "최소 1500자, 최대 2500자. 설명과 예시가 있는 표준적인 길이.",
            "길게": "최소 3000자, 최대 5000자. 상세한 설명, 여러 섹션, 풍부한 예시와 사례 포함.",
            "직접 입력": f"지정된 길이로 작성.",
        }
        length_guide = length_instructions.get(length, length_instructions["보통"])

        prompt = """
당신은 한국 미용학원 블로그 콘텐츠 작가입니다.
학원명: {academy_name}
지역: {region}
개원연도: {founded_year}
교육 분야: {education_summary}
글의 말투: {tone_style}

다음 지침을 반드시 지켜서 한국어 블로그 글을 작성하세요.
- 전문적이지만 어렵지 않은 말투로 작성한다.
- 과장된 광고 표현을 사용하지 않는다.
- 근거자료에 없는 날짜, 금액, 훈련시간, 합격률, 취업률은 만들지 않는다.
- 확인되지 않은 정보는 [확인 필요]로 표시한다.
- 국가자격증, 국비지원, 교육과정 관련 내용은 개인 상황에 따라 다를 수 있음을 안내한다.
- 금지 표현: {forbidden_text}
- 상담 CTA: {cta_text}
- 글 길이: {length_guide}
- 글 길이 지침을 꼭 지켜서 충분하고 읽을 만한 분량의 글을 작성한다.
- 섹션을 나누어 가독성 있게 구성하고, 적절한 리스트와 강조를 사용한다.
- 실제 사례나 시나리오를 포함하여 독자가 공감할 수 있도록 작성한다.

주제: {topic}
핵심 키워드: {primary_keyword}
보조 키워드: {secondary_text}
대상 독자: {audience}
글의 목적: {purpose}
글 길이: {length}
근거자료:
{evidence_material}

다음 JSON 형식으로만 응답하세요.
{{
  "title_candidates": [],
  "recommended_title": "",
  "search_intent": "",
  "summary": "",
  "outline": [],
  "article_markdown": "",
  "faq": [{{"question": "", "answer": ""}}],
  "cta": "",
  "hashtags": [],
  "thumbnail_texts": [],
  "image_prompts": [{{"position": "", "purpose": "", "prompt": "", "negative_prompt": "", "ratio": "", "overlay_text": "", "alt_text": ""}}],
  "fact_check": {{"verified_claims": [], "claims_to_verify": [], "prohibited_claims_found": []}}
}}

추가 요구사항:
{extra_requirements}

지역 키워드 사용 여부: {region_usage}
지역 키워드: {region_keyword}
""".format(
            academy_name=academy_name,
            region=region,
            founded_year=founded_year,
            education_summary=education_summary,
            tone_style=tone_style,
            forbidden_text=", ".join(prohibited_content) if prohibited_content else "없음",
            cta_text=cta if cta else "사용하지 않음",
            length_guide=length_guide,
            topic=topic,
            primary_keyword=primary_keyword,
            secondary_text=", ".join(secondary_keywords) if secondary_keywords else "없음",
            audience=audience,
            purpose=purpose,
            length=length,
            evidence_material=evidence_material or "없음",
            extra_requirements=extra_requirements or "없음",
            region_usage="사용" if include_region_keyword else "사용 안 함",
            region_keyword=region_keyword or "없음",
        )
        return prompt
