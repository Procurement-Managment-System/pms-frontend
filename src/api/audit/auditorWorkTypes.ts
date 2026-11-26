/**
 * Shapes for the auditor's own work: exceptions and findings. Reports use the shared reports
 * module (src/api/reports/reports.ts).
 */
import type {
  AuditOption,
  AuditPage,
  AuditRecordRef,
  AuditRecordType,
  Severity,
} from './auditorTypes.ts';

// ------------------------------------------------------------------ exceptions
/** A transaction an auditor flagged. Follow-up and management responses happen on findings. */
export interface AuditException {
  id: number;
  reference: string;
  record: AuditRecordRef | null;
  type: string;
  type_label: string;
  description: string;
  severity: Severity;
  raised_by: string | null;
  raised_at: string | null;
  status: 'open' | 'closed';
  status_label: string;
  finding_reference: string | null;
}

export type AuditExceptionPage = AuditPage<AuditException> & {
  summary: {
    open: number | null;
    high_risk: number | null;
    records_affected: number | null;
    in_findings: number | null;
  };
};

export interface ExceptionFilters {
  search?: string;
  type?: string;
  severity?: string;
  status?: string;
  page?: number;
}

export interface NewException {
  record_type: AuditRecordType;
  record_id: number;
  type: string;
  severity: Severity;
  description: string;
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

// ------------------------------------------------------------------ options
export interface AuditFormOptions {
  exception_types: AuditOption[];
  finding_areas: AuditOption[];
  responders: { id: number; name: string; role: string | null }[];
  schools: string[];
}
