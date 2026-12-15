"""Synthetic archive regression and committed factual metadata structure."""
import hashlib,io,json,unittest,zipfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_sector_artifact_audit import inspect_archive
def fixture():
    rows=[{"date":"2024-01-02","close":100},{"date":"2024-01-03","close":101}]
    h={"format":"INVESTLAB_PATTERN_RESEARCH_V1","database_writes":0,"source":"synthetic",
       "calendar":"unverified","asOf":"2024-01-03","series":{t:{"ticker":t,"priceBasis":"index_close",
       "count":2,"first":rows[0]["date"],"last":rows[-1]["date"],"rows":rows} for t in ("NDX","SPX")}}
    b=io.BytesIO()
    with zipfile.ZipFile(b,"w") as z:
        z.writestr("research/history.json",json.dumps(h));z.writestr("research/evaluation.json","{}")
    return b.getvalue()
class ArtifactAuditTests(unittest.TestCase):
    def test_synthetic_archive_and_gates(self):
        raw=fixture();digest=hashlib.sha256(raw).hexdigest()
        out=inspect_archive(raw,digest,local_review_confirmed=True)
        self.assertEqual(out["commonDates"],2)
        self.assertEqual(out["indices"][0]["positiveClose"],2)
        self.assertFalse(out["modelEligible"]);self.assertIsNone(out["actualStudyResults"])
        with self.assertRaises(ValueError):inspect_archive(raw,digest)
        with self.assertRaises(ValueError):inspect_archive(raw,"0"*64,local_review_confirmed=True)
    def test_recorded_audit_structure_not_empirical(self):
        p=Path(__file__).resolve().parents[1]/"docs/phase2/existing-research-artifact-audit-20261215.json"
        j=json.loads(p.read_text())
        self.assertTrue(j["artifact"]["metadataDigestMatched"])
        self.assertFalse(j["artifact"]["rawCommitted"])
        self.assertEqual(j["history"]["commonDates"],5032)
        self.assertFalse(j["history"]["homebuilderSeriesPresent"])
        self.assertTrue(all(v is False or v is None for v in j["gates"].values()))
