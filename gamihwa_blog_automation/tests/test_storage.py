from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.storage import BlogStorage


def test_storage_saves_and_loads_article(tmp_path: Path) -> None:
    db_path = tmp_path / "test_blog.db"
    storage = BlogStorage(db_path=str(db_path))
    article_id = storage.save_article(
        topic="미용사 일반",
        category="국가자격증 정보",
        target_audience="고등학생",
        purpose="정보 제공",
        primary_keyword="미용사",
        secondary_keywords=["국비지원"],
        recommended_title="미용사 준비 방법",
        title_candidates=["미용사 준비 방법", "미용사 기본 과정"],
        article_markdown="# 제목",
        article_plain_text="본문",
        faq=[{"question": "질문", "answer": "답변"}],
        hashtags=["#미용", "#국비지원"],
        image_prompts=[{"position": "상단", "prompt": "이미지 프롬프트"}],
        fact_check={"verified_claims": ["확인된 내용"]},
        seo_result={"score": 80},
        source_material="근거자료",
        status="draft",
        memo="메모",
    )
    assert article_id is not None
    entry = storage.get_article(article_id)
    assert entry is not None
    assert entry["recommended_title"] == "미용사 준비 방법"
    assert entry["category"] == "국가자격증 정보"
    assert storage.list_articles()[0]["primary_keyword"] == "미용사"
