# Residual 622 — wave browser regression recovery

- Integrated 620 failure: run 49616958554 / job 152801438532. Previous test expected old unsigned text; displayed 25 → 65, +40, worsening, +4/day and unavailable prior speed/rate delta.
- Exact independent candidate `168122ddb2d91b40ca2e928f8e92fa76d192546e`: run 49617464384 / job 152803261150 success; 75 unit checks, 587-row audit, wave browser at 1280 and 390, regime direction browser 1/1.
- Only test file changed. No production risk formula change. No new requirement completion, model approval, or operational acceptance.
- Candidate test blob 1665bf02421b13b2a4350e99bdcfdefb03b58a02; unchanged baseline test verified against 621 before integrating. Combined branch regression still required.
