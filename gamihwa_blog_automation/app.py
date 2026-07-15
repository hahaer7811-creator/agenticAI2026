from __future__ import annotations

import base64
import json
import logging
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

import streamlit as st
from openai import OpenAI

try:
    from dotenv import load_dotenv
except ImportError:
    load_dotenv = None

PROJECT_ROOT = Path(__file__).resolve().parent
PARENT_DIR = PROJECT_ROOT.parent
for candidate in (str(PROJECT_ROOT), str(PARENT_DIR)):
    if candidate not in sys.path:
        sys.path.insert(0, candidate)

from src.blog_generator import BlogGenerator
from src.config import ensure_directories, load_academy_profile, save_academy_profile
from src.content_calendar import ContentCalendar
from src.exporter import Exporter
from src.llm_client import MockLLMClient, OpenAICompatClient
from src.storage import BlogStorage
from src.validators import detect_personal_info

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

st.set_page_config(
    page_title="감미화미용학원 블로그 콘텐츠 자동화",
    page_icon="✍️",
    layout="wide",
)

LENGTH_GUIDES: dict[str, str] = {
    "짧게": "공백 포함 800~1,200자",
    "보통": "공백 포함 1,500~2,500자",
    "길게": "공백 포함 3,000~5,000자",
}

IMAGE_EXPORT_DIR = PROJECT_ROOT / "exports" / "images"

if load_dotenv is not None:
    load_dotenv(PROJECT_ROOT / ".env")

ensure_directories()


def get_api_key() -> str:
    """현재 실행 환경에 설정된 OpenAI API 키를 반환합니다."""
    return os.getenv("OPENAI_API_KEY", "").strip()


def build_length_instruction(length: str, custom_length: str) -> str:
    """UI의 글 길이 선택값을 실제 생성 지침으로 변환합니다."""
    if length in LENGTH_GUIDES:
        return LENGTH_GUIDES[length]

    digits = re.sub(r"[^0-9]", "", custom_length or "")
    if not digits:
        raise ValueError("직접 입력을 선택한 경우 목표 글자 수를 숫자로 입력하세요.")

    target = int(digits)
    if target < 300:
        raise ValueError("직접 입력 글자 수는 300자 이상으로 입력하세요.")

    lower = max(300, int(target * 0.9))
    upper = int(target * 1.1)
    return f"공백 포함 약 {target:,}자(허용 범위 {lower:,}~{upper:,}자)"


def build_extra_requirements(
    *,
    length_instruction: str,
    required_content: str,
    image_count: int,
) -> str:
    """BlogGenerator에 전달할 추가 프롬프트 지침을 구성합니다."""
    requirements = [
        f"최종 원고 분량은 {length_instruction}로 작성하라.",
        "충분하고 읽을 만한 분량의 글을 작성하고, 섹션을 나누어 가독성 있게 구성하며 실제 사례를 포함하라.",
        "도입부, 핵심 설명, 실제 적용 사례, 독자가 자주 묻는 질문, 마무리 순서로 자연스럽게 구성하라.",
        "각 섹션에는 의미가 분명한 소제목을 넣고, 한 문단이 지나치게 길어지지 않도록 나누어 작성하라.",
        "근거가 없는 수치·합격률·지원금·법령·제도 내용을 임의로 단정하지 말고, 확인이 필요한 내용은 확인 필요로 표시하라.",
        f"본문과 어울리는 이미지 프롬프트를 정확히 {image_count}개 작성하라.",
        "이미지 프롬프트에는 이미지 안에 한글 글자나 로고를 직접 그려 넣으라는 지시를 넣지 말라.",
    ]

    if required_content.strip():
        requirements.append(f"반드시 포함할 내용: {required_content.strip()}")

    return "\n".join(f"- {item}" for item in requirements)


def generate_images_with_dalle3(
    image_prompts: list[dict[str, Any]],
    *,
    image_count: int,
    api_key: str,
    size: str,
    quality: str,
    style: str,
) -> tuple[list[dict[str, Any]], list[str]]:
    """LLM이 만든 이미지 프롬프트를 이용해 DALL·E 3 이미지를 생성합니다."""
    if not api_key:
        return [], ["OPENAI_API_KEY가 설정되지 않아 실제 이미지를 생성하지 못했습니다."]

    client = OpenAI(api_key=api_key)
    IMAGE_EXPORT_DIR.mkdir(parents=True, exist_ok=True)

    generated_images: list[dict[str, Any]] = []
    errors: list[str] = []

    selected_prompts = image_prompts[: int(image_count)]

    for index, image_info in enumerate(selected_prompts, start=1):
        prompt = str(image_info.get("prompt", "")).strip()
        if not prompt:
            errors.append(f"이미지 {index}: 프롬프트가 비어 있어 건너뛰었습니다.")
            continue

        final_prompt = (
            f"{prompt}\n\n"
            "블로그 게시용 고품질 이미지. 화면 안에 글자, 워터마크, 상표 로고, 서명은 넣지 말 것. "
            "과도한 피부 보정이나 비현실적인 신체 표현을 피하고 자연스럽고 전문적인 분위기로 표현할 것."
        )

        try:
            response = client.images.generate(
                model="dall-e-3",
                prompt=final_prompt,
                size=size,
                quality=quality,
                style=style,
                n=1,
                response_format="b64_json",
            )

            image_data = response.data[0]
            image_base64 = image_data.b64_json
            if not image_base64:
                raise RuntimeError("이미지 데이터가 반환되지 않았습니다.")

            image_bytes = base64.b64decode(image_base64)
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"blog_image_{timestamp}_{index}.png"
            file_path = IMAGE_EXPORT_DIR / filename
            file_path.write_bytes(image_bytes)

            generated_images.append(
                {
                    "bytes": image_bytes,
                    "filename": filename,
                    "file_path": str(file_path),
                    "position": image_info.get("position", ""),
                    "purpose": image_info.get("purpose", ""),
                    "prompt": prompt,
                    "final_prompt": final_prompt,
                    "revised_prompt": getattr(image_data, "revised_prompt", None) or "",
                    "alt_text": image_info.get("alt_text", ""),
                }
            )
        except Exception as exc:
            logging.exception("DALL·E 3 이미지 생성 실패")
            errors.append(f"이미지 {index} 생성 실패: {exc}")

    return generated_images, errors


api_key = get_api_key()
api_mode = bool(api_key)

if "profile" not in st.session_state:
    st.session_state.profile = load_academy_profile()

if (
    "generator" not in st.session_state
    or st.session_state.get("generator_api_mode") != api_mode
):
    llm_client = OpenAICompatClient() if api_mode else MockLLMClient()
    storage = BlogStorage()
    st.session_state.generator = BlogGenerator(
        llm_client=llm_client,
        storage=storage,
    )
    st.session_state.generator_api_mode = api_mode

if "result" not in st.session_state:
    st.session_state.result = None

if "last_generated_title" not in st.session_state:
    st.session_state.last_generated_title = ""


st.title("감미화미용학원 블로그 콘텐츠 자동화")
st.caption(
    "주제와 키워드를 입력하면 충분한 분량의 블로그 원고, 제목, FAQ, "
    "이미지 프롬프트와 실제 이미지를 생성합니다."
)

if not api_key:
    st.info(
        "API 키가 없으면 기본 템플릿 기반 콘텐츠만 확인할 수 있습니다. "
        ".env 파일에 OPENAI_API_KEY를 입력하면 실제 글과 DALL·E 3 이미지를 생성할 수 있습니다."
    )

menu = st.sidebar.radio(
    "메뉴",
    ["블로그 글 생성", "콘텐츠 캘린더", "글 보관함", "설정"],
)

if menu == "블로그 글 생성":
    with st.form("generate_form"):
        topic = st.text_input("블로그 주제")
        primary_keyword = st.text_input("핵심 키워드")
        secondary_keywords_text = st.text_input("보조 키워드 (쉼표 구분)")

        education_fields = st.multiselect(
            "교육 분야",
            [
                "헤어",
                "피부",
                "네일",
                "메이크업",
                "이용",
                "국비지원",
                "일반고 위탁교육",
                "과정평가형",
                "취업",
                "창업",
                "기타",
            ],
        )

        audience = st.selectbox(
            "대상 독자",
            [
                "고등학생",
                "학부모",
                "취업 준비생",
                "성인 수강생",
                "직장인",
                "창업 준비자",
                "기타",
            ],
        )

        purpose = st.selectbox(
            "글의 목적",
            [
                "정보 제공",
                "과정 홍보",
                "상담 문의 유도",
                "자격증 안내",
                "취업 안내",
                "창업 안내",
                "비교 설명",
            ],
        )

        length = st.selectbox(
            "글 길이",
            ["짧게", "보통", "길게", "직접 입력"],
            help="짧게 800~1,200자 / 보통 1,500~2,500자 / 길게 3,000~5,000자",
        )
        custom_length = st.text_input(
            "직접 글자 수 지정",
            placeholder="예: 3500",
            help="글 길이에서 '직접 입력'을 선택했을 때만 사용합니다.",
        )

        tone = st.selectbox(
            "글의 분위기",
            [
                "친절한 전문가",
                "학부모 상담형",
                "학생 친화형",
                "전문 보고서형",
                "마케팅형",
            ],
        )

        region_keyword = st.text_input(
            "기본 지역 키워드",
            value=st.session_state.profile.get(
                "default_region_keyword",
                "김해 미용학원",
            ),
        )
        evidence_material = st.text_area("근거 자료 입력란")
        reference_url = st.text_input("참고 URL 입력란")
        required_content = st.text_area("반드시 포함할 내용")
        prohibited_content_text = st.text_input("포함하면 안 되는 내용")
        phone = st.text_input(
            "상담 전화번호",
            value=st.session_state.profile.get("phone", ""),
        )
        homepage = st.text_input(
            "홈페이지 주소",
            value=st.session_state.profile.get("homepage", ""),
        )

        st.markdown("#### 이미지 생성 설정")
        image_count = st.number_input(
            "이미지 프롬프트 및 실제 이미지 개수",
            min_value=1,
            max_value=5,
            value=int(st.session_state.profile.get("default_image_count", 3)),
        )
        generate_actual_images = st.checkbox(
            "DALL·E 3로 실제 이미지까지 자동 생성",
            value=False,
            disabled=not api_mode,
            help="선택하면 이미지 개수만큼 OpenAI Images API가 호출됩니다.",
        )
        image_size = st.selectbox(
            "이미지 크기",
            ["1024x1024", "1792x1024", "1024x1792"],
            help="정사각형 / 가로형 / 세로형",
        )
        image_quality = st.selectbox(
            "이미지 품질",
            ["standard", "hd"],
        )
        image_style = st.selectbox(
            "이미지 스타일",
            ["natural", "vivid"],
        )

        include_region_keyword = st.checkbox("지역 키워드 사용 여부", value=True)
        use_cta = st.checkbox("상담 CTA 사용 여부", value=True)
        submitted = st.form_submit_button("글 생성")

    if submitted:
        if not topic.strip() or not primary_keyword.strip():
            st.warning("주제와 핵심 키워드는 필수입니다.")
        else:
            try:
                length_instruction = build_length_instruction(length, custom_length)
            except ValueError as exc:
                st.warning(str(exc))
            else:
                with st.spinner("블로그 초안을 생성하는 중입니다..."):
                    secondary_keywords = [
                        item.strip()
                        for item in secondary_keywords_text.split(",")
                        if item.strip()
                    ]
                    prohibited_content = [
                        item.strip()
                        for item in prohibited_content_text.split(",")
                        if item.strip()
                    ]

                    extra_requirements = build_extra_requirements(
                        length_instruction=length_instruction,
                        required_content=required_content,
                        image_count=int(image_count),
                    )

                    evidence_with_reference = evidence_material.strip()
                    if reference_url.strip():
                        evidence_with_reference += f"\n참고 URL: {reference_url.strip()}"

                    if use_cta:
                        contact_lines = []
                        if phone.strip():
                            contact_lines.append(f"상담 전화번호: {phone.strip()}")
                        if homepage.strip():
                            contact_lines.append(f"홈페이지: {homepage.strip()}")
                        if contact_lines:
                            extra_requirements += "\n- CTA에 다음 정보를 정확히 사용하라: " + " / ".join(contact_lines)

                    try:
                        result = st.session_state.generator.generate_article(
                            topic=topic.strip(),
                            primary_keyword=primary_keyword.strip(),
                            secondary_keywords=secondary_keywords,
                            audience=audience,
                            purpose=purpose,
                            education_fields=education_fields,
                            tone=tone,
                            evidence_material=evidence_with_reference,
                            include_region_keyword=include_region_keyword,
                            region_keyword=region_keyword.strip(),
                            prohibited_content=prohibited_content,
                            consultation_cta=use_cta,
                            length=length_instruction,
                            extra_requirements=extra_requirements,
                            category=", ".join(education_fields)
                            if education_fields
                            else "일반",
                        )

                        image_prompts = result.get("image_prompts", [])
                        if isinstance(image_prompts, list):
                            result["image_prompts"] = image_prompts[: int(image_count)]
                        else:
                            result["image_prompts"] = []

                        result["requested_length"] = length_instruction
                        result["generated_images"] = []
                        result["image_generation_errors"] = []

                        if generate_actual_images:
                            with st.spinner(
                                f"DALL·E 3로 이미지 {int(image_count)}개를 생성하는 중입니다..."
                            ):
                                generated_images, image_errors = generate_images_with_dalle3(
                                    result["image_prompts"],
                                    image_count=int(image_count),
                                    api_key=api_key,
                                    size=image_size,
                                    quality=image_quality,
                                    style=image_style,
                                )
                                result["generated_images"] = generated_images
                                result["image_generation_errors"] = image_errors

                        st.session_state.result = result
                        st.session_state.last_generated_title = result.get(
                            "recommended_title",
                            topic,
                        )
                        st.success("블로그 초안이 생성되었습니다.")

                    except Exception as exc:
                        st.session_state.result = None
                        logging.exception("블로그 생성 실패")
                        st.error(f"생성 중 오류가 발생했습니다: {exc}")

    if st.session_state.result:
        result = st.session_state.result
        article_markdown = result.get("article_markdown", "")

        st.subheader("생성 결과")
        st.write(f"추천 제목: {st.session_state.last_generated_title}")
        st.caption(
            f"요청 분량: {result.get('requested_length', '')} · "
            f"현재 원고 길이: {len(article_markdown):,}자"
        )

        tab1, tab2, tab3, tab4, tab5 = st.tabs(
            [
                "최종 블로그 원고",
                "제목과 키워드",
                "SEO·가독성 점검",
                "이미지 제작 자료",
                "사실 확인",
            ]
        )

        with tab1:
            st.subheader(result.get("recommended_title", "생성된 블로그 원고"))
            st.text_area(
                "복사하기 좋은 형태",
                article_markdown,
                height=600,
            )
            st.download_button(
                "TXT 다운로드",
                article_markdown,
                file_name="blog_article.txt",
                mime="text/plain",
            )
            st.download_button(
                "Markdown 다운로드",
                article_markdown,
                file_name="blog_article.md",
                mime="text/markdown",
            )

        with tab2:
            st.write("제목 후보")
            for item in result.get("title_candidates", []):
                st.write(f"- {item}")
            st.write("추천 제목:", result.get("recommended_title", ""))
            st.write("핵심 키워드:", result.get("primary_keyword", ""))
            st.write("예상 독자 검색 의도:", result.get("search_intent", ""))

        with tab3:
            seo = result.get("seo_result", {})
            st.write(f"가독성 점수: {seo.get('score', 0)}")
            st.write(f"문단 수: {seo.get('paragraph_count', 0)}")
            st.write(f"소제목 수: {seo.get('heading_count', 0)}")
            st.write(f"평균 문장 길이: {seo.get('average_sentence_length', 0)}")
            st.write(f"키워드 반복 횟수: {seo.get('keyword_count', 0)}")
            st.write(
                f"CTA 포함 여부: {'포함' if seo.get('cta_present') else '미포함'}"
            )
            st.write(
                f"FAQ 포함 여부: {'포함' if seo.get('faq_present') else '미포함'}"
            )
            st.write("경고:", seo.get("warning", []))

        with tab4:
            st.subheader("실제 생성 이미지")

            generated_images = result.get("generated_images", [])
            image_errors = result.get("image_generation_errors", [])

            if generated_images:
                st.success(f"✅ {len(generated_images)}개의 이미지가 생성되었습니다.")

                for index, image in enumerate(generated_images, start=1):
                    st.markdown(f"### 이미지 {index}")
                    st.image(
                        image["bytes"],
                        caption=image.get("alt_text") or image.get("purpose", ""),
                        use_container_width=True,
                    )

                    info_col1, info_col2 = st.columns(2)
                    with info_col1:
                        st.write(f"**권장 위치:** {image.get('position', '')}")
                        st.write(f"**목적:** {image.get('purpose', '')}")
                    with info_col2:
                        st.download_button(
                            "이미지 PNG 다운로드",
                            data=image["bytes"],
                            file_name=image["filename"],
                            mime="image/png",
                            key=f"download_generated_image_{index}",
                        )
                        st.caption(f"저장 위치: {image.get('file_path', '')}")

                    with st.expander(f"이미지 {index}에 사용된 프롬프트"):
                        st.write("**원본 프롬프트**")
                        st.write(image.get("prompt", ""))
                        st.write("**최종 전달 프롬프트**")
                        st.write(image.get("final_prompt", ""))
                        if image.get("revised_prompt"):
                            st.write("**DALL·E 3 수정 프롬프트**")
                            st.write(image.get("revised_prompt", ""))

                    st.divider()
            else:
                if api_mode:
                    st.info(
                        "실제 이미지가 없습니다. 다음 글 생성 시 "
                        "'DALL·E 3로 실제 이미지까지 자동 생성'을 선택하세요."
                    )
                else:
                    st.info(
                        "OPENAI_API_KEY가 없어 실제 이미지를 생성하지 않았습니다."
                    )

            if image_errors:
                with st.expander("이미지 생성 오류 확인"):
                    for error in image_errors:
                        st.error(error)

            st.subheader("이미지 프롬프트 자료")
            image_prompts = result.get("image_prompts", [])

            if not image_prompts:
                st.info("생성된 이미지 프롬프트가 없습니다.")

            for index, image in enumerate(image_prompts, start=1):
                with st.expander(f"이미지 {index} 프롬프트", expanded=False):
                    st.write(f"**위치:** {image.get('position', '')}")
                    st.write(f"**목적:** {image.get('purpose', '')}")
                    st.write(f"**프롬프트:** {image.get('prompt', '')}")
                    st.write(
                        f"**네거티브 프롬프트:** "
                        f"{image.get('negative_prompt', '')}"
                    )
                    st.write(f"**비율:** {image.get('ratio', '')}")
                    st.write(
                        f"**오버레이 문구:** {image.get('overlay_text', '')}"
                    )
                    st.write(f"**대체 텍스트:** {image.get('alt_text', '')}")

        with tab5:
            fact_check = result.get("fact_check", {})
            st.write("확인된 내용:", fact_check.get("verified_claims", []))
            st.write("사용자 확인 필요:", fact_check.get("claims_to_verify", []))
            st.write(
                "금지 표현 검사:",
                fact_check.get("prohibited_claims_found", []),
            )

elif menu == "콘텐츠 캘린더":
    calendar = ContentCalendar()
    topics = calendar.build_monthly_topics()
    st.dataframe(topics, use_container_width=True)

    if topics:
        headers = list(topics[0].keys())
        csv_lines = [",".join(headers)]
        for item in topics:
            csv_lines.append(
                ",".join(str(item.get(header, "")) for header in headers)
            )
        csv_data = "\n".join(csv_lines)
    else:
        csv_data = ""

    st.download_button(
        "CSV 다운로드",
        data=csv_data,
        file_name="content_calendar.csv",
        mime="text/csv",
    )

elif menu == "글 보관함":
    storage = BlogStorage()
    articles = storage.list_articles()
    st.write("저장된 글 수:", len(articles))

    for article in articles:
        with st.expander(article.get("recommended_title", "제목 없음")):
            st.write(article.get("article_plain_text", ""))
            if st.button("삭제", key=f"delete_{article['id']}"):
                storage.delete_article(article["id"])
                st.rerun()

elif menu == "설정":
    profile = st.session_state.profile

    with st.form("settings_form"):
        profile["academy_name"] = st.text_input(
            "학원명",
            value=profile.get("academy_name", ""),
        )
        profile["region"] = st.text_input(
            "지역",
            value=profile.get("region", ""),
        )
        profile["founded_year"] = st.text_input(
            "개원연도",
            value=profile.get("founded_year", ""),
        )
        profile["intro"] = st.text_area(
            "학원 소개",
            value=profile.get("intro", ""),
        )
        profile["tone"] = st.text_area(
            "기본 문체",
            value=profile.get("tone", ""),
        )
        profile["cta"] = st.text_area(
            "기본 CTA",
            value=profile.get("cta", ""),
        )
        profile["phone"] = st.text_input(
            "전화번호",
            value=profile.get("phone", ""),
        )
        profile["homepage"] = st.text_input(
            "홈페이지",
            value=profile.get("homepage", ""),
        )
        profile["default_model"] = st.text_input(
            "기본 LLM 모델명",
            value=profile.get("default_model", ""),
        )
        profile["default_temperature"] = st.number_input(
            "생성 온도",
            min_value=0.0,
            max_value=1.0,
            value=float(profile.get("default_temperature", 0.7)),
        )
        profile["default_max_tokens"] = st.number_input(
            "최대 출력 토큰",
            min_value=1000,
            max_value=12000,
            value=max(5000, int(profile.get("default_max_tokens", 6000))),
            step=500,
            help="3,000~5,000자 원고 생성을 위해 5,000 이상을 권장합니다.",
        )
        profile["default_image_count"] = st.number_input(
            "기본 이미지 개수",
            min_value=1,
            max_value=5,
            value=int(profile.get("default_image_count", 3)),
        )
        profile["default_length"] = st.selectbox(
            "글 기본 길이",
            ["짧게", "보통", "길게"],
            index=["짧게", "보통", "길게"].index(
                profile.get("default_length", "보통")
            ),
        )
        save_btn = st.form_submit_button("설정 저장")

    if save_btn:
        save_academy_profile(profile)
        st.session_state.profile = profile
        st.success("설정이 저장되었습니다.")
    