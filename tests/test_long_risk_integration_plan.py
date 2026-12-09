import unittest
from unittest.mock import patch
from scripts.long_risk_integration_plan import build,REVIEW
class IntegrationTests(unittest.TestCase):
    def test_counts(self):
        r=build()
        self.assertEqual((r["legacy_tracked"],r["direct_tracked"],r["overlap_families"],r["new_direct_families"]),(21,12,3,2))
        self.assertEqual(r["planned_distinct_families"],r["legacy_families"]+2)
        self.assertFalse(r["active_fusion"])
    def test_no_replacement(self):
        r=build();self.assertTrue(all(x["replacement_approved"] is False for x in r["crosswalk"]))
    def test_property_not_replaced(self):
        r=build();x=next(x for x in r["crosswalk"] if x["direct_id"]=="FED_DEL_CRE_SA")
        self.assertEqual(x["legacy_related_id"],"DELINQUENCY");self.assertIn("not_property_price",x["review_required"])
    def test_m2_definition_guard(self):
        x=next(x for x in build()["crosswalk"] if x["direct_id"]=="FED_M2_SA_BILLIONS")
        self.assertEqual(x["review_required"],"definition_and_transform_review")
    def test_unreviewed_direct_blocked(self):
        with patch.dict(REVIEW,{"UNREVIEWED":(None,"new")}):
            with self.assertRaises(ValueError):build()
    def test_cross_family_mapping_blocked(self):
        with patch.dict(REVIEW,{"FED_DEL_CRE_SA":("PROPERTY","incorrect")}):
            with self.assertRaisesRegex(ValueError,"cross-family"):build()
