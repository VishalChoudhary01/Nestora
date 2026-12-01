export type SemanticStatus =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

export const STATUS_TONE_CLASSES = {
  success: {
    foreground: "text-success",
    background: "bg-success-bg",
    border: "border-success-border",
  },
  warning: {
    foreground: "text-warning",
    background: "bg-warning-bg",
    border: "border-warning-border",
  },
  danger: {
    foreground: "text-danger",
    background: "bg-danger-bg",
    border: "border-danger-border",
  },
  info: {
    foreground: "text-info",
    background: "bg-info-bg",
    border: "border-info-border",
  },
  neutral: {
    foreground: "text-neutral",
    background: "bg-neutral-bg",
    border: "border-neutral-border",
  },
} as const satisfies Record<
  SemanticStatus,
  { foreground: string; background: string; border: string }
>;

/**
 * Presentation-only mapping for persisted or derived domain states.
 * This module never changes domain state or authorizes financial outcomes.
 */
export const STATUS_SEMANTICS_BY_DOMAIN = {
  operational: {
    active: "success",
    inactive: "neutral",
    pending: "warning",
    processing: "info",
    completed: "success",
    failed: "danger",
    overdue: "danger",
    cancelled: "neutral",
    draft: "neutral",
    published: "info",
    available: "success",
    occupied: "info",
    partially_occupied: "info",
    under_maintenance: "warning",
    awaiting_approval: "warning",
    approved: "success",
    rejected: "danger",
    expired: "neutral",
    unknown: "neutral",
  },
  occupancy: {
    vacant: "success",
    available: "success",
    occupied: "info",
    future_occupied: "info",
    partially_occupied: "info",
    unknown: "neutral",
    conflict: "warning",
    unknown_conflict: "warning",
  },
  operationalAvailability: {
    available: "success",
    reserved: "info",
    maintenance: "warning",
    unavailable: "neutral",
  },
  listing: {
    draft: "neutral",
    published: "info",
    paused: "warning",
    unpublished: "neutral",
    expired: "neutral",
    archived: "neutral",
  },
  application: {
    submitted: "info",
    under_review: "warning",
    more_information_requested: "warning",
    approved: "success",
    rejected: "danger",
    withdrawn: "neutral",
    expired: "neutral",
    converted: "success",
  },
  tenancy: {
    draft: "neutral",
    pending_approval: "warning",
    active: "success",
    notice_period: "warning",
    suspended: "warning",
    ended: "neutral",
    rejected: "danger",
    cancelled: "neutral",
  },
  agreement: {
    draft: "neutral",
    active: "success",
    terminated: "neutral",
    voided: "neutral",
  },
  agreementVersion: {
    draft: "neutral",
    pending_signature: "warning",
    partially_signed: "warning",
    executed: "success",
    superseded: "neutral",
    voided: "neutral",
  },
  signature: {
    pending: "warning",
    signed: "success",
    declined: "danger",
    expired: "warning",
    revoked: "neutral",
  },
  maintenance: {
    open: "info",
    assigned: "info",
    in_progress: "warning",
    blocked: "danger",
    resolved: "success",
    closed: "neutral",
    reopened: "warning",
    cancelled: "neutral",
  },
  paymentAttempt: {
    created: "warning",
    order_requested: "info",
    order_created: "info",
    provider_order_outcome_unknown: "warning",
    checkout_pending: "warning",
    payment_outcome_unknown: "warning",
    awaiting_reconciliation: "warning",
    review_required: "warning",
    succeeded: "success",
    failed: "danger",
    cancelled: "neutral",
    expired: "neutral",
  },
  payment: {
    initiated: "warning",
    processing: "info",
    pending: "warning",
    confirmed: "success",
    failed: "danger",
    reversed: "neutral",
    refunded: "neutral",
    partially_refunded: "info",
    disputed: "warning",
    unknown: "neutral",
    requires_reconciliation: "warning",
  },
  offlinePaymentSubmission: {
    pending_confirmation: "warning",
    confirmed: "success",
    rejected: "danger",
    cancelled: "neutral",
  },
  refund: {
    requested: "warning",
    pending_approval: "warning",
    provider_submission_pending: "info",
    submitted: "info",
    outcome_unknown: "warning",
    succeeded: "info",
    failed: "danger",
    rejected: "danger",
    review_required: "warning",
  },
  settlement: {
    pending: "warning",
    partially_settled: "warning",
    settled: "success",
    settlement_exception: "warning",
  },
  deposit: {
    expected: "warning",
    partially_received: "info",
    held: "info",
    settlement_pending: "warning",
    partially_refunded: "info",
    refunded: "neutral",
    partially_deducted: "warning",
    closed: "neutral",
    disputed: "warning",
  },
  invoiceDocument: {
    draft: "neutral",
    issued: "info",
    voided: "neutral",
    credited: "info",
  },
  invoiceSettlement: {
    outstanding: "warning",
    unpaid: "warning",
    partially_paid: "info",
    paid: "success",
    overdue: "danger",
    disputed: "warning",
    unknown: "neutral",
  },
  ledgerTransaction: {
    draft: "neutral",
    posted: "success",
    reversed: "neutral",
  },
  adjustment: {
    requested: "warning",
    pending_approval: "warning",
    approved: "success",
    rejected: "danger",
    posted: "success",
    cancelled: "neutral",
  },
  expense: {
    draft: "neutral",
    submitted: "info",
    approved: "success",
    rejected: "danger",
    paid: "success",
    voided: "neutral",
    reversed: "neutral",
  },
  notificationDelivery: {
    queued: "warning",
    processing: "info",
    sent: "info",
    delivery_unknown: "warning",
    delivered: "success",
    failed_retryable: "warning",
    failed_terminal: "danger",
    cancelled: "neutral",
  },
} as const satisfies Record<
  string,
  Readonly<Record<string, SemanticStatus>>
>;

export type StatusDomain = keyof typeof STATUS_SEMANTICS_BY_DOMAIN;

/**
 * Unknown or missing values always fall back to neutral.
 * The state string is normalized only for case, spaces and hyphens.
 */
export function resolveStatusSemantic(
  domain: StatusDomain,
  state: string | null | undefined,
): SemanticStatus {
  const normalizedState = state
    ?.trim()
    .toLowerCase()
    .replace(/[\\s-]+/g, "_");

  if (!normalizedState) return "neutral";

  const domainStatuses = STATUS_SEMANTICS_BY_DOMAIN[domain] as Readonly<
    Record<string, SemanticStatus>
  >;

  if (!Object.prototype.hasOwnProperty.call(domainStatuses, normalizedState)) {
    return "neutral";
  }

  return domainStatuses[normalizedState];
}

export function getStatusToneClasses(
  domain: StatusDomain,
  state: string | null | undefined,
) {
  return STATUS_TONE_CLASSES[resolveStatusSemantic(domain, state)];
}
