import csv, io, json, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_treasury_extension import NOMINAL, NOMINAL_NEW, REAL, review_treasury_candidates, policy_samples_as_of

def make(header,date,vals):
    row=['']*len(header);row[0]=date
    for k,v in vals.items():row[header.index(k)]=v
    buf=io.StringIO(newline='');csv.writer(buf).writerows([header,row]);return buf.getvalue().encode()

class TreasuryExtensionTests(unittest.TestCase):
    def test_new_and_old_headers_overlap_and_no_value_export(self):
        a=make(NOMINAL,'01/02/2024',{'2 yr':'3.123','10 yr':'4.123'})
        b=make(NOMINAL_NEW,'01/02/2024',{'2 yr':'3.123','10 yr':'4.123'})
        c=make(NOMINAL_NEW,'01/02/2025',{'2 yr':'N/A','10 yr':'4'})
        r=review_treasury_candidates([a,b,c],'nominal','2024-01-01','2025-12-31',local_review_confirmed=True)
        self.assertEqual(r['uniqueRows'],2);self.assertEqual(r['identicalOverlapRows'],1)
        self.assertEqual(r['years']['2025']['missingBySeries'],[1,0]);self.assertNotIn('3.123',json.dumps(r))
        self.assertFalse(r['modelEligible']);self.assertFalse(r['firstAvailableVerified'])
    def test_fail_conflicts_scope_and_curve_mismatch(self):
        a=make(NOMINAL,'01/02/2024',{'2 yr':'3','10 yr':'4'})
        b=make(NOMINAL_NEW,'01/02/2024',{'2 yr':'2','10 yr':'4'})
        real=make(REAL,'01/02/2024',{'10 yr':'-0.5'})
        def run(files,kind='nominal',end='2024-12-31'):
            return review_treasury_candidates(files,kind,'2024-01-01',end,local_review_confirmed=True)
        for files,kind,end in [([a,b],'nominal','2024-12-31'),([real],'nominal','2024-12-31'),([a],'nominal','2024-01-01')]:
            with self.assertRaises(ValueError):run(files,kind,end)
        self.assertEqual(run([real],'real')['uniqueRows'],1)
        with self.assertRaises(ValueError):review_treasury_candidates([a],'nominal','2024-01-01','2024-12-31')
    def test_official_sample_metadata_as_of_not_effective(self):
        # Public facts are separately documented; only invented records exercise engine behavior.
        packet={'format':'INVESTLAB_FOMC_SOURCE_SAMPLES_V1','historyComplete':False,'firstAvailableIndependentlyVerified':False,'calendarVerified':False,'modelEligible':False,'records':[{'publishedAt':'2024-01-03T14:00:00-05:00','effectiveDate':'2024-01-04','action':'cut','lowerPct':2,'upperPct':2.25,'changeBp':-25,'statementUrl':'https://www.federalreserve.gov/example','effectiveDateSource':'https://www.federalreserve.gov/example2'}]}
        self.assertEqual(policy_samples_as_of(packet,'2024-01-03T13:59:59-05:00')['records'],[])
        r=policy_samples_as_of(packet,'2024-01-03T14:00:00-05:00')
        self.assertFalse(r['records'][0]['effectiveByCutoff']);self.assertFalse(r['historyComplete'])
        self.assertTrue(policy_samples_as_of(packet,'2024-01-04T10:00:00-05:00')['records'][0]['effectiveByCutoff'])
    def test_real_reference_catalog_structure_only(self):
        p=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/fomc-source-samples-20261215.json').read_text())
        self.assertEqual(len(p['records']),7)
        self.assertFalse(p['historyComplete']);self.assertFalse(p['modelEligible'])
        self.assertEqual(p['records'][-1]['action'],'hold')
