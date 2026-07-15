from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.prompt_builder import PromptBuilder


def test_prompt_includes_academy_profile_and_evidence() -> None:
    builder = PromptBuilder()
    prompt = builder.build_prompt(
        topic="미용사 국가자격증 준비",
        primary_keyword="미용사 국가자격증",
        secondary_keywords=["국비지원", "김해 미용학원"],
        audience="고등학생",
        purpose="정보 제공",
        education_fields=["헤어", "국비지원"],
        tone="친절한 전문가",
        evidence_material="과정평가형 국가자격 과정 안내문",
        include_region_keyword=True,
        region_keyword="김해 미용학원",
        prohibited_content=["무조건 합격"],
        consultation_cta=True,
    )
    assert "감미화미용학원" in prompt
    assert "과정평가형 국가자격 과정 안내문" in prompt
    assert "무조건 합격" in prompt


def test_prompt_contains_forbidden_phrase_warning() -> None:
    builder = PromptBuilder()
    prompt = builder.build_prompt(
        topic="미용사 취업",
        primary_keyword="미용사 취업",
        secondary_keywords=["취업"],
        audience="취업 준비생",
        purpose="취업 안내",
        education_fields=["취업"],
        tone="전문 보고서형",
        evidence_material="",
        include_region_keyword=False,
        region_keyword="",
        prohibited_content=["무조건 합격"],
        consultation_cta=False,
    )
    assert "무조건 합격" in prompt
