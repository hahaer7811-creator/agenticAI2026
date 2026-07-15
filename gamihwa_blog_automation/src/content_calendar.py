from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any


class ContentCalendar:
    def build_monthly_topics(self, start_date: datetime | None = None) -> list[dict[str, Any]]:
        start_date = start_date or datetime.now()
        topics = [
            ("국가자격증 정보", "미용사 국가자격증", "고등학생", "국가자격증"),
            ("실기시험 팁", "미용사 실기시험 준비", "취업 준비생", "실기시험"),
            ("미용학원 선택 방법", "미용학원 선택 기준", "학부모", "미용학원"),
            ("국비지원 정보", "국민내일배움카드 국비지원", "직장인", "국비지원"),
            ("과정평가형 정보", "과정평가형 국가자격 과정", "성인 수강생", "과정평가형"),
            ("취업 정보", "미용 취업 준비", "취업 준비생", "취업"),
            ("창업 정보", "미용실 창업 준비", "창업 준비자", "창업"),
            ("헤어 실무", "헤어 실무 기초", "초보자", "헤어"),
            ("피부미용", "피부미용 기초", "성인 수강생", "피부"),
            ("네일미용", "네일미용 기본", "학생", "네일"),
            ("메이크업", "메이크업 기초", "고등학생", "메이크업"),
            ("이용사", "이용사 과정 소개", "직장인", "이용"),
            ("학생 작품", "수업 분위기와 작품", "학부모", "수업"),
            ("학부모 궁금증", "미용학원 선택과 교육", "학부모", "학부모"),
            ("직업 전망", "미용직업 전망", "학생", "직업"),
            ("초보자 질문", "미용 초보자가 궁금한 것", "초보자", "초보자"),
            ("비교 콘텐츠", "미용학원 비교 포인트", "학부모", "비교"),
            ("체크리스트", "미용학원 준비 체크리스트", "학생", "체크리스트"),
        ]

        result: list[dict[str, Any]] = []
        for index, (category, title, audience, keyword) in enumerate(topics[:30]):
            current_date = start_date + timedelta(days=index)
            result.append(
                {
                    "date": current_date.strftime("%Y-%m-%d"),
                    "category": category,
                    "target_audience": audience,
                    "keyword": keyword,
                    "title": title,
                    "status": "대기",
                    "published": False,
                    "memo": "",
                }
            )
        return result
