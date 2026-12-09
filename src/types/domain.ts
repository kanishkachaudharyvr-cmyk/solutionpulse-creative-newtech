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

export type ActiveTab =
  | 'executive'
  | 'cockpit'
  | 'data-lab'
  | 'pilot';

export type DataQualityFlag =
  | 'VALID'
  | 'UNKNOWN_FIELD'
  | 'UNVERIFIED_EXTERNAL'
  | 'AMBIGUOUS_MATCH'
  | 'CONFLICTING_RECORD'
  | 'DUPLICATE_ORDER';

export type CustomerInteractionType =
  | 'MEETING'
  | 'ENQUIRY'
  | 'PREVIOUS_QUOTE'
  | 'REJECTED_OFFER'
  | 'OBJECTION'
  | 'PRODUCT_DEMO'
  | 'SUPPORT_TICKET'
  | 'RENEWAL_DISCUSSION'
  | 'STATED_REQUIREMENT';

export interface CustomerInteraction {
  id: string;
  accountId: string;
  date: string;
  type: CustomerInteractionType;
  division: ProductDivision;
  relatedBlueprintId?: string;
  relatedSku?: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  summary: string;
  signalImpact: 'BOOST' | 'OBJECTION_HOLD' | 'INFO';
  actor: string;
}

export interface HistoricalCohortRecord {
  recordId: string;
  segment: CustomerSegment;
  industry: string;
  anchorSkus: string[];
  attachedSkus: string[];
  observationWindow: string;
  recordedAt: string;
  sourceSystem: string;
}

export interface Account {
  id: string;
  name: string;
  parentId?: string;
  parentName?: string;
  segment: CustomerSegment;
  industry: string;
  region: string;
  annualSpendInr: number;
  estimatedItBudgetInr?: number;
  estimatedItBudgetSource?: string;
  assignedRepId: string;
  dataCompletenessPct: number;
  unknownFields: Array<{
    field: string;
    blueprintId: string;
    slotId: string;
    reason: string;
    verified?: boolean;
  }>;
  lineageSource: string;
  lastOrderDate: string;
  dataUpdatedAt: string;
}

export interface ProductSku {
  sku: string;
  canonicalSku?: string;
  name: string;
  category: string;
  division: ProductDivision;
  unitPriceInr: number;
  costInr: number;
  marginPct: number;
  isRecurring: boolean;
  billingCycle: 'ONE_TIME' | 'ANNUAL';
  inStock: boolean;
  compatibilityTags: string[];
  requiresTags?: string[];
  requiresSkus?: string[];
  incompatibleTags?: string[];
  complementsSkus?: string[];
  substitutesSkus?: string[];
  enablesServiceSkus?: string[];
  allowedSegments: CustomerSegment[];
}

export interface OrderLine {
  orderId: string;
  accountId: string;
  sku: string;
  qty: number;
  date: string;
  netValueInr: number;
  currency?: 'INR' | 'USD';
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

export type RejectionReasonCode =
  | 'COMPATIBILITY_MISMATCH'
  | 'PREREQUISITE_MISSING'
  | 'PRODUCT_CONFLICT'
  | 'SEGMENT_RESTRICTED'
  | 'ACTIVE_CONTRACT_EXISTS'
  | 'ALREADY_INSTALLED'
  | 'BELOW_MARGIN_FLOOR'
  | 'OUT_OF_STOCK'
  | 'INSUFFICIENT_COHORT_SUPPORT'
  | 'UNKNOWN_DATA_PROTECTED'
  | 'DUPLICATE_COMMERCIAL_OPPORTUNITY'
  | 'REP_CAPACITY_EXCEEDED'
  | 'STALE_OR_CONFLICTING_DATA'
  | 'CUSTOMER_OBJECTION_HOLD';

export interface GuardrailCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  hardBlock: boolean;
  rejectionCode?: RejectionReasonCode;
}

export interface ScoreWeights {
  blueprintGap: number; // default max 25
  peerCohortAttach: number; // default max 25
  purchaseRecency: number; // default max 15
  renewalProximity: number; // default max 15
  segmentRelevance: number; // default max 10
  marginSuitability: number; // default max 10
}

export interface ScoreBreakdown {
  blueprintGap: number;
  peerCohortAttach: number;
  purchaseRecency: number;
  renewalProximity: number;
  segmentRelevance: number;
  marginSuitability: number;
  interactionSignal?: number;
  total: number;
}

export type ReasonCode =
  | 'BLUEPRINT_GAP'
  | 'PEER_COHORT_ATTACH'
  | 'RENEWAL_PROXIMITY'
  | 'RECENT_HARDWARE_BUY'
  | 'ANNUITY_ATTACH'
  | 'MARGIN_OPTIMAL'
  | 'INTERACTION_SIGNAL'
  | 'INSUFFICIENT_COHORT'
  | 'CROSS_BLUEPRINT_SUPPORT';

export type OpportunityStatus =
  | 'DETECTED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'QUOTED'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'
  | 'EXPIRED'
  | 'DISMISSED'
  | 'ESCALATED'
  | 'REASSIGNED'
  | 'BLOCKED_GUARDRAIL'
  | 'SUPPRESSED_DUPLICATE'
  | 'INSUFFICIENT_DATA'
  | 'DEFERRED_CAPACITY';

export interface PeerEvidence {
  cohortSize: number;
  attachCount: number;
  attachRatePct: number; // Bayesian-smoothed rate (%)
  rawAttachRatePct: number; // Unsmoothed observed k/n (%)
  priorAlpha: number;
  priorBeta: number;
  evidenceStrength: 'STRONG' | 'MODERATE' | 'WEAK' | 'INSUFFICIENT';
  evidenceWindow: string;
  cohortLabel: string;
  sourceRecordIds: string[];
}

export interface InvoiceSettlement {
  invoiceId: string;
  opportunityId: string;
  accountId: string;
  issuedAt: string;
  oneTimeRealizedInr: number;
  arrRealizedInr: number;
  realizedGrossMarginPct: number;
}

export interface Opportunity {
  id: string;
  canonicalKey: string; // Cross-blueprint commercial key: accountId::recommendedSku::window
  dedupKey: string;
  accountId: string;
  blueprintId: string;
  supportingBlueprintIds: string[];
  primaryGapSlotId: string;
  recommendedSku: string;
  eligibleAddOnSkus: string[];
  selectedAddOnSkus: string[];
  category: 'CROSS_SELL' | 'SOLUTION_BUNDLE' | 'ANNUITY_RENEWAL';
  score: number;
  scoreBreakdown: ScoreBreakdown;
  reasonCodes: ReasonCode[];
  rejectionReasonCodes: RejectionReasonCode[];
  rejectionDetails: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  peerEvidence: PeerEvidence;
  guardrails: GuardrailCheck[];
  guardrailPassed: boolean;
  dataFreshnessDays: number;
  dataQualityScore: number;
  leadOwnerId: string;
  collaboratorId: string;
  backupOwnerId: string;
  status: OpportunityStatus;
  slaElapsedHours: number;
  slaLimitHours: number;
  slaBreached: boolean;
  queueAgeHours: number;
  createdAt: string;
  assignedAt?: string;
  acceptedAt?: string;
  quotedAt?: string;
  negotiationAt?: string;
  closedAt?: string;
  updatedAt: string;
  forecastOneTimeInr: number;
  forecastArrInr: number;
  quotedOneTimeInr?: number;
  quotedArrInr?: number;
  realizedOneTimeInr: number;
  realizedArrInr: number;
  realizedGrossMarginPct?: number;
  invoiceRef?: string;
  lossReason?: string;
  outcomeNotes?: string;
  suppressedReason?: string;
}

export type AuditEventType =
  | 'OPPORTUNITY_CREATED'
  | 'DUPLICATE_SUPPRESSED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'QUOTE_GENERATED'
  | 'NEGOTIATION_STARTED'
  | 'OUTCOME_WON'
  | 'OUTCOME_LOST'
  | 'EXPIRED_OR_DISMISSED'
  | 'INVOICE_REALIZED'
  | 'SLA_BREACH_SIMULATED'
  | 'REASSIGNED'
  | 'GUARDRAIL_BLOCKED'
  | 'CAPACITY_DEFERRED'
  | 'POLICY_UPDATED'
  | 'ADDON_TOGGLED'
  | 'DATA_VERIFIED';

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
  maxDataStalenessDays: number;
  priorAlpha: number;
  priorBeta: number;
  weights: ScoreWeights;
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

export type GraphRelationType =
  | 'REQUIRES'
  | 'COMPLEMENTS'
  | 'CONFLICTS_WITH'
  | 'SUBSTITUTES'
  | 'BELONGS_TO_SOLUTION'
  | 'ENABLES_SERVICE'
  | 'OWNS'
  | 'SUBSCRIBES_TO'
  | 'RENEWAL_DUE';

export interface SolutionGraphNode {
  id: string;
  kind: 'ACCOUNT' | 'PRODUCT' | 'SERVICE' | 'BLUEPRINT';
  label: string;
  sublabel: string;
  division?: ProductDivision;
  status?: 'OWNED' | 'GAP' | 'ACTIVE_CONTRACT' | 'EXPIRING' | 'UNKNOWN';
}

export interface SolutionGraphEdge {
  id: string;
  source: string;
  target: string;
  relation: GraphRelationType;
  weight?: number;
}

export interface DataValidationReport {
  validOrdersCount: number;
  rejectedOrFlaggedOrdersCount: number;
  duplicateOrdersResolvedCount: number;
  conflictingRecordsCount: number;
  staleAccountsCount: number;
  unknownFieldsCount: number;
  normalizedSkusCount: number;
  currencyConvertedCount: number;
  issues: Array<{
    recordId: string;
    accountId: string;
    severity: 'ERROR' | 'WARNING' | 'INFO';
    code: string;
    message: string;
  }>;
  overallQualityScore: number;
}
