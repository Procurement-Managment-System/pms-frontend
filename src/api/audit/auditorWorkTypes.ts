/** Shapes for the auditor's own work: compliance reviews, exceptions, findings and reports. */
import type {
  AuditOption,
  AuditPage,
  AuditRecordRef,
  AuditRecordType,
  Severity,
} from './auditorTypes.ts';

// ------------------------------------------------------------------ compliance
export type ComplianceResult = 'met' | 'not_met' | 'not_applicable';

export interface ComplianceRequirement {
  id: number;
  group: string;
  requirement: string;
  policy_reference: string | null;
  evidence: { label: string; record?: AuditRecordRef | null } | null;
  result: ComplianceResult | null;
  note: string;
}

export interface ComplianceReview {
  id: number | null;
  record: AuditRecordRef;
  checklist_name: string | null;
  sample: { name: string; position: number; size: number } | null;
  reviewer: string | null;
  updated_at: string | null;
  requirements: ComplianceRequirement[];
  next_record: AuditRecordRef | null;
}

// ------------------------------------------------------------------ exceptions
export interface AuditException {
  id: number;
  reference: string;
  record: AuditRecordRef | null;
  type: string;
  type_label: string;
  description: string;
  severity: Severity;
  source: 'rule' | 'auditor';
  raised_by: string | null;
  raised_at: string | null;
  status: string;
  status_label: string;
  finding_reference: string | null;
  response_due: string | null;
  responder: string | null;
}

export type AuditExceptionPage = AuditPage<AuditException> & {
  summary: {
    open: number | null;
    under_investigation: number | null;
    awaiting_response: number | null;
    high_risk: number | null;
    records_affected: number | null;
    overdue_responses: number | null;
  };
};

export interface ExceptionFilters {
  search?: string;
  type?: string;
  severity?: string;
  status?: string;
  source?: string;
  page?: number;
}

export interface NewException {
  record_type: AuditRecordType;
  record_id: number;
  type: string;
  severity: Severity;
  description: string;
  responder_id: number;
  response_due: string;
  evidence_document_ids: number[];
  files: File[];
}

// ------------------------------------------------------------------ findings
export interface AuditFinding {
  id: number;
  reference: string;
  title: string;
  area: string;
  area_label: string;
  risk: Severity;
  linked_records: number;
  linked_exceptions: number;
  responsible: string | null;
  response_due: string | null;
  status: string;
  status_label: string;
}

export interface AuditFindingDetail extends AuditFinding {
  requirement: string | null;
  condition: string;
  cause: string;
  effect: string;
  recommendation: string;
  responsible_id: number | null;
  records: AuditRecordRef[];
  exceptions: { id: number; reference: string }[];
  evidence: { id: number; name: string; size: number | null }[];
  management_response: string | null;
}

export type AuditFindingPage = AuditPage<AuditFinding> & {
  summary: {
    total: number | null;
    issued: number | null;
    drafts: number | null;
    high_risk_open: number | null;
  };
};

export interface FindingFilters {
  search?: string;
  area?: string;
  risk?: string;
  status?: string;
  page?: number;
  page_size?: number;
}

export interface FindingInput {
  title: string;
  area: string;
  requirement: string;
  risk: Severity;
  condition: string;
  cause: string;
  effect: string;
  recommendation: string;
  responsible_id: number | null;
  response_due: string;
  records: { type: AuditRecordType; id: number }[];
  exception_ids: number[];
  kept_evidence_ids: number[];
  files: File[];
  /** true issues the finding to management; false keeps it as a draft. */
  issue: boolean;
}

// ------------------------------------------------------------------ reports & options
export interface AuditReport {
  id: number;
  name: string;
  report_type: string;
  date_from: string | null;
  date_to: string | null;
  generated_by: string | null;
  generated_at: string | null;
  format: 'pdf' | 'xlsx' | 'csv';
  size: number | null;
}

export interface ReportRequest {
  report_type: string;
  date_from: string;
  date_to: string;
  schools: string[];
  sections: string[];
  format: 'pdf' | 'xlsx' | 'csv';
}

export interface AuditFormOptions {
  exception_types: AuditOption[];
  finding_areas: AuditOption[];
  requirements: AuditOption[];
  responders: { id: number; name: string; role: string | null }[];
  schools: string[];
}
