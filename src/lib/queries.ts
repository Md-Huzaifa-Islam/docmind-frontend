'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { isProcessing } from './format';
import type {
  Analytics,
  ChunkView,
  CompareResponse,
  ConversationDetail,
  ConversationSummary,
  DocumentRow,
  DriveFolder,
  DriveStatus,
  EvalRun,
  EvalRunDetail,
  EvalSetDetail,
  EvalSetSummary,
  KnowledgeBase,
} from './types';

export const qk = {
  kbs: ['kbs'] as const,
  kb: (id: string) => ['kb', id] as const,
  documents: (kbId: string) => ['documents', kbId] as const,
  drive: (kbId: string) => ['drive', kbId] as const,
  driveFolder: (kbId: string, parent: string) => ['drive-folder', kbId, parent] as const,
  conversations: (kbId: string) => ['conversations', kbId] as const,
  conversation: (id: string) => ['conversation', id] as const,
  chunk: (id: string) => ['chunk', id] as const,
  suggestions: (kbId: string) => ['suggestions', kbId] as const,
  evalSets: (kbId: string) => ['eval-sets', kbId] as const,
  evalSet: (id: string) => ['eval-set', id] as const,
  evalRuns: (setId: string) => ['eval-runs', setId] as const,
  evalRun: (id: string) => ['eval-run', id] as const,
  compare: (a: string, b: string) => ['compare', a, b] as const,
  analytics: (kbId: string, days: number) => ['analytics', kbId, days] as const,
};

export const useKbs = () =>
  useQuery({ queryKey: qk.kbs, queryFn: () => api<KnowledgeBase[]>('/kbs') });

export const useKb = (id: string) =>
  useQuery({ queryKey: qk.kb(id), queryFn: () => api<KnowledgeBase>(`/kbs/${id}`) });

/** Polls every 1.5 s while any document is still in the pipeline. */
export const useDocuments = (kbId: string) =>
  useQuery({
    queryKey: qk.documents(kbId),
    queryFn: () => api<DocumentRow[]>(`/kbs/${kbId}/documents`),
    refetchInterval: (q) => (q.state.data?.some((d) => isProcessing(d.status)) ? 1500 : false),
  });

export const useConversations = (kbId: string) =>
  useQuery({
    queryKey: qk.conversations(kbId),
    queryFn: () => api<ConversationSummary[]>('/conversations', { query: { kbId } }),
  });

export const useConversation = (id: string | null) =>
  useQuery({
    queryKey: qk.conversation(id ?? 'none'),
    queryFn: () => api<ConversationDetail>(`/conversations/${id}`),
    enabled: !!id,
  });

export const useChunk = (id: string | null, publicKey?: string) =>
  useQuery({
    queryKey: qk.chunk(id ?? 'none'),
    queryFn: () =>
      api<ChunkView>(publicKey ? `/public/${publicKey}/chunks/${id}` : `/chunks/${id}`),
    enabled: !!id,
    retry: false,
    staleTime: 5 * 60_000,
  });

export const useSuggestions = (kbId: string) =>
  useQuery({
    queryKey: qk.suggestions(kbId),
    queryFn: () => api<{ questions: string[] }>(`/kbs/${kbId}/suggestions`),
    staleTime: 10 * 60_000,
  });

export const useEvalSets = (kbId: string) =>
  useQuery({
    queryKey: qk.evalSets(kbId),
    queryFn: () => api<EvalSetSummary[]>(`/kbs/${kbId}/eval-sets`),
  });

export const useEvalSet = (id: string | null) =>
  useQuery({
    queryKey: qk.evalSet(id ?? 'none'),
    queryFn: () => api<EvalSetDetail>(`/eval-sets/${id}`),
    enabled: !!id,
  });

/** Polls while a run is queued or running. */
export const useEvalRuns = (setId: string | null) =>
  useQuery({
    queryKey: qk.evalRuns(setId ?? 'none'),
    queryFn: () => api<EvalRun[]>(`/eval-sets/${setId}/runs`),
    enabled: !!setId,
    refetchInterval: (q) =>
      q.state.data?.some((r) => r.status === 'QUEUED' || r.status === 'RUNNING') ? 1500 : false,
  });

export const useEvalRun = (id: string) =>
  useQuery({
    queryKey: qk.evalRun(id),
    queryFn: () => api<EvalRunDetail>(`/eval-runs/${id}`),
    refetchInterval: (q) =>
      q.state.data && ['QUEUED', 'RUNNING'].includes(q.state.data.status) ? 1500 : false,
  });

export const useCompare = (a: string | null, b: string | null) =>
  useQuery({
    queryKey: qk.compare(a ?? '', b ?? ''),
    queryFn: () => api<CompareResponse>('/eval-runs/compare', { query: { a, b } }),
    enabled: !!a && !!b,
  });

export const useAnalytics = (kbId: string, days: number) =>
  useQuery({
    queryKey: qk.analytics(kbId, days),
    queryFn: () => api<Analytics>(`/kbs/${kbId}/analytics`, { query: { days } }),
  });

/** Polls every 2 s while a synced folder is waiting for or running a sync. */
export const useDrive = (kbId: string) =>
  useQuery({
    queryKey: qk.drive(kbId),
    queryFn: () => api<DriveStatus>(`/kbs/${kbId}/drive`),
    refetchInterval: (q) =>
      q.state.data?.roots.some((r) => r.status === 'pending' || r.status === 'syncing')
        ? 2000
        : false,
  });

export const useDriveFolder = (kbId: string, parent: string, enabled: boolean) =>
  useQuery({
    queryKey: qk.driveFolder(kbId, parent),
    queryFn: () => api<DriveFolder>(`/kbs/${kbId}/drive/folders`, { query: { parent } }),
    enabled,
    retry: false,
  });
