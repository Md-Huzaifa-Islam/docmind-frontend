/** API response shapes (camelCase JSON from the FastAPI backend). */

export type Role = 'ADMIN' | 'MEMBER';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  orgId: string;
  orgName: string;
}

export interface WidgetTheme {
  color: string;
  title: string;
  welcomeMessage: string;
}

export interface KbSettings {
  topK: number;
  threshold: number;
  hybrid: boolean;
  rerank: boolean;
  fallbackText: string;
  supportUrl: string | null;
  widgetTheme: WidgetTheme;
  allowedOrigins: string[];
}

export interface KnowledgeBase {
  id: string;
  name: string;
  slug: string;
  description: string;
  publicKey: string;
  settings: KbSettings;
  createdAt: string;
  documentCount: number;
  readyCount: number;
  chunkCount: number;
}

export type DocStatus =
  'QUEUED' | 'PARSING' | 'CLEANING' | 'CHUNKING' | 'EMBEDDING' | 'INDEXING' | 'READY' | 'FAILED';

export type SourceType = 'FILE' | 'URL' | 'DRIVE';

export interface DocumentRow {
  id: string;
  kbId: string;
  title: string;
  sourceType: SourceType;
  uri: string;
  mime: string;
  sizeBytes: number;
  status: DocStatus;
  failedStep: string | null;
  error: string | null;
  pageCount: number | null;
  chunkCount: number;
  timings: Record<string, number>;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
}

export interface UploadResult {
  document: DocumentRow | null;
  filename: string;
  outcome: 'created' | 'replaced' | 'skipped' | 'rejected';
  reason: string | null;
}

export interface Citation {
  marker: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  headingPath: string;
  pageNumber: number | null;
}

export interface RetrievedChunk {
  chunk_id: string;
  document_id: string;
  document_title: string;
  text: string;
  heading_path: string;
  page_number: number | null;
  similarity: number;
  vector_rank: number | null;
  fts_rank: number | null;
  fts_score: number | null;
  rrf_score: number;
  suspicious?: boolean;
}

export interface RetrievalDebug {
  standaloneQuery?: string;
  threshold?: number;
  topK?: number;
  hybrid?: boolean;
  bestSimilarity?: number;
  refusalReason?: string | null;
  provider?: string;
  promptVersion?: string;
  timingsMs?: Record<string, number>;
  chunks?: RetrievedChunk[];
  contextChunkIds?: string[];
  skippedForBudget?: string[];
  validation?: {
    removedMarkers: number[];
    droppedSentences: string[];
    sentences: number;
    citedSentences: number;
    coverage: number;
  };
  firstTokenMs?: number | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  confidence: number | null;
  confidenceLabel: 'High' | 'Medium' | 'Low' | null;
  refused: boolean;
  latencyMs: number | null;
  createdAt: string;
  feedback?: number | null;
  retrievalDebug?: RetrievalDebug;
}

export interface ConversationSummary {
  id: string;
  kbId: string;
  title: string;
  channel: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface ConversationDetail {
  id: string;
  kbId: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface ChunkView {
  id: string;
  documentId: string;
  documentTitle: string;
  sourceType: SourceType;
  uri: string;
  mime: string;
  fileUrl: string | null;
  pageNumber: number | null;
  pageCount: number | null;
  headingPath: string;
  text: string;
  context: {
    text: string;
    highlightStart: number;
    highlightEnd: number;
    truncatedBefore: boolean;
    truncatedAfter: boolean;
  };
}

export interface EvalMetrics {
  items: number;
  answerable: number;
  unanswerable: number;
  hitAtK: number | null;
  correctness: number | null;
  faithfulness: number | null;
  refusalAccuracy: number | null;
  falseRefusalRate: number | null;
  latencyP50Ms: number;
  latencyP95Ms: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface EvalConfig {
  topK: number;
  hybrid: boolean;
  threshold: number;
  llmProvider: string;
  llmModel: string;
  embeddingProvider: string;
  embeddingModel: string;
  promptVersion: string;
  judge: 'heuristic' | 'llm';
}

export type RunStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface EvalRun {
  id: string;
  setId: string;
  label: string;
  status: RunStatus;
  config: EvalConfig;
  metrics: Partial<EvalMetrics>;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface EvalItem {
  id: string;
  ordinal: number;
  question: string;
  expectedAnswer: string;
  expectedDocumentId: string | null;
  expectedDocumentTitle: string | null;
  answerable: boolean;
}

export interface EvalSetSummary {
  id: string;
  name: string;
  itemCount: number;
  answerableCount: number;
  createdAt: string;
  lastRun: EvalRun | null;
}

export interface EvalSetDetail {
  id: string;
  kbId: string;
  name: string;
  items: EvalItem[];
}

export interface EvalResult {
  id: string;
  item: EvalItem;
  answer: string;
  citations: Citation[];
  refused: boolean;
  hit: boolean | null;
  correctness: number | null;
  faithfulness: number | null;
  refusedCorrectly: boolean;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  retrievedChunkIds: string[];
  debug: {
    refusalReason?: string | null;
    bestSimilarity?: number;
    confidence?: number;
    confidenceLabel?: string;
    chunks?: RetrievedChunk[];
  };
}

export interface EvalRunDetail extends EvalRun {
  setName: string;
  kbId: string;
  results: EvalResult[];
}

export interface CompareItem {
  item: EvalItem;
  a: Pick<
    EvalResult,
    'answer' | 'refused' | 'hit' | 'correctness' | 'faithfulness' | 'latencyMs' | 'citations'
  >;
  b: Pick<
    EvalResult,
    'answer' | 'refused' | 'hit' | 'correctness' | 'faithfulness' | 'latencyMs' | 'citations'
  >;
  changed: boolean;
}

export interface CompareResponse {
  a: EvalRun;
  b: EvalRun;
  delta: Record<string, number | null>;
  items: CompareItem[];
}

export interface Analytics {
  days: number;
  totals: {
    questions: number;
    conversations: number;
    answered: number;
    refused: number;
    lowConfidence: number;
    answerRate: number | null;
    widgetShare: number | null;
    latencyP50Ms: number;
    latencyP95Ms: number;
    feedbackUp: number;
    feedbackDown: number;
    feedbackRatio: number | null;
  };
  questionsPerDay: { date: string; questions: number; refused: number; lowConfidence: number }[];
  contentGaps: {
    question: string;
    count: number;
    refused: boolean;
    reason: string | null;
    lastAsked: string;
  }[];
  topDocuments: { documentId: string; title: string; citations: number }[];
  recentNegativeFeedback: {
    messageId: string;
    question: string | null;
    answer: string;
    comment: string | null;
    createdAt: string;
  }[];
}

// ---------- Google Drive connector ----------

export interface DriveReport {
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  skipped: Array<{ name: string; reason: string }>;
  errors: Array<{ name: string; error: string }>;
}

export interface DriveRoot {
  id: string;
  folderId: string;
  name: string;
  status: 'pending' | 'syncing' | 'synced' | 'error';
  report: Partial<DriveReport>;
  documentCount: number;
  lastSyncedAt: string | null;
}

export interface DriveStatus {
  provider: 'mock' | 'google';
  connected: boolean;
  status: 'connected' | 'needs_reconnect' | null;
  accountEmail: string | null;
  error: string | null;
  lastSyncAt: string | null;
  syncMinutes: number;
  roots: DriveRoot[];
}

export interface DriveItem {
  id: string;
  name: string;
  isFolder: boolean;
  mime: string;
  supported: boolean;
  reason: string | null;
  synced: boolean;
}

export interface DriveFolder {
  folder: { id: string; name: string };
  items: DriveItem[];
}

export interface DriveConnectResult {
  connected: boolean;
  redirectUrl: string | null;
  accountEmail: string | null;
}
