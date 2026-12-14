import io,json,sys,unittest,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_sec_archive_review import review_archive
def make(files):
    b=io.BytesIO()
    with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as z:
        for k,v in files.items():z.writestr(k,json.dumps(v))
    return b.getvalue()
def fact(filed='2024-05-01',**kw):
    return {'start':'2024-01-01','end':'2024-03-31','filed':filed,'accn':'0000789019-24-000001','form':'10-Q','val':987654.321,**kw}
def fixture(cik=789019):
    return {'cik':cik,'facts':{'us-gaap':{'PaymentsToAcquirePropertyPlantAndEquipment':{'units':{'USD':[fact(),fact('2024-06-01'),fact(form='8-K')]}}}}}
class SECArchiveReviewTests(unittest.TestCase):
    def test_prior_date_candidates_and_scope_hold(self):
        r=review_archive(make({'MSFT.json':fixture(),'SPCX.json':{},'manifest.json':{}}),'2024-06-01',local_review_confirmed=True)
        m=r['issuers'][0]['measures']['cashPpe']
        self.assertEqual((m['usdFactRows'],m['priorFiledCandidates'],m['excludedByCutoffOrScope'],m['invalidOrOtherForm']),(3,1,1,1))
        self.assertIn('SPCX.json',r['heldMembers'])
        self.assertNotIn('987654.321',json.dumps(r))
        self.assertFalse(r['modelEligible']);self.assertFalse(r['aiSpecificCapexVerified'])
    def test_wrong_cik_path_and_permission(self):
        b=make({'MSFT.json':fixture()})
        with self.assertRaises(ValueError):review_archive(b,'2024-06-01')
        for files in [{'MSFT.json':fixture(1)},{'../MSFT.json':fixture()},{'NVDA.json':fixture()}]:
            with self.assertRaises(ValueError):review_archive(make(files),'2024-06-01',local_review_confirmed=True)
    def test_unknown_debt_and_no_implicit_zero(self):
        r=review_archive(make({'MSFT.json':fixture()}),'2024-06-01',local_review_confirmed=True)
        d=r['issuers'][0]['measures']['debtCurrent']
        self.assertEqual(d['priorFiledCandidates'],0);self.assertIsNone(d['lastPeriodEnd'])
        self.assertFalse(r['totalDebtVerified']);self.assertFalse(r['filingReconciled'])
