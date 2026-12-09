import json,tempfile,unittest
from pathlib import Path
from scripts.long_risk_manual_git_backup import git,create,verify,restore,refs,sha
class ManualGitBackup(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.src=self.root/"source";self.src.mkdir()
        git("-C",self.src,"init","-b","main")
        git("-C",self.src,"config","user.name","fixture")
        git("-C",self.src,"config","user.email","fixture@example.invalid")
        for value in ("first","revised"):
            (self.src/"series.json").write_text(value)
            git("-C",self.src,"add","series.json");git("-C",self.src,"commit","-m",value)
        git("-C",self.src,"branch","previous","HEAD~1")
        git("-C",self.src,"tag","release-1","HEAD~1")
    def backup(self):
        x=create(self.root/"backups",self.src)
        return Path(x["backup_directory"]),x["manifest_sha256"]
    def test_actual_git_history_and_refs_restored(self):
        p,h=self.backup();target=self.root/"restored.git"
        self.assertTrue(verify(p,h)["trusted_checkpoint_verified"])
        restore(p,target,h)
        self.assertEqual(refs(target),refs(self.src))
        self.assertEqual(git("-C",target,"show","main:series.json"),"revised")
        self.assertEqual(git("-C",target,"show","previous:series.json"),"first")
        self.assertEqual(git("-C",target,"remote"),"")
    def test_tampered_bundle_rejected(self):
        p,h=self.backup()
        with (p/"research-data.bundle").open("ab") as f:f.write(b"corruption")
        with self.assertRaises(ValueError):verify(p,h)
    def test_tampered_checkpoint_rejected(self):
        p,h=self.backup();m=p/"manifest.json"
        m.write_text(m.read_text()+" ")
        with self.assertRaises(ValueError):verify(p,h)
    def test_existing_restore_target_not_overwritten(self):
        p,h=self.backup();target=self.root/"existing";target.mkdir()
        (target/"keep").write_text("keep")
        with self.assertRaises(ValueError):restore(p,target,h)
        self.assertEqual((target/"keep").read_text(),"keep")
    def test_new_backup_does_not_overwrite_previous(self):
        a,ha=self.backup();b,hb=self.backup()
        self.assertNotEqual(a,b);self.assertEqual(sha(a/"manifest.json"),ha)
        self.assertEqual(sha(b/"manifest.json"),hb)
