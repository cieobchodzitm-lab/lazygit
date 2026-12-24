export type TabId =
  | 'overview'
  | 'osint'
  | 'auditor'
  | 'ai'
  | 'gpg'
  | 'knowhow';

export type NodeCategory =
  | 'core'
  | 'corporate'
  | 'osint'
  | 'owasp'
  | 'container'
  | 'auditor'
  | 'gpg'
  | 'threat';

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface GraphNode3D {
  id: string;
  label: string;
  subtitle: string;
  category: NodeCategory;
  severity: Severity;
  position: [number, number, number];
  riskScore: number;
  description: string;
  owaspRef?: string;
  mitreRef?: string;
  indicators: string[];
  mitigation: string;
  layer: 'core' | 'infra' | 'osint' | 'security' | 'external';
}

export interface GraphEdge3D {
  from: string;
  to: string;
  kind: 'encrypted' | 'audit' | 'osint' | 'blocked_threat';
  label: string;
}

export interface OwaspFinding {
  id: string;
  code: string;
  title: string;
  asset: string;
  severity: Severity;
  status: 'OPEN' | 'MITIGATED' | 'IN_REVIEW';
  cwe: string;
  summary: string;
  remediation: string;
  toolRef: string;
}

export interface OsintEntity {
  id: string;
  type: 'DOMAIN' | 'ASN' | 'CERT' | 'ENTITY' | 'REPO' | 'IOC';
  value: string;
  source: string;
  confidence: number;
  status: 'VERIFIED' | 'MONITOR' | 'BLOCKED';
  notes: string;
}

export interface AuditCheck {
  id: string;
  name: string;
  passed: boolean;
  severity: Severity;
  detail: string;
  recommendation: string;
}

export interface ProcessFlag {
  pid: number;
  cmdline_preview: string;
  category: string;
  rule_id: string;
  name: string;
  severity: Severity;
  mitre: string;
  owasp: string;
  remediation: string;
}

export interface SocketInfo {
  proto: string;
  local: string;
  remote: string;
  state: string;
  external_peer: boolean;
  loopback_only: boolean;
}

export interface AuditReport {
  timestamp: string;
  hostname: string;
  in_container: boolean;
  uptime_sec: number;
  rules_version: string;
  hardening_score: number;
  checks_passed: number;
  checks_total: number;
  checks: AuditCheck[];
  process_scan: {
    inspected: number;
    flagged: ProcessFlag[];
  };
  sockets_total: number;
  external_peers_count: number;
  sockets: SocketInfo[];
  ephemeral_executables: Array<{ path: string; mode: string; note: string }>;
  env_hygiene: {
    total_vars: number;
    sensitive_key_names_count: number;
    sensitive_key_names: string[];
    note: string;
  };
  manifest_status: string;
  rule_counts: {
    reverse_shell: number;
    artex_exfil: number;
  };
}

export interface GpgStatus {
  timestamp: string;
  gpg_installed: boolean;
  gpg_path: string | null;
  gpg_version: string | null;
  openssl_installed: boolean;
  openssl_path: string | null;
  openssl_version: string | null;
  gnupg_home_exists: boolean;
  detached_signature_present: boolean;
  public_key_exported: boolean;
  expected_key_policy: {
    algorithm: string;
    digest: string;
    uid_template: string;
    expiration: string;
  };
  manifest: {
    baseline_present: boolean;
    verified: boolean;
    total_files: number;
    baseline_files?: number;
    mismatches: string[];
    missing: string[];
    current_hashes: Record<string, string>;
    status: string;
    message: string;
  };
}

export interface DetectionRule {
  id: string;
  name: string;
  severity: Severity;
  pattern: string;
  mitre: string;
  owasp: string;
  remediation: string;
}

export interface RulesPayload {
  version: string;
  profile: string;
  description: string;
  reverse_shell_indicators: DetectionRule[];
  artex_exfil_indicators: DetectionRule[];
}

export interface ToolKnowHow {
  id: string;
  name: string;
  vendor: string;
  category: 'OSINT' | 'OWASP / AppSec' | 'Kontener & Runtime' | 'Sieć & Audyt' | 'Kryptografia' | 'AI Lokalne';
  level: 'Podstawowy' | 'Średniozaawansowany' | 'Zaawansowany';
  versionTag: string;
  tagline: string;
  howItWorks: string;
  roleInZia: string;
  quickstartCmd: string;
  safetyNote: string;
  tags: string[];
}
