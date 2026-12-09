# SolutionPulse — System Architecture

## 1. Architectural Separation
SolutionPulse cleanly isolates domain data, pure deterministic decision engines, and presentation components:

```
  [Synthetic ERP/CRM/Interaction Feeds]
                  │
                  ▼
     src/engine/validation.ts         (SKU normalization, currency, dedup, staleness)
                  │
                  ▼
     src/engine/installedBase.ts      (VALID orders + contracts; UNKNOWN_DATA isolation)
                  │
                  ▼
     src/engine/solutionGraph.ts      (Typed Graph + Constraint-Aware Bundle Optimizer)
                  │
                  ▼
     src/engine/opportunityEngine.ts  (3-Layer Guardrails, Bayesian Cohorts, Dedup, Lifecycle)
                  │
        ┌─────────┴──────────┐
        ▼                    ▼
  src/engine/            src/engine/
  evaluation.ts          benchmark.ts & commercialImpact.ts
        │                    │
        └─────────┬──────────┘
                  ▼
      React 19 + Tailwind CSS UI
   (#/ Executive Landing  |  #/app Cockpit + Labs)
```

## 2. Production Integration Target (Non-Invasive Overlay)
SolutionPulse is designed as an **overlay intelligence layer** rather than a CRM/ERP replacement:
1. **Nightly Batch Ingestion:** Read-only connectors extract orders (SAP/Tally), CRM interactions (Zoho/Salesforce), and renewal contracts into an enterprise warehouse.
2. **Scoring & Routing Service:** Batch scoring executes Layer-1 guardrails, Layer-2 Bayesian cohorts, canonical deduplication, and 5-item queue capacity allocation.
3. **CRM Write-Back & RBAC:** Approved opportunities and Draft BOM quotes sync back into CRM/ERP with OIDC/SSO role-based permissions and an append-only audit database.
