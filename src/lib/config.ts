/**
 * Single source of truth for PaperTrail's reference date, SLA targets,
 * workflow stages, and customer-facing copy.
 */

export const DEFAULT_APP_TODAY = "2027-01-11";
export const AT_RISK_WORKING_DAYS = 2;
export const TOP_QUEUE_LIMIT = 10;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the simulated "today" date (YYYY-MM-DD).
 * Change DEFAULT_APP_TODAY above or set APP_TODAY in .env to shift the whole app.
 */
export function getAppToday(): string {
  const fromEnv = process.env.APP_TODAY?.trim();
  if (fromEnv && ISO_DATE_RE.test(fromEnv)) {
    return fromEnv;
  }
  return DEFAULT_APP_TODAY;
}

export const SERVICE_CODES = ["POLICE_CERT", "APOSTILLE", "FINGERPRINT"] as const;
export type ServiceCode = (typeof SERVICE_CODES)[number];

export interface ServiceMetadata {
  code: ServiceCode;
  label: string;
  shortLabel: string;
  slaWorkingDays: number;
}

export const SERVICE_CONFIG: Record<ServiceCode, ServiceMetadata> = {
  POLICE_CERT: {
    code: "POLICE_CERT",
    label: "Police certificate",
    shortLabel: "Police cert",
    slaWorkingDays: 10,
  },
  APOSTILLE: {
    code: "APOSTILLE",
    label: "Apostille",
    shortLabel: "Apostille",
    slaWorkingDays: 7,
  },
  FINGERPRINT: {
    code: "FINGERPRINT",
    label: "Fingerprinting",
    shortLabel: "Fingerprint",
    slaWorkingDays: 3,
  },
};

export const LINEAR_STAGES = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
] as const;

export type LinearStage = (typeof LINEAR_STAGES)[number];

export const ALL_STAGES = [...LINEAR_STAGES, "ON_HOLD"] as const;
export type OrderStage = (typeof ALL_STAGES)[number];

export const STAGE_LABELS: Record<OrderStage, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

export const CUSTOMER_STAGE_COPY: Record<
  LinearStage,
  { label: string; summary: string }
> = {
  RECEIVED: {
    label: "We received your request",
    summary:
      "Your order is in our queue and our team will check your documents shortly.",
  },
  DOCS_CHECKED: {
    label: "Documents reviewed",
    summary:
      "We've verified your documents and are preparing your application for submission.",
  },
  SUBMITTED: {
    label: "Submitted for processing",
    summary:
      "Your application has been sent to the issuing authority and is being processed.",
  },
  ISSUED: {
    label: "Document issued",
    summary:
      "Good news — your official document has been issued and is being prepared for delivery.",
  },
  DELIVERED: {
    label: "Delivered",
    summary: "Your order has been delivered and is now complete.",
  },
};

export const CUSTOMER_ON_HOLD_COPY = {
  label: "Action needed",
  summary:
    "Your order is briefly paused because we need an update from you. Please check your email for instructions from our team.",
};

export type HealthStatus = "LATE" | "AT_RISK" | "ON_TRACK" | "DELIVERED";

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  LATE: "Late",
  AT_RISK: "At risk",
  ON_TRACK: "On track",
  DELIVERED: "Delivered",
};

export const EVENT_ACTIONS = ["SEEDED", "ADVANCE", "HOLD", "RESUME"] as const;
export type EventAction = (typeof EVENT_ACTIONS)[number];
