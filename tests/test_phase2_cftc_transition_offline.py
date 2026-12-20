import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_cftc_transition_offline import reconcile, DATES, SCHEDULE, SCOPE, CATEGORY
from phase2_us_direct_offline import CODES, digest
class TransitionTest(unittest.TestCase):
    def setUp(self):
        self.ctx=tempfile.TemporaryDirectory()
        self.root=Path(self.ctx.name)
        self.archive=self.root/"old.csv"
        self.archive.write_text("synthetic prior proof")
        self.packet=self.root/"packet.json"
        self.pages=["fixture:first","fixture:second"]
        self.raw={"format":"A05-20261220-CFTC-PRIVATE-PARTIAL","rows":[dict(observationDate=d,contractCode=c,scope=SCOPE,category=CATEGORY,openInterest=100,long=30,short=20,source=self.pages[i],scheduledReleaseDate=SCHEDULE[d],publishedAt=None,verifiedAvailableAt=None,retrievedDate="2026-12-20",actualTimelineEligible=False,modelEligible=False,revisionStatus="unknown") for i,d in enumerate(DATES) for c in CODES]}
        self.inventory={"tff":dict(source="CFTC public TFF Futures Only",descriptiveOnly=True,sourceBytesIndependentlyAuthenticated=False,actualReleaseTimeVerified=False,firstAvailableVerified=False,modelEligible=False,rawValuesExported=False,sourceFile=self.archive.name,sha256=digest(self.archive),contracts=[dict(root=root,contractCode=c,scope=SCOPE,category=CATEGORY,last="2026-12-08",postTransitionRows=0,rows=15,recentRows=5) for c,(root,_,_) in CODES.items()])}
        self.approval=dict(format="INVESTLAB_US_FIVE_ONE_TIME_APPROVAL_V1",state="consumed-closed-no-reuse",oneTimeOnly=True,futureCollectionAuthorized=False,asOf="2026-12-20",scope=[dict(id="A05-845-CFTC",scope=SCOPE,category=CATEGORY,contractCodes=list(CODES),observationDates=list(DATES),newRowCount=4,actualNumericRows=4,actualFirstAvailableVerified=False,actualReleaseTimeVerified=False,modelEligible=False,sourcePages=self.pages)])
        self.write()
    def tearDown(self): self.ctx.cleanup()
    def write(self):
        self.packet.write_text(json.dumps(self.raw))
        self.approval["scope"][0]["privateDataHash"]=digest(self.packet)
    def audit(self): return reconcile(self.archive,self.packet,self.inventory,self.approval)
    def test_reuse_counts_only_and_keep_release_unknown(self):
        a=self.audit()
        self.assertEqual(a["totalNewRows"],4)
        self.assertTrue(a["archiveEvidenceReused"])
        self.assertFalse(a["archiveRowsReread"])
        self.assertFalse(a["actualTimelineEligible"])
        self.assertFalse(a["actualPointInTimeResearch"])
        self.assertFalse(a["rawOrDerivedValuesExported"])
        self.assertIsNone(a["cashInstitutionalNetFlow"])
        for r in a["contracts"]:
            self.assertEqual((r["combinedDescriptiveRows"],r["combinedRecentRows"],r["newInRegimePairsComputable"],r["crossRegimePairsUsed"],r["actualPublicationVerifiedRows"]),(17,7,1,0,0))
            self.assertTrue({"long","short","net","ratio","openInterest"}.isdisjoint(r))
    def test_hash_change_rejected(self):
        self.archive.write_text("different"); self.assertRaises(ValueError,self.audit)
        self.archive.write_text("synthetic prior proof"); self.packet.write_text("{}"); self.assertRaises(ValueError,self.audit)
    def test_invalid_scope_duplicate_future_eligibility_and_values(self):
        original=copy.deepcopy(self.raw)
        for change in (dict(contractCode="MICRO"),dict(observationDate="2026-12-18"),dict(scope="combined"),dict(publishedAt="2026-12-16"),dict(verifiedAvailableAt="2026-12-16"),dict(modelEligible=True),dict(actualTimelineEligible=True),dict(revisionStatus="original"),dict(long=101),dict(short=True),dict(source="unapproved")):
            with self.subTest(change=change):
                self.raw=copy.deepcopy(original);self.raw["rows"][0].update(change);self.write();self.assertRaises(ValueError,self.audit)
        self.raw=copy.deepcopy(original);self.raw["rows"][1]=self.raw["rows"][0].copy();self.write();self.assertRaises(ValueError,self.audit)
    def test_consumed_scope_cannot_be_widened(self):
        self.approval["futureCollectionAuthorized"]=True;self.assertRaises(ValueError,self.audit)
        self.approval["futureCollectionAuthorized"]=False;self.approval["scope"][0]["newRowCount"]=5;self.assertRaises(ValueError,self.audit)
if __name__=="__main__":unittest.main()
