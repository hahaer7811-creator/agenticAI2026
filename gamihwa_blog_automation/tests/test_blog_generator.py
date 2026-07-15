from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.blog_generator import BlogGenerator
from src.storage import BlogStorage


class FailingClient:
    def generate(self, prompt: str) -> dict:
        raise RuntimeError("API 실패")


def test_blog_generator_falls_back_to_template_content(tmp_path: Path) -> None:
    storage = BlogStorage(db_path=str(tmp_path / "fallback.db"))
    generator = BlogGenerator(llm_client=FailingClient(), storage=storage)
    result = generator.generate_article(
        topic="미용사 자격증 준비",
        primary_keyword="미용사 자격증",
        secondary_keywords=["국비지원"],
        audience="고등학생",
        purpose="정보 제공",
        education_fields=["헤어"],
        tone="친절한 전문가",
        evidence_material="근거자료",
        include_region_keyword=True,
        region_keyword="김해 미용학원",
        prohibited_content=[],
        consultation_cta=True,
        length="보통",
        extra_requirements="",
    )
    assert result["article_markdown"].startswith("#")
    assert "미용사 자격증" in result["article_markdown"]
