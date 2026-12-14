# D10 residual implementation 9 — security FX paths and declared valuation bridge (2026-12-14 KST)

Entry c86f6ed63010980f3abef569cce9fd4f9575c36e verified. Previous final UI 49302084096 / Pilot 49302084094 and trace UI 49301977655 / Pilot 49301977631 all completed/success.

## Implementation and limits
- d457b3a / 3973d7e: strict local JSON contract, up to 20 hypothetical instruments, separate KRW/USD cash and fixed quantities, explicit direct instrument return or ideal reset on each supplied observation (allowed assumed multiples -3/-2/-1/2/3). Ideal factor max(0,1+L*r); no recovery from zero; >7 calendar-day gap rejected if ideal mode used; absence of long gaps is NOT official session validation. Independent paths with identical date grids, 1–1100 observations, declared base date and horizon (3/6/12/24/36 months). End date mismatch is explicit and not considered target-horizon performance. No extrapolation, trades, dividends, fees, tax, splits, interest, tracking error or actual daily-reset certification. USD quoted values and cash use supplied KRW per USD; KRW instruments unaffected by FX. Price effect uses initial FX; FX effect uses ending local price (cross term included in FX), sum equals value change for fixed quantities and no external flows. Observed-point MDD only, no intraday or missing-session claim.
- Declared historical valuations up to 4000 rows, signed interval net external flows after first baseline (null flow required at initial row). Investment-related value change = valuation difference minus net external flow; includes any valuation effects/fees/dividends already in supplied valuation, not necessarily pure trading profit. No TWR/MWR or actual ledger reconciliation because timing and provenance unverified. Historical final date/value compared to hypothetical initial date/value (0.01 KRW tolerance) only; mismatch not connected. No account ID, credentials, transactions or personal data written to repository.
- 0ce174b/0859e6f/bd59eea module 10 screen: explicit consent and local JSON, summary of three paths, final instrument detail, up to 60 most recent points and history rows, full supplied-point results used for MDD/summary; currency, coverage and incomplete endpoint shown. Data/consent/reset/ticker/date/horizon changes invalidate, no persistent storage, upload, automatic account access or transfer to shared research. A JSON input is a developer-stage interface, not final mobile interaction.
- 49068dc/4eb22bf/def4530/4c84f9f synthetic unit and 1280/390/320 browser tests, including rising/falling FX, ideal compounding, signed flows, mismatched/missing data and consent/reset. UI 49302950156, 49302959501, 49303019343 unit and audit steps success at check; later browser and additional FX-test CI still executing at check. Pilot 49302959317 cross-module success; browser pending at check.
- 0bf09c9 trace: 22-39 newly partial; 22-13/22/23 augmented; 587 unique requirements, 486 partial / 100 unconfirmed / 1 superseded; 586 unfinished, 0 accepted. 22-12/21 actual holdings not advanced. No claim of actual portfolio history.

## Local JSON input contract (synthetic illustration only)
The following is an invented minimal example, not actual historical prices, currency rates, holdings or forecast. Set the selected module 10 ticker/date/horizon to match the packet. Each scenario must use the same supplied dates and exactly the declared instrument IDs for returns. Empty history is allowed. Returns are percentage changes since preceding input point; for ideal reset, each point is assumed one reset session, not verified.

```json
{
  "format": "INVESTLAB_SECURITY_PATH_LOCAL_V1",
  "ticker": "NDX",
  "baseDate": "2024-01-31",
  "months": 3,
  "fxKrwPerUsd": 1000,
  "cashKrw": 100000,
  "cashUsd": 0,
  "instruments": [
    {"id":"DEMO-A","currency":"USD","quantity":1,"price":100,"mode":"direct","leverage":null}
  ],
  "scenarios": {
    "optimistic":[{"date":"2024-02-01","fxKrwPerUsd":1050,"returnsPct":{"DEMO-A":10}}],
    "base":[{"date":"2024-02-01","fxKrwPerUsd":1000,"returnsPct":{"DEMO-A":0}}],
    "pessimistic":[{"date":"2024-02-01","fxKrwPerUsd":950,"returnsPct":{"DEMO-A":-10}}]
  },
  "history": []
}
```

For history each row has exactly date, valueKrw, externalNetFlowKrw. First flow null, later signed net external amount (deposit positive, withdrawal negative); do not count internal trading or internal transfers.

## Remaining
Actual read-only holdings and verified account scopes; actual price/FX history, instrument-specific corporate actions, daily session/reset and leverage, validated past valuations and flows, strategy-specific path and actual historical return measures; current research scenario/forecast linkage, remaining requirements and data/server gates. No main merge, TEST deployment, Supabase writes, email, paid data or real account access. OP57 retained.

Next: verify latest CI; implement remaining strategy alternatives (fixed cash, fixed allocation periodic rebalance and guarded risk-linked candidate) with isolated assumptions, then review residual queue, D10-3~5 and OP.
