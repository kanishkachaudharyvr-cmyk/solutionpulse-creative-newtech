# Six-Month Controlled Pilot Design (`src/engine/pilotGovernance.ts`)

## 1. Experimental Setup
- **Illustrative Planning Scenario:** 1,500 pilot accounts vs. 1,500 matched control accounts (subject to Creative Newtech's eligible active account base, baseline variance, and statistical power analysis).
- **Randomization & Contamination Control:** Assign at **salesperson or territory cluster level** rather than individual account level within the same rep so reps do not carry SolutionPulse insights into control accounts.
- **Stratification Variables:** Customer segment (4 tiers), historical spend band, division product mix, and prior 90-day order recency.
- **Baseline & Pilot Windows:** 6-month pre-pilot baseline observation window (`T-6M..T0`) followed by 6-month live pilot (`T0..T+6M`).
- **Attribution:** Difference-in-Differences (DiD) if parallel-trends checks pass on the pre-pilot baseline; otherwise stratified matched-cohort comparison with explicit disclosure of selection limitations.

## 2. Proposed Decision Thresholds (Pending Company Approval)
| Metric | Proposed Target | Gate Type |
| :--- | :--- | :--- |
| Cross-Sell Revenue / Account | `≥ +15.0%` vs. control | Commercial |
| Integrated Solution Attach Rate | `≥ +10.0 pp` | Solution Selling |
| Net-New ARR / Account | `≥ +15.0%` | Recurring Stickiness |
| Salesperson Adoption | `≥ 80.0%` weekly active | Workflow Fit |
| 48h SLA Compliance | `≥ 95.0%` | Governance |
| Required Data Completeness | `≥ 95.0%` | Data Quality |
| Incremental Gross Profit (Net of Costs) | `> ₹0` (Positive) | Financial |
| Gross-Margin Integrity | No material dilution (`≥ -0.5 pp`) | Margin Protection |
| Proportional Headcount Increase | `0%` (No extra reps) | Operating Leverage |

- **SCALE:** All 9 gates met.
- **ITERATE:** Positive economics without critical failure, but adoption/conversion/data needs tuning.
- **STOP / REDESIGN:** Negative gross profit, severe margin dilution (`< -1.5 pp`), collapsed adoption (`< 55%`), or persistent poor data completeness (`< 80%`).
