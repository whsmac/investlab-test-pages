import unittest
from pathlib import Path
from scripts.phase2_residual_work_routing_audit import audit

class ResidualRoutingAudit(unittest.TestCase):
    def test_frozen_registry_and_blob_references(self):
        counts = audit(Path(__file__).resolve().parents[1])
        self.assertEqual(sum(counts.values()), 51)
        self.assertEqual(counts["approval-blocked"], 11)
        self.assertEqual(counts["device-followup"], 3)

if __name__ == "__main__":
    unittest.main()
