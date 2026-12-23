import csv
import unittest
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / "docs" / "phase2"


def check_feedback(rows, requirements):
    seen = set()
    for row in rows:
        number = row["Muse번호"].strip().casefold()
        if not number or number in seen:
            raise ValueError("Muse 번호 누락 또는 중복")
        seen.add(number)
        if row["등급"] not in {"A", "B", "C", "D"} or row["단계"] not in {"1", "2", "공통"}:
            raise ValueError("등급 또는 단계 확인")
        links = row["관련요구사항ID"].split()
        if not set(links).issubset(requirements):
            raise ValueError("기존 요구사항 ID 확인")
        if row["중복판정"] in {"중복", "부분중복", "재발"} and not (links or row["관련수정요청번호"].strip()):
            raise ValueError("연결 번호 누락")
        applied = row["반영차수"].split()
        if not all(x.isdecimal() and int(x) > 0 for x in [row["접수차수"], *applied]):
            raise ValueError("차수 형식 확인")
        if row["상태"] == "반영" and not applied:
            raise ValueError("반영차수 누락")
        if row["상태"] in {"반영", "보류"} and not row["근거또는보류사유"].strip():
            raise ValueError("근거 또는 보류 사유 누락")


class FeedbackTests(unittest.TestCase):
    def test_register(self):
        with (BASE / "requirements-traceability.csv").open(encoding="utf-8") as f:
            requirements = {r[0] for r in list(csv.reader(f))[1:]}
        with (BASE / "test-feedback.csv").open(encoding="utf-8") as f:
            rows = csv.DictReader(f)
            self.assertEqual(len(rows.fieldnames), 13)
            check_feedback(rows, requirements)

    def test_tracking(self):
        item = dict(Muse번호="FB-0001", 단계="공통", 등급="A", 중복판정="재발",
                    관련요구사항ID="01", 관련수정요청번호="", 접수차수="1",
                    상태="반영", 반영차수="2 3", 근거또는보류사유="fixture")
        check_feedback([item], {"01"})
        for rows in ([item, item], [dict(item, 반영차수="")], [dict(item, 관련요구사항ID="")],
                     [dict(item, 관련요구사항ID="missing")], [dict(item, 근거또는보류사유="")]):
            with self.assertRaises(ValueError):
                check_feedback(rows, {"01"})
