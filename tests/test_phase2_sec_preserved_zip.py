import unittest
from scripts.audit_phase2_sec_preserved_zip import review_fact_dates
class TestSECTiming(unittest.TestCase):
    def test_period_repeats_and_future_end_not_deleted(self):
        base={'start':'2024-01-01','end':'2024-03-31','filed':'2024-05-01','accn':'0000000001-24-000001'}
        rows=[base,{**base,'filed':'2024-06-01','accn':'0000000001-24-000002'},{**base,'end':'2025-01-01'}]
        r=review_fact_dates({'us-gaap':{'Revenue':{'units':{'USD':rows}}}},'2024-12-01')
        self.assertEqual((r['rows'],r['distinctAccessionStrings'],r['distinctTagUnitPeriodKeys'],r['repeatedTagUnitPeriodKeys'],r['endAfterFiled']),(3,2,2,1,1))
    def test_bad_date_and_accession(self):
        r=review_fact_dates({'us-gaap':{'Revenue':{'units':{'USD':[{'start':'2024-02-30','end':'2024-04-01','filed':'2025-01-01','accn':'bad'}]}}}},'2024-12-01')
        self.assertEqual((r['invalidStart'],r['invalidAccn'],r['futureFiled']),(1,1,1))
if __name__=='__main__': unittest.main()
