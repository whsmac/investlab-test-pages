"""Synthetic scope tests; no exchange data or network access."""
import importlib.util
import sys
import types
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch, Mock

class CalendarScopeTest(unittest.TestCase):
    def test_research_floor_and_candidate_dates(self):
        fake = types.ModuleType("exchange_calendars")
        fake.__version__ = "4.11.1"
        fake.get_calendar = Mock(return_value=types.SimpleNamespace(sessions=[datetime(1999,12,31),datetime(2000,1,3),datetime(2000,1,4)]))
        p = Path(__file__).resolve().parents[1] / "scripts" / "generate_index_calendar_candidate.py"
        spec = importlib.util.spec_from_file_location("calendar_candidate_scope",p)
        module = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {"exchange_calendars":fake}):
            spec.loader.exec_module(module)
            with self.assertRaisesRegex(ValueError,"calendar scope"):
                module.generate("1999-12-31","2000-01-03")
            fake.get_calendar.assert_not_called()
            result = module.generate("2000-01-01","2000-01-03")
            self.assertEqual(result["sessions"],["2000-01-03"])
            self.assertFalse(result["calendarVerified"])
            fake.get_calendar.assert_called_once()

if __name__ == "__main__":
    unittest.main()
