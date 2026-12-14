import hashlib,json,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_credit_archive_inventory import inventory,SOURCES

class CreditArchiveInventoryTests(unittest.TestCase):
    def fixture(self,root):
        folder=root/'snapshots';folder.mkdir()
        entries=[];prior='0'*64
        for i,(source,ids) in enumerate(SOURCES.items(),1):
            rate=source.startswith('UST')
            date={'UST_ARCHIVE':'2024-01-02','UST_2025':'2025-01-02','UST_2026':'2026-01-02'}.get(source,'2024-01-01')
            rows=[[date,2.3456789]]
            o={'source':source,'url':'https://example.invalid/'+source,'retrieved_at':'2026-12-09T00:00:00Z','response_sha256':'a'*64,'first_available_at':None,'backtest_eligible':False,'actual_alerts_enabled':False,'database_writes':0,'series':{k:rows if rate else {'rows':rows} for k in ids}}
            b=json.dumps(o).encode();h=hashlib.sha256(b).hexdigest();(folder/(h+'.json')).write_bytes(b)
            coverage={k:{'count':1,'first':date,'last':date} for k in ids}
            if rate:coverage['UST_10Y_MINUS_2Y']={'count':1,'first':date,'last':date}
            digest=str(i)*64
            entries.append({'source':source,'seq':i,'previous':prior,'hash':digest,'snapshot_sha256':h,'raw_retained':False,'coverage':coverage,**{k:o[k] for k in ('url','retrieved_at','response_sha256')}});prior=digest
        m={'format':'INVESTLAB_CREDIT_PRIMARY_V1','scope_start':'1990-01-01','entries':entries,'head':prior,'finalized':False,'independent_backup_verified':False,'actual_alerts_enabled':False}
        (root/'manifest.json').write_text(json.dumps(m));return m
    def test_local_metadata_only_and_mapping(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);self.fixture(root);r=inventory(root,local_review_confirmed=True)
            self.assertEqual(r['pairedYieldDates'],3);self.assertEqual(len(r['auxiliaryCreditSeries']),11)
            self.assertEqual(r['candidateCoreMappings'],{'UST_2Y':'I07','UST_10Y':'I08'})
            self.assertNotIn('2.3456789',json.dumps(r));self.assertFalse(r['modelEligible'])
            self.assertTrue(r['snapshotByteDigestsVerified']);self.assertFalse(r['canonicalEntryHashesVerified'])
    def test_tamper_and_permission_fail_closed(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);m=self.fixture(root)
            with self.assertRaises(ValueError):inventory(root)
            (root/'snapshots'/(m['entries'][0]['snapshot_sha256']+'.json')).write_bytes(b'{}')
            with self.assertRaises(ValueError):inventory(root,local_review_confirmed=True)
    def test_manifest_coverage_conflict(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);m=self.fixture(root);m['entries'][0]['coverage']['FED_DEL_CARD_SA']['count']=2
            (root/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):inventory(root,local_review_confirmed=True)
