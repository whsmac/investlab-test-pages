# 714 — event-day close recovery classification

- 23-48 approved source-23-37-48-response.md (45578872e14a00125efd1e0ada9ccf7cada2cc35) section 5: supplied market flow after 1/3/5/10/20/60 observations and outcome classification.
- Preserve V1 path type, direction, existing ±3% provisional research threshold and exact window validity gate. Additional descriptive classification: no threshold decline; threshold decline with no event-close recovery; first exact >= event close and endpoint at/above; first exact recovery and endpoint below. Endpoint does not imply continuous holding. Event close is not pre-event peak or global market recovery. Observations are not validated sessions.
- Existing live detail and local notebook replay use same output and label; old stored rows are unchanged, no new storage schema. Missing/ineligible windows unclassified. No source collection or automatic recurring tracking/model.
- 713 evidence ledger recorded; local completion count unchanged, 23-48 remains B until remaining actual-data and scope re-evaluation. Exact candidate CI required before integration.
