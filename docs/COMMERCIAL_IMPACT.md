# Commercial Impact & Wallet-Share Methodology (`src/engine/commercialImpact.ts`)

## 1. Accounting Integrity Rules
1. **No Double Counting:** One-time hardware/software incremental revenue (`expectedConvertedWon × avgOneTimeOrderValue × attributionFactor`) is strictly separated from recurring annual ARR (`expectedConvertedWon × recurringAttachRate × avgAnnualArr × attributionFactor`).
2. **6-Month Recognized Revenue vs. Annualized ARR:** During a 6-month pilot, newly signed annual contracts close throughout months 1–6. The simulator applies a **50% prorated in-period recognition factor** (`sixMonthRecognizedArr = 0.5 × annualizedArr`) so pilot P&L is never overstated by claiming full-year ARR in half a year.
3. **Incremental Attribution Factor:** Models only the lift attributable over the matched control baseline (`55% / 65% / 75%` across Conservative / Base / Optimistic presets).

## 2. Wallet-Share Proxy Integrity
True B2B wallet share requires knowing each customer's total relevant technology expenditure (`annualSpend / totalTechSpend`). Because external IT budget denominators are often unobservable in distribution:
- Where a synthetic budget estimate exists (`ACC-001`, `ACC-002`, `ACC-005`, `ACC-010`, `ACC-013`), Account 360 displays the estimate alongside its source and uncertainty band (±20–30%).
- Across all other accounts, SolutionPulse reports explicit **proxy metrics**: Captured Spend per Account, Cross-Sell Revenue, Solution Attach Rate, Blueprint Completeness %, and Recurring ARR per Account.

*All scenario figures are illustrative planning projections, never claimed as realized Creative Newtech revenue.*
