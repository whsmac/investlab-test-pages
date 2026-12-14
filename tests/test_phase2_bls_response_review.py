import json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_bls_response_review import review
def row(y,p,v,f=None):
    return {'year':y,'period':p,'value':v,'footnotes':f or []}
def response(rows,sid='CUUR0000SA0',status='REQUEST_SUCCEEDED',message=None):
    return json.dumps({'status':status,'message':message or [],'Results':{'series':[{'seriesID':sid,'data':rows}]}}).encode()
def run(raw,ids=None):
    return review(raw,ids or ['CUUR0000SA0'],'2024-01','2024-04','2024-06-01',local_review_confirmed=True)
class BLSResponseReviewTests(unittest.TestCase):
    def test_missing_absent_annual_and_footnotes_separate(self):
        r=run(response([row('2024','M04','123.456',[{'code':'P','text':'fixture'}]),row('2024','M02','-'),row('2024','M01','100'),row('2024','M13','111')]))
        x=r['series'][0]
        self.assertEqual((x['numericMonths'],x['explicitMissingMonths'],x['absentMonths'],x['excludedAnnualAverages'],x['footnotedMonths']),(2,1,1,1,1))
        self.assertNotIn('123.456',json.dumps(r));self.assertFalse(r['modelEligible']);self.assertFalse(r['firstAvailableVerified'])
    def test_exact_identity_and_invalid_values(self):
        for raw in [response([row('2024','M01','5')],sid='LNS14000000'),response([row('2024','M01','0')]),response([row('2024','M01','NaN')]),response([row('2024','M05','5')]),response([row('2024','Q01','5')]),response([row('2024','M01','1'),row('2024','M01','2')]),response([row('2024','M01','5')],message=['warning']),response([row('2024','M01','5')],status='REQUEST_FAILED')]:
            with self.assertRaises(ValueError):run(raw)
        r=run(response([row('2024','M01','5')],sid='LNS14000000'),['LNS14000000'])
        self.assertEqual(r['series'][0]['candidateCoreId'],'I18')
        with self.assertRaises(ValueError):run(response([row('2024','M01','101')],sid='LNS14000000'),['LNS14000000'])
    def test_scope_and_consent(self):
        raw=response([row('2024','M01','100')])
        with self.assertRaises(ValueError):review(raw,['CUUR0000SA0'],'2024-01','2024-04','2024-06-01')
        with self.assertRaises(ValueError):review(raw,['CUUR0000SA0'],'2024-01','2024-06','2024-06-01',local_review_confirmed=True)
        with self.assertRaises(ValueError):run(b'{"status":"REQUEST_SUCCEEDED","status":"REQUEST_SUCCEEDED"}')
