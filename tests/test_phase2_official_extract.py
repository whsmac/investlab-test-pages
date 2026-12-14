import copy, hashlib, json, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_official_extract import intake, FORMAT, CLASS, FALSE_KEYS, BLS, REAL, NOM

def fixture():
    return {'format':FORMAT,'classification':CLASS,'reviewDate':'2026-12-15',**{k:False for k in FALSE_KEYS},
            'bls':{'indicatorId':'I18','seriesId':'LNS14000000','unit':'percent seasonally adjusted','sources':BLS,'rows':[{'period':'2025-10','valuePct':None,'flag':'official-missing-appropriations-lapse'},{'period':'2025-11','valuePct':'3.123','flag':None}]},
            'treasuryReal':{'indicatorId':'I09','unit':'percent','sources':REAL,'rows':[{'date':'2024-01-02','real10yPct':'-0.5'}]},
            'treasuryNominal':{'indicatorIds':['I07','I08'],'unit':'percent','source':NOM,'rows':[{'date':'2026-12-08','nominal2yPct':'2.123','nominal10yPct':'4.123','segment':'overlap-candidate'}]}}
def run(p):
    raw=json.dumps(p).encode();return intake(raw,hashlib.sha256(raw).hexdigest())

class OfficialExtractTests(unittest.TestCase):
    def test_classification_and_missing_retained(self):
        r=run(fixture());self.assertEqual(len(r['records']),5);self.assertEqual(r['series'][3]['missing'],1);self.assertIsNone(r['records'][0]['value'])
        self.assertFalse(r['rawOriginal']);self.assertFalse(r['modelEligible']);self.assertTrue(all(x['availableAt'] is None and not x['rightsVerified'] for x in r['records']))
        r.pop('records');self.assertNotIn('3.123',json.dumps(r))
    def test_reject_digest_mismatch_and_promotions(self):
        with self.assertRaises(ValueError):intake(json.dumps(fixture()).encode(),'0'*64)
        for k in FALSE_KEYS:
            p=fixture();p[k]=True
            with self.assertRaises(ValueError):run(p)
    def test_reject_gap_duplicate_and_segment(self):
        for edit in [lambda p:p['bls']['rows'][1].update(period='2025-12'),lambda p:p['treasuryReal']['rows'].append(copy.deepcopy(p['treasuryReal']['rows'][0])),lambda p:p['treasuryNominal']['rows'][0].update(segment='after-prior-cutoff'),lambda p:p['bls'].update(seriesId='OTHER')]:
            p=fixture();edit(p)
            with self.assertRaises(ValueError):run(p)

if __name__=='__main__':unittest.main()
