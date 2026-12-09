"""Static crosswalk for research registry migration, not live status fusion."""
import json
from collections import defaultdict
from scripts.long_risk_monitor import SIGNAL_IDS,PENDING
from scripts.long_risk_evidence import REGISTRY
from scripts.long_risk_normalized import DEFS,SOURCE_KEYS
# Explicit semantic decisions; correlated families are not evidence equivalence.
REVIEW={
 "FED_M2_SA_BILLIONS":("M2SL","definition_and_transform_review"),
 "FED_SLOOS_CI_LARGE_TIGHTEN":("DRTSCILM","same_concept_exact_definition_and_vintage_review"),
 "FED_SLOOS_CI_SMALL_TIGHTEN":("DRTSCILM","related_distinct_borrower_group"),
 "FED_DEL_TOTAL_SA":("DELINQUENCY","placeholder_candidate_definition_review"),
 "FED_DEL_CRE_SA":("DELINQUENCY","related_sector_not_property_price"),
 "FED_DEL_RES_SA":("DELINQUENCY","related_sector_not_property_price"),
 "FED_DEL_CARD_SA":("DELINQUENCY","related_sector"),
 "FED_DEL_CI_SA":("DELINQUENCY","related_sector"),
 "FED_SLOOS_CI_LARGE_SPREAD":(None,"new_related_credit_cost_family"),
 "FED_SLOOS_CI_SMALL_SPREAD":(None,"new_related_credit_cost_family"),
 "FED_SLOOS_CI_LARGE_DEMAND":(None,"new_related_loan_demand_family"),
 "FED_SLOOS_CI_SMALL_DEMAND":(None,"new_related_loan_demand_family"),
}
def build():
    if set(REVIEW)!=set(DEFS):raise ValueError("crosswalk incomplete")
    legacy=defaultdict(list);direct=defaultdict(list)
    for k in SIGNAL_IDS:legacy[REGISTRY[k]].append(k)
    for k in DEFS:direct[REGISTRY[k]].append(k)
    rows=[]
    for k,(target,reason) in sorted(REVIEW.items()):
        family=REGISTRY[k]
        if target is not None and (target not in SIGNAL_IDS or REGISTRY[target]!=family):raise ValueError("cross-family replacement")
        rows.append({"direct_id":k,"domain":family[0],"family":family[1],"legacy_related_id":target,
                     "legacy_is_placeholder":target in PENDING,"review_required":reason,"replacement_approved":False})
    keys=sorted(set(legacy)|set(direct))
    families=[{"domain":d,"family":f,"legacy_ids":sorted(legacy.get((d,f),[])),"direct_ids":sorted(direct.get((d,f),[])),
               "overlap":(d,f) in legacy and (d,f) in direct,"active_fusion":False} for d,f in keys]
    return {"format":"INVESTLAB_RISK_INTEGRATION_PLAN_V1","legacy_tracked":len(SIGNAL_IDS),"direct_tracked":len(DEFS),
            "legacy_families":len(legacy),"direct_families":len(direct),"overlap_families":len(set(legacy)&set(direct)),
            "new_direct_families":len(set(direct)-set(legacy)),"planned_distinct_families":len(keys),
            "crosswalk":rows,"families":families,"legacy_registry_changed":False,"active_fusion":False,
            "actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0,
            "note":"Registry planning only. Counts refer to proposed families, not observed or independent risks. No status is transferred between sources, periods, or definitions."}
if __name__=="__main__":
    r=build();print(json.dumps({k:v for k,v in r.items() if k not in ("crosswalk","families")},sort_keys=True))
