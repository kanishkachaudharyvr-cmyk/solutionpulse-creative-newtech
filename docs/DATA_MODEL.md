# Data Model, Cleaning & Traceable Cohort Lineage

## 1. Canonical Entities (`src/types/domain.ts`)
- **Account:** Master ID, parent/child hierarchy (`parentId`), 4 customer segments (`Sub-Distributor`, `Reseller`, `System Integrator`, `Enterprise`), industry, region, annual captured spend, optional IT budget proxy with source & uncertainty, `unknownFields`, `dataUpdatedAt`, `lineageSource`.
- **CustomerInteraction:** Captures 9 B2B touchpoint types (`MEETING`, `ENQUIRY`, `PREVIOUS_QUOTE`, `REJECTED_OFFER`, `OBJECTION`, `PRODUCT_DEMO`, `SUPPORT_TICKET`, `RENEWAL_DISCUSSION`, `STATED_REQUIREMENT`) with sentiment and `signalImpact` (`BOOST`, `OBJECTION_HOLD`, `INFO`).
- **OrderLine & ContractAnnuity:** Purchase history and recurring agreements with explicit `qualityFlag` (`VALID`, `UNKNOWN_FIELD`, `CONFLICTING_RECORD`, `DUPLICATE_ORDER`, etc.).
- **ProductSku & SolutionBlueprint:** 26 SKUs across 6 divisions and 6 implemented reference architectures (`BP-01`..`BP-06`) with required, optional, and annuity slots.
- **HistoricalCohortRecord (`src/data/historicalCohort.ts`):** 36 explicitly modelled trailing-12M historical cohort deployment records resolving the 4 active SI vs. 11 comparable SI cohort discrepancy transparently.

## 2. Data Quality & `UNKNOWN_DATA ≠ TRUE_GAP`
- `validateAndNormalizeDataset()` normalizes legacy SKU aliases (`FORTI-NGFW-400` → `NGFW-PRO-400`), converts USD order lines (`$3,690` → `₹3,09,960`), resolves duplicate shadow orders (`ORD-9012`), quarantines `CONFLICTING_RECORD` lines (`ORD-CONFLICT-01`), and flags stale account syncs (`ACC-009`, >120d).
- `computeInstalledBase()` derives installed products strictly from `VALID` records and preserves unverified `UNKNOWN_FIELD` slots (`ACC-005` `legacy_perimeter_fw_serial`) as `UNKNOWN_DATA` until manually verified by the rep.
