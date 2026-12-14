import copy
import json
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_event_compare import export_comparison, main
from test_phase2_sector_event_compare import SectorEventCompareTests

class SectorComparisonTransferTests(unittest.TestCase):
    def setUp(self):
        self.case = SectorEventCompareTests()
        self.case.setUp()
        self.addCleanup(self.case.doCleanups)
        self.case.run_compare()
        self.src=self.case.src
        self.events=[self.case.root/"0.json",self.case.root/"1.json"]
        self.dest=self.case.root/"comparison.json"
        self.options=dict(classification="synthetic",local_review_confirmed=True)

    def test_private_export_roundtrip(self):
        r=export_comparison(self.src,self.events,self.dest,**self.options)
        self.assertEqual(json.loads(self.dest.read_bytes()),r)
        self.assertEqual(r["overall"]["includedUniqueAnchors"],2)
        self.assertFalse(r["sharedPublicationAllowed"])
        self.assertFalse(r["modelEligible"])
        for k in ("links","definitions","driver","sector","benchmark","sessions"):
            self.assertNotIn(k,r)
        second=self.dest.with_name("second.json")
        export_comparison(self.src,self.events,second,**self.options)
        self.assertEqual(self.dest.read_bytes(),second.read_bytes())
        if sys.platform!="win32":
            self.assertEqual(self.dest.stat().st_mode & 0o777,0o600)

    def test_no_overwrite_or_input_damage(self):
        self.dest.write_bytes(b"keep")
        for p in [self.dest,self.src,*self.events]:
            before=p.read_bytes()
            with self.assertRaises(FileExistsError):
                export_comparison(self.src,self.events,p,**self.options)
            self.assertEqual(p.read_bytes(),before)

    def test_rejected_inputs_create_no_output(self):
        with self.assertRaises(ValueError):
            export_comparison(self.src,self.events,self.dest,classification="synthetic")
        self.assertFalse(self.dest.exists())
        bad=self.dest.with_suffix(".txt")
        with self.assertRaises(ValueError):
            export_comparison(self.src,self.events,bad,**self.options)
        self.assertFalse(bad.exists())

    def test_cli_explicit_output(self):
        self.assertEqual(main([str(self.src),*map(str,self.events),"--classification","synthetic",
                               "--confirm-local-review","--output",str(self.dest)]),0)
        self.assertEqual(json.loads(self.dest.read_bytes())["overall"]["eventLinks"],4)
