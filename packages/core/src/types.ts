export type Address = `0x${string}`;
export type Hex32 = `0x${string}`;

export type DealState =
  | 'None'
  | 'Opened'
  | 'Funded'
  | 'Submitted'
  | 'Correcting'
  | 'Disputed'
  | 'Settled'
  | 'Cancelled';

export type Reason =
  | 'None'
  | 'SellerCancelled'
  | 'FundExpired'
  | 'SubmitExpired'
  | 'BuyerDeclined'
  | 'ReviewExpired'
  | 'CorrectionExpired'
  | 'ReviewerRefund'
  | 'DisputeExpired'
  | 'BuyerAccepted'
  | 'ReviewerReleased';

export const DEAL_STATES: readonly DealState[] = [
  'None', 'Opened', 'Funded', 'Submitted', 'Correcting', 'Disputed', 'Settled', 'Cancelled',
] as const;

export const REASONS: readonly Reason[] = [
  'None', 'SellerCancelled', 'FundExpired', 'SubmitExpired', 'BuyerDeclined',
  'ReviewExpired', 'CorrectionExpired', 'ReviewerRefund', 'DisputeExpired',
  'BuyerAccepted', 'ReviewerReleased',
] as const;

export interface Deal {
  id: bigint;
  seller: Address;
  buyer: Address;
  reviewer: Address;
  nft: Address;
  tokenId: bigint;
  container: Address;
  price: bigint;
  sellerPayout: Address;
  buyerRefund: Address;
  buyerReceiver: Address;
  windows: {
    fund: number;
    submit: number;
    review: number;
    correction: number;
    dispute: number;
  };
  state: DealState;
  reason: Reason;
  round: number;
  corrections: number;
  deadlines: {
    fundBy: number;
    submitBy: number;
    reviewBy: number;
    correctionBy: number;
    disputeBy: number;
  };
  submittedFingerprint: Hex32;
  settledFingerprint: Hex32;
}

export interface DeploymentConfig {
  chainId: 196;
  seisin: Address;
  deployBlock: number;
  usdc: Address;
  factory: Address;
  opener: Address;
  registry: Address;
  treasury: Address;
  feeBps: number;
  custody: boolean;
  integrity: 'META' | 'CONTENT';
  listingSorted: boolean;
  maxFiles: number;
  minPrice: bigint;
  maxPrice: bigint;
}

export interface FileEntry {
  path: string;
  size: number;
  contentType: string;
  sha256: Hex32;
  updatedAt: number;
  chunkCount: number;
}

export interface CheckResult {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'unknown' | 'skipped';
  severity: 'blocking' | 'warning' | 'info';
  evidence: string;
}

export interface VerificationReport {
  dealId: bigint;
  block: number;
  startedAt: number;
  finishedAt: number;
  checks: CheckResult[];
  fingerprint: Hex32;
  files: FileEntry[];
  manifestOk: boolean;
}

export interface OperatorEvent {
  container: Address;
  operator: Address;
  setBy: Address;
  until: number;
  block: number;
  txHash: Hex32;
  logIndex: number;
}

export interface LedgerResult {
  status: 'observed-closed' | 'observed-bounded' | 'unknown';
  reason: string;
  range: { fromBlock: number; toBlock: number };
  sources: string[];
  events: OperatorEvent[];
  latestEnd?: number;
  holderChanges: {
    from: Address;
    to: Address;
    block: number;
    txHash: Hex32;
  }[];
}

export interface FirstEdit {
  txHash: Hex32;
  block: number;
  from: Address;
  files: string[];
}

export type Outcome =
  | 'fully-handed-over'
  | 'handed-over-with-limitations'
  | 'transferred-pending-first-edit'
  | 'not-completed';

export interface Certificate {
  dealId: bigint;
  outcome: Outcome;
  limitations: { code: string; text: string; consequence: string }[];
  settlement?: {
    txHash: Hex32;
    block: number;
    nftTransferLog: number;
    usdcTransferLogs: number[];
  };
  ledger: LedgerResult;
  firstEdit?: FirstEdit;
  report: VerificationReport;
  generatedAt: number;
  appBuild: string;
}

export interface ManifestFile {
  path: string;
  role: 'page' | 'style' | 'script' | 'image' | 'font' | 'data' | 'other';
  bytes: number;
  contentType: string;
  sha256: Hex32;
}

export interface ManifestEditable {
  id: string;
  file: string;
  kind: 'text' | 'link' | 'image';
  label: string;
  maxLength?: number;
}

export interface Manifest {
  schema: 'seisin.manifest.v1';
  site: {
    name: string;
    description?: string;
    entry: string;
    language: string;
  };
  files: ManifestFile[];
  editable: ManifestEditable[];
  dependencies: {
    external: [];
    backend: false;
    externalLinks?: string[];
  };
  handover: {
    notes: string;
  };
}
