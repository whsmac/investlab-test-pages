# D10 residual 342 retry — synthetic fixture date only

Run 49513113878 job 152432720692 failed at tests/pattern-research.browser.test.mjs:16:3966 waiting for event import. Existing synthetic price fixture extends to 2027-03-12; anchor built from its final dates therefore violates existing future-data guard on 2026-12-15. Change event anchor sample to an actual subset of the synthetic input ending 2025-06-30; preserve original full price fixture and runtime future-data guard. Exact retry pending, no development promotion until success. Includes conditional 344–345.
