from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.seo_analyzer import SEOAnalyzer


def test_keyword_count_is_calculated() -> None:
    analyzer = SEOAnalyzer(primary_keyword="미용사 국가자격증")
    text = "미용사 국가자격증을 준비하는 학생에게 미용사 국가자격증은 중요한 과정입니다."
    result = analyzer.analyze(text, keywords=["미용사 국가자격증"])
    assert result["keyword_count"] == 2
    assert result["warning"] == []


def test_forbidden_expression_is_detected() -> None:
    analyzer = SEOAnalyzer(primary_keyword="미용사")
    result = analyzer.analyze("무조건 합격하는 과정입니다.", keywords=["미용사"])
    assert result["forbidden_expressions_found"] == ["무조건 합격"]
