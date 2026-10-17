'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUp,
  Bug,
  MessageSquarePlus,
  MessagesSquare,
  Pencil,
  Square,
  Trash2,
} from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, use, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AssistantMessage } from '@/components/chat/message';
import { SourceViewer } from '@/components/chat/source-viewer';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, apiStream, errorMessage } from '@/lib/api';
import { qk, useConversation, useConversations, useKb, useSuggestions } from '@/lib/queries';
import { readSse } from '@/lib/sse';
import type { ChatMessage, Citation, RetrievalDebug } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

const pending = (
  conversationId: string,
  role: ChatMessage['role'],
  content: string,
): ChatMessage => ({
  id: `pending-${role}-${Date.now()}`,
  conversationId,
  role,
  content,
  citations: [],
  confidence: null,
  confidenceLabel: null,
  refused: false,
  latencyMs: null,
  createdAt: new Date().toISOString(),
});

function useIsDesktop() {
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return desktop;
}

function ConversationList({
  kbId,
  activeId,
  onSelect,
}: {
  kbId: string;
  activeId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const convs = useConversations(kbId);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const rename = async (id: string) => {
    try {
      await api(`/conversations/${id}`, { method: 'PATCH', body: { title } });
      void qc.invalidateQueries({ queryKey: qk.conversations(kbId) });
    } catch (e) {
      toast.error(errorMessage(e));
    }
    setEditing(null);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-3">
        <Button variant="outline" className="w-full justify-start" onClick={() => onSelect(null)}>
          <MessageSquarePlus /> New chat
        </Button>
      </div>
      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {convs.isPending ? (
          <div className="space-y-2 px-1">
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
          </div>
        ) : !convs.data?.length ? (
          <p className="px-2 text-xs text-muted-foreground">No conversations yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {convs.data.map((c) => (
              <li key={c.id} className="group relative">
                {editing === c.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void rename(c.id);
                    }}
                  >
                    <Input
                      autoFocus
                      aria-label="Conversation title"
                      className="h-8 text-sm"
                      value={title}
                      maxLength={200}
                      onChange={(e) => setTitle(e.target.value)}
                      onBlur={() => void rename(c.id)}
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    aria-current={activeId === c.id ? 'true' : undefined}
                    className={cn(
                      'block w-full rounded-md px-2.5 py-1.5 pr-14 text-left text-sm hover:bg-accent',
                      activeId === c.id && 'bg-accent font-medium text-accent-foreground',
                    )}
                  >
                    <span className="block truncate">{c.title}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {formatDateTime(c.updatedAt)}
                    </span>
                  </button>
                )}
                {editing !== c.id && (
                  <div className="absolute right-1 top-1.5 hidden gap-0.5 group-focus-within:flex group-hover:flex">
                    <button
                      type="button"
                      aria-label={`Rename ${c.title}`}
                      className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
                      onClick={() => {
                        setEditing(c.id);
                        setTitle(c.title);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <ConfirmDialog
                      title="Delete this conversation?"
                      description="Its messages and feedback are removed. Analytics will no longer count it."
                      confirmLabel="Delete"
                      onConfirm={async () => {
                        await api(`/conversations/${c.id}`, { method: 'DELETE' });
                        if (activeId === c.id) onSelect(null);
                        void qc.invalidateQueries({ queryKey: qk.conversations(kbId) });
                      }}
                      trigger={
                        <button
                          type="button"
                          aria-label={`Delete ${c.title}`}
                          className="rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      }
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}

function ChatInner({ kbId }: { kbId: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const qc = useQueryClient();
  const kb = useKb(kbId);
  const desktop = useIsDesktop();
  const [activeId, setActiveId] = useState<string | null>(search.get('c'));
  const conversation = useConversation(activeId);
  const suggestions = useSuggestions(kbId);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [source, setSource] = useState<Citation | null>(null);
  const [debug, setDebug] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  // The conversation whose history is already in `messages` (set when we create one by chatting).
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    try {
      setDebug(localStorage.getItem('dm-debug') === '1');
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Load history once per selected conversation; never overwrite a conversation being streamed.
  useEffect(() => {
    if (!activeId || loadedFor.current === activeId) return;
    if (conversation.data?.id === activeId) {
      loadedFor.current = activeId;
      setMessages(conversation.data.messages);
    }
  }, [activeId, conversation.data]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  /** Keeps ?c= in the URL without a Next navigation (no re-render mid-stream). */
  const syncUrl = useCallback(
    (id: string | null) =>
      window.history.replaceState(null, '', id ? `${pathname}?c=${id}` : pathname),
    [pathname],
  );

  const select = useCallback(
    (id: string | null) => {
      abort.current?.abort();
      setSource(null);
      loadedFor.current = null;
      setMessages([]);
      setActiveId(id);
      syncUrl(id);
    },
    [syncUrl],
  );

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || streamingId) return;
    setDraft('');
    const user = pending(activeId ?? '', 'user', question);
    const placeholder = pending(activeId ?? '', 'assistant', '');
    setMessages((m) => [...m, user, placeholder]);
    setStreamingId(placeholder.id);
    const controller = new AbortController();
    abort.current = controller;
    let conversationId = activeId;
    try {
      const res = await apiStream(
        `/kbs/${kbId}/chat`,
        { conversationId: activeId, message: question },
        controller.signal,
      );
      await readSse(res, ({ event, data }) => {
        const d = data as Record<string, unknown>;
        if (event === 'meta') {
          conversationId = d.conversationId as string;
          if (!activeId) {
            loadedFor.current = conversationId;
            setActiveId(conversationId);
            syncUrl(conversationId);
          }
        } else if (event === 'retrieval') {
          const dbg = { ...(d as RetrievalDebug), standaloneQuery: d.query as string };
          setMessages((m) =>
            m.map((x) => (x.id === placeholder.id ? { ...x, retrievalDebug: dbg } : x)),
          );
        } else if (event === 'delta') {
          setMessages((m) =>
            m.map((x) =>
              x.id === placeholder.id ? { ...x, content: x.content + (d.text as string) } : x,
            ),
          );
        } else if (event === 'done') {
          const final = d.message as ChatMessage;
          setMessages((m) =>
            m.map((x) =>
              x.id === placeholder.id
                ? final
                : x.id === user.id
                  ? { ...x, conversationId: final.conversationId }
                  : x,
            ),
          );
        } else if (event === 'error') {
          throw new Error((d.message as string) ?? 'Something went wrong');
        }
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        toast.error(errorMessage(e));
        setMessages((m) => m.filter((x) => x.id !== placeholder.id));
      }
    } finally {
      setStreamingId(null);
      abort.current = null;
      void qc.invalidateQueries({ queryKey: qk.conversations(kbId) });
      if (conversationId) void qc.invalidateQueries({ queryKey: qk.conversation(conversationId) });
    }
  };

  const viewer = source && (
    <SourceViewer key={source.chunkId} citation={source} onClose={() => setSource(null)} />
  );
  const empty = messages.length === 0 && !(activeId && conversation.isPending);

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 md:h-dvh">
      <aside className="hidden w-64 shrink-0 border-r xl:block">
        <ConversationList kbId={kbId} activeId={activeId} onSelect={select} />
      </aside>
      <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <MessagesSquare className="size-4 text-muted-foreground" aria-hidden />
          <h1 className="truncate font-semibold">
            {conversation.data?.title ?? (activeId ? '' : 'New chat')}
          </h1>
          <span className="truncate text-sm text-muted-foreground">· {kb.data?.name}</span>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" className="xl:hidden" onClick={() => select(null)}>
              <MessageSquarePlus /> New
            </Button>
            <Label
              htmlFor="debug"
              className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
            >
              <Bug className="size-3.5" aria-hidden /> Debug
            </Label>
            <Switch
              id="debug"
              checked={debug}
              onCheckedChange={(v) => {
                setDebug(v);
                try {
                  localStorage.setItem('dm-debug', v ? '1' : '0');
                } catch {
                  /* storage unavailable */
                }
              }}
            />
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
            {empty ? (
              <div className="py-10 text-center">
                <h2 className="text-xl font-semibold tracking-tight">
                  Ask {kb.data?.name ?? 'the docs'}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Answers come only from your documents, with citations you can click to check.
                </p>
                {!!suggestions.data?.questions.length && (
                  <ul
                    className="mx-auto mt-6 grid max-w-2xl gap-2 sm:grid-cols-2"
                    aria-label="Suggested questions"
                  >
                    {suggestions.data.questions.map((q) => (
                      <li key={q}>
                        <button
                          type="button"
                          onClick={() => void ask(q)}
                          className="h-full w-full rounded-lg border bg-card px-3 py-2.5 text-left text-sm hover:border-primary/40 hover:bg-accent/50"
                        >
                          {q}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : activeId && conversation.isPending && !messages.length ? (
              <div className="space-y-3">
                <Skeleton className="ml-auto h-10 w-2/3" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <p
                      className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2 text-[15px] text-primary-foreground"
                      data-testid="user-message"
                    >
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <AssistantMessage
                    key={m.id}
                    message={m}
                    streaming={m.id === streamingId}
                    debug={debug}
                    activeChunkId={source?.chunkId}
                    supportUrl={kb.data?.settings.supportUrl}
                    onOpen={setSource}
                  />
                ),
              )
            )}
            <div ref={bottom} />
          </div>
        </div>
        <form
          className="shrink-0 border-t bg-background px-4 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(draft);
          }}
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border bg-card p-2 shadow-xs focus-within:outline-2 focus-within:outline-ring">
            <Textarea
              aria-label="Your question"
              placeholder="Ask a question about your documents…"
              className="max-h-40 min-h-10 flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:outline-none"
              rows={1}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void ask(draft);
                }
              }}
            />
            {streamingId ? (
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Stop"
                onClick={() => abort.current?.abort()}
              >
                <Square />
              </Button>
            ) : (
              <Button type="submit" size="icon" aria-label="Send" disabled={!draft.trim()}>
                <ArrowUp />
              </Button>
            )}
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-[11px] text-muted-foreground">
            Enter to send · Shift+Enter for a new line
          </p>
        </form>
      </section>
      {desktop ? (
        source && <aside className="w-[420px] shrink-0 border-l">{viewer}</aside>
      ) : (
        <Dialog open={!!source} onOpenChange={(o) => !o && setSource(null)}>
          <DialogContent
            title="Source"
            className="flex h-[85dvh] flex-col p-0 [&>div:first-child]:sr-only"
          >
            {viewer}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <ChatInner kbId={id} />
    </Suspense>
  );
}
