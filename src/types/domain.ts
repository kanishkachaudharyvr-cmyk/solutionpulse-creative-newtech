export type CustomerSegment =
  | 'Sub-Distributor'
  | 'Reseller'
  | 'System Integrator'
  | 'Enterprise';

export type ProductDivision =
  | 'Networking & Security'
  | 'Compute & Storage'
  | 'Surveillance & Edge AI'
  | 'UC & Collaboration'
  | 'Power & Infra'
  | 'Services & AMC';

export type PersonaRole = 'Salesperson' | 'Sales Head';

export type ActiveTab = 'cockpit' | 'data-lab' | 'pilot';

export type DataQualityFlag =
  | 'VALID'
  | 'UNKNOWN_FIELD'
  | 'UNVERIFIED_EXTERNAL'
  | 'AMBIGUOUS_MATCH';

export interface Account {
  id: string;
  name: string;
  parentId?: string;
  parentName?: string;
  segment: CustomerSegment;
  industry: string;
  region: string;
  annualSpendInr: number;
  assignedRepId: string;
  dataCompletenessPct: number;
  unknownFields: Array<{
    field: string;
    blueprintId: string;
    slotId: string;
    reason: string;
  }>;
  lineageSource: string;
  lastOrderDate: string;
}

export interface ProductSku {
  sku: string;
  name: string;
  category: string;
  division: ProductDivision;
  unitPriceInr: number;
  costInr: number;
  marginPct: number;
  isRecurring: boolean;
  billingCycle: 'ONE_TIME' | 'ANNUAL';
  compatibilityTags: string[];
  requiresTags?: string[];
  incompatibleTags?: string[];
  allowedSegments: CustomerSegment[];
}

export interface OrderLine {
  orderId: string;
  accountId: string;
  sku: string;
  qty: number;
  date: string;
  netValueInr: number;
  division: ProductDivision;
  qualityFlag: DataQualityFlag;
  sourceSystem: string;
}

export interface ContractAnnuity {
  contractId: string;
  accountId: string;
  sku: string;
  startDate: string;
  renewalDate: string;
  arrValueInr: number;
  status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';
}

export interface BlueprintSlot {
  slotId: string;
  label: string;
  role: 'REQUIRED' | 'OPTIONAL' | 'ANNUITY';
  primarySku: string;
  alternativeSkus: string[];
  description: string;
}

export interface SolutionBlueprint {
  id: string;
  name: string;
  division: ProductDivision;
  category: string;
  targetSegments: CustomerSegment[];
  description: string;
  slots: BlueprintSlot[];
}

export interface SalesRep {
  id: string;
  name: string;
  roleTitle: string;
  division: ProductDivision;
  region: string;
  isSpecialist?: boolean;
  backupRepId?: string;
}

export interface GuardrailCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  hardBlock: boolean;
}

export interface ScoreBreakdown {
  blueprintGap: number; // max 25
  peerCohortAttach: number; // max 25
  purchaseRecency: number; // max 15
  renewalProximity: number; // max 15
  segmentRelevance: number; // max 10
  marginSuitability: number; // max 10
  total: number; // 0-100
}

export type ReasonCode =
  | 'BLUEPRINT_GAP'
  | 'PEER_COHORT_ATTACH'
  | 'RENEWAL_PROXIMITY'
  | 'RECENT_HARDWARE_BUY'
  | 'ANNUITY_ATTACH'
  | 'MARGIN_OPTIMAL'
  | 'INSUFFICIENT_COHORT';

export type OpportunityStatus =
  | 'OPEN'
  | 'ACCEPTED'
  | 'QUOTED'
  | 'ESCALATED'
  | 'REASSIGNED'
  | 'BLOCKED_GUARDRAIL'
  | 'SUPPRESSED_DUPLICATE'
  | 'INSUFFICIENT_DATA';

export interface PeerEvidence {
  cohortSize: number;
  attachCount: number;
  attachRatePct: number;
  evidenceWindow: string;
  cohortLabel: string;
}

export interface Opportunity {
  id: string;
  dedupKey: string;
  accountId: string;
  blueprintId: string;
  primaryGapSlotId: string;
  recommendedSku: string;
  eligibleAddOnSkus: string[];
  selectedAddOnSkus: string[];
  category: 'CROSS_SELL' | 'SOLUTION_BUNDLE' | 'ANNUITY_RENEWAL';
  score: number;
  scoreBreakdown: ScoreBreakdown;
  reasonCodes: ReasonCode[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  peerEvidence: PeerEvidence;
  guardrails: GuardrailCheck[];
  guardrailPassed: boolean;
  leadOwnerId: string;
  collaboratorId: string;
  backupOwnerId: string;
  status: OpportunityStatus;
  slaElapsedHours: number;
  slaLimitHours: number;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
  suppressedReason?: string;
}

export type AuditEventType =
  | 'OPPORTUNITY_CREATED'
  | 'DUPLICATE_SUPPRESSED'
  | 'ACCEPTED'
  | 'QUOTE_GENERATED'
  | 'SLA_BREACH_SIMULATED'
  | 'REASSIGNED'
  | 'GUARDRAIL_BLOCKED'
  | 'POLICY_UPDATED'
  | 'ADDON_TOGGLED';

export interface AuditEvent {
  id: string;
  timestamp: string;
  opportunityId: string;
  accountId: string;
  actor: string;
  actorRole: PersonaRole | 'System Engine';
  eventType: AuditEventType;
  summary: string;
  details?: string;
}

export interface PolicyConfig {
  marginFloorPct: number;
  leadSplitPct: number;
  collaboratorSplitPct: number;
  slaHoursLimit: number;
  maxQueueItemsPerRep: number;
  minCohortSupport: number;
}

export interface QuoteLineItem {
  sku: string;
  name: string;
  division: ProductDivision;
  qty: number;
  unitPriceInr: number;
  costInr: number;
  lineRevenueInr: number;
  lineCostInr: number;
  marginPct: number;
  isRecurring: boolean;
  billingCycle: 'ONE_TIME' | 'ANNUAL';
}

export interface QuoteSummary {
  lines: QuoteLineItem[];
  oneTimeRevenueInr: number;
  recurringArrInr: number;
  totalDealValueInr: number;
  totalCostInr: number;
  blendedMarginPct: number;
  marginFloorPct: number;
  passesMarginGuardrail: boolean;
  leadOwnerCreditInr: number;
  collaboratorCreditInr: number;
}

export type SlotCompletenessState =
  | 'INSTALLED'
  | 'TRUE_GAP'
  | 'UNKNOWN_DATA';

export interface BlueprintSlotEvaluation {
  slot: BlueprintSlot;
  state: SlotCompletenessState;
  installedSku?: string;
  installedSource?: string;
  unknownReason?: string;
}

export interface BlueprintCompleteness {
  blueprint: SolutionBlueprint;
  slotEvaluations: BlueprintSlotEvaluation[];
  installedCount: number;
  requiredCount: number;
  unknownCount: number;
  completenessPct: number;
}
