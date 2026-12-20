import csv
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from phase2_us_direct_offline import review_h6, review_tff, reference_date, FIELDS, CODES
class DirectOfflineTest(unittest.TestCase):
    def setUp(self):
        self.ctx=tempfile.TemporaryDirectory()
        self.root=Path(self.ctx.name)
        self.kw={'through':'2026-12-20','recent_from':'2026-01-01'}
    def tearDown(self): self.ctx.cleanup()
    def h6(self):
        p=self.root/'FRB_H6.csv'
        with p.open('w',newline='') as f:
            w=csv.writer(f); w.writerows([['Series Description','M2; Seasonally adjusted'],['Unit:','Currency'],['Multiplier:','1e+09'],['Currency:','USD'],['Unique Identifier:','H6/H6_M2/M2.M'],['Time Period','M2.M'],['1999-12','9'],['2025-12','10'],['2026-01','11'],['2026-02','12']])
        return p
    def tff(self, alter=None):
        p=self.root/'TFF_-_Futures_Only_20261214.csv'
        with p.open('w',newline='') as f:
            w=csv.DictWriter(f,sorted(FIELDS));w.writeheader()
            rows=[]
            for code,(root,names,unit) in CODES.items():
                for date in ['2026 Dec 01 12:00:00 AM','2026 Dec 08 12:00:00 AM','2026 Dec 14 12:00:00 AM']:
                    rows.append(dict(Market_and_Exchange_Names=sorted(names)[0]+' - CHICAGO MERCANTILE EXCHANGE',Report_Date_as_YYYY_MM_DD=date,
                        CFTC_Contract_Market_Code=code,Open_Interest_All='100',Asset_Mgr_Positions_Long_All='30',Asset_Mgr_Positions_Short_All='20',Asset_Mgr_Positions_Spread_All='5',Contract_Units='('+unit+')',FutOnly_or_Combined='FutOnly'))
            rows.append({**rows[0],'CFTC_Contract_Market_Code':'13874U'})
            if alter:alter(rows)
            w.writerows(rows)
        return p
    def test_h6_exact_series_descriptive_counts_only(self):
        a=review_h6(self.h6(),**self.kw)
        self.assertEqual((a['rows'],a['recentMoMComputable'],a['recentYoYComputable'],a['excludedBefore2000']),(3,2,0,1))
        self.assertFalse(a['firstAvailableVerified']);self.assertFalse(a['rawValuesExported']);self.assertNotIn('packet',a)
    def test_tff_exact_codes_and_regime_separation(self):
        a=review_tff(self.tff(),**self.kw)
        self.assertEqual([r['contractCode'] for r in a['contracts']],['13874A','209742'])
        for r in a['contracts']:
            self.assertEqual(r['rows'],3);self.assertEqual(r['postTransitionRows'],1);self.assertEqual(r['recentRegularWeeklyPairsComputable'],1)
            self.assertEqual(r['recentNetComputable'],3);self.assertNotIn('net',r)
        self.assertEqual(a['excludedOtherContractRows'],1);self.assertIsNone(a['cashInstitutionalNetFlow']);self.assertFalse(a['modelEligible'])
    def test_tff_duplicate_scope_name_unit_and_values_rejected(self):
        mutations=[lambda x:x.append(x[0].copy()),lambda x:x[0].update(FutOnly_or_Combined='Combined'),lambda x:x[0].update(Market_and_Exchange_Names='wrong'),lambda x:x[0].update(Contract_Units='wrong'),lambda x:x[0].update(Asset_Mgr_Positions_Long_All='101'),lambda x:x[0].update(Asset_Mgr_Positions_Short_All='-1'),lambda x:x[0].update(Report_Date_as_YYYY_MM_DD='2026 Dec 01 12:30:00 AM')]
        for alter in mutations:
            with self.subTest(alter=alter),self.assertRaises(ValueError):review_tff(self.tff(alter),**self.kw)
    def test_missing_does_not_become_zero_and_date_is_reference_only(self):
        a=review_tff(self.tff(lambda x:x[0].update(Asset_Mgr_Positions_Long_All='.')),**self.kw)
        self.assertEqual(a['contracts'][0]['recentNetComputable'],2)
        self.assertEqual(a['contracts'][0]['recentRegularWeeklyPairsComputable'],0)
        self.assertFalse(a['actualReleaseTimeVerified']);self.assertEqual(reference_date('2026 Dec 14 12:00:00 AM').isoformat(),'2026-12-14')
if __name__=='__main__':unittest.main()
