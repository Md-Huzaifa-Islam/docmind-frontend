'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { use, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AdminGate } from '@/components/auth/require-auth';
import { CopyButton } from '@/components/copy-button';
import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { TagInput } from '@/components/ui/tag-input';
import { api, ApiError, errorMessage } from '@/lib/api';
import { embedSnippet } from '@/lib/embed';
import { qk, useKb } from '@/lib/queries';
import type { KbSettings, KnowledgeBase } from '@/lib/types';

function escapeAttr(s: string) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** The widget rendered in an iframe with the unsaved theme, so edits are visible before saving. */
function WidgetPreview({ kbKey, theme }: { kbKey: string; theme: KbSettings['widgetTheme'] }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const [debounced, setDebounced] = useState(theme);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(theme), 400);
    return () => clearTimeout(t);
  }, [theme]);
  const doc = useMemo(
    () =>
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>` +
      `<body style="margin:0;height:100vh;background:#f1f5f9;font-family:system-ui,sans-serif">` +
      `<div style="padding:20px;color:#64748b;font-size:13px">Your website</div>` +
      `<script src="${origin}/widget.js" data-kb="${escapeAttr(kbKey)}" data-open="true" data-color="${escapeAttr(debounced.color)}" ` +
      `data-title="${escapeAttr(debounced.title)}" data-welcome="${escapeAttr(debounced.welcomeMessage)}"></script></body></html>`,
    [origin, kbKey, debounced],
  );
  if (!origin) return <Skeleton className="h-[520px]" />;
  return (
    <iframe
      title="Widget preview"
      srcDoc={doc}
      className="h-[520px] w-full rounded-lg border bg-muted"
      sandbox="allow-scripts allow-same-origin allow-popups"
    />
  );
}

function SettingsForm({ kb }: { kb: KnowledgeBase }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [name, setName] = useState(kb.name);
  const [description, setDescription] = useState(kb.description);
  const [s, setS] = useState<KbSettings>(kb.settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const set = <K extends keyof KbSettings>(k: K, v: KbSettings[K]) =>
    setS((prev) => ({ ...prev, [k]: v }));
  const setTheme = (k: keyof KbSettings['widgetTheme'], v: string) =>
    setS((prev) => ({ ...prev, widgetTheme: { ...prev.widgetTheme, [k]: v } }));

  const save = useMutation({
    mutationFn: async () => {
      await api(`/kbs/${kb.id}`, { method: 'PATCH', body: { name, description } });
      return api<KnowledgeBase>(`/kbs/${kb.id}/settings`, {
        method: 'PATCH',
        body: { ...s, supportUrl: s.supportUrl?.trim() || null },
      });
    },
    onSuccess: (updated) => {
      setErrors({});
      qc.setQueryData(qk.kb(kb.id), updated);
      void qc.invalidateQueries({ queryKey: qk.kbs });
      toast.success('Settings saved');
    },
    onError: (e) => {
      if (e instanceof ApiError) setErrors(e.fieldErrors);
      toast.error(errorMessage(e));
    },
  });
  const rotate = useMutation({
    mutationFn: () => api<KnowledgeBase>(`/kbs/${kb.id}/rotate-key`, { method: 'POST' }),
    onSuccess: (updated) => {
      qc.setQueryData(qk.kb(kb.id), updated);
      toast.success('New widget key issued. Update the snippet on your site.');
    },
  });
  const key = (qc.getQueryData<KnowledgeBase>(qk.kb(kb.id)) ?? kb).publicKey;
  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>;

  return (
    <form
      className="grid gap-6 xl:grid-cols-[1fr_380px]"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                required
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Retrieval</CardTitle>
            <CardDescription>
              How many passages the assistant reads, and when it refuses instead of guessing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="topK">Top-k passages</Label>
              <Input
                id="topK"
                type="number"
                min={1}
                max={20}
                value={s.topK}
                onChange={(e) => set('topK', Number(e.target.value))}
                aria-invalid={!!errors.topK}
              />
              {err('topK')}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="threshold">Refusal threshold</Label>
              <Input
                id="threshold"
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={s.threshold}
                onChange={(e) => set('threshold', Number(e.target.value))}
                aria-invalid={!!errors.threshold}
              />
              <p className="text-xs text-muted-foreground">
                Below this best similarity, the fallback is returned.
              </p>
              {err('threshold')}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hybrid">Hybrid search</Label>
              <div className="flex h-9 items-center gap-2">
                <Switch id="hybrid" checked={s.hybrid} onCheckedChange={(v) => set('hybrid', v)} />
                <span className="text-sm text-muted-foreground">
                  {s.hybrid ? 'Vector + full-text (RRF)' : 'Vector only'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fallback</CardTitle>
            <CardDescription>Shown when the documents don’t answer the question.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fallback">Fallback message</Label>
              <Textarea
                id="fallback"
                required
                maxLength={500}
                value={s.fallbackText}
                onChange={(e) => set('fallbackText', e.target.value)}
                aria-invalid={!!errors.fallbackText}
              />
              {err('fallbackText')}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="support">“Contact support” link (optional)</Label>
              <Input
                id="support"
                placeholder="https://… or mailto:…"
                value={s.supportUrl ?? ''}
                onChange={(e) => set('supportUrl', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Widget</CardTitle>
            <CardDescription>The chat bubble customers see on your website.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
              <div className="space-y-1.5">
                <Label htmlFor="color">Colour</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label="Pick colour"
                    value={s.widgetTheme.color}
                    onChange={(e) => setTheme('color', e.target.value)}
                    className="h-9 w-10 cursor-pointer rounded-md border bg-card p-1"
                  />
                  <Input
                    id="color"
                    value={s.widgetTheme.color}
                    onChange={(e) => setTheme('color', e.target.value)}
                    aria-invalid={!!errors['widgetTheme.color']}
                  />
                </div>
                {err('widgetTheme.color')}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wtitle">Title</Label>
                <Input
                  id="wtitle"
                  maxLength={60}
                  value={s.widgetTheme.title}
                  onChange={(e) => setTheme('title', e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="welcome">Welcome message</Label>
              <Textarea
                id="welcome"
                maxLength={300}
                value={s.widgetTheme.welcomeMessage}
                onChange={(e) => setTheme('welcomeMessage', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="origins">Allowed websites (optional)</Label>
              <TagInput
                id="origins"
                value={s.allowedOrigins}
                onChange={(v) => set('allowedOrigins', v)}
                placeholder="https://www.example.com — empty allows any site"
                transform={(x) => x.replace(/\/+$/, '')}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Embed snippet</Label>
              <div className="flex items-start gap-2">
                <code
                  className="block flex-1 overflow-x-auto whitespace-pre rounded-md border bg-muted px-3 py-2 text-xs"
                  data-testid="embed-snippet"
                >
                  {embedSnippet(origin, key)}
                </code>
                <CopyButton value={embedSnippet(origin, key)} />
              </div>
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <KeyRound className="size-3.5" aria-hidden /> Key <code>{key}</code>
                <ConfirmDialog
                  title="Rotate the widget key?"
                  description="Sites using the current snippet stop working until you update them with the new key."
                  confirmLabel="Rotate key"
                  onConfirm={() => rotate.mutateAsync()}
                  trigger={
                    <Button type="button" size="sm" variant="link" className="h-auto px-0 text-xs">
                      Rotate
                    </Button>
                  }
                />
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <ConfirmDialog
            title={`Delete “${kb.name}”?`}
            description="All documents, chunks, conversations, eval sets and runs of this knowledge base are permanently deleted, and its widget stops working."
            confirmLabel="Delete knowledge base"
            onConfirm={async () => {
              await api(`/kbs/${kb.id}`, { method: 'DELETE' });
              void qc.invalidateQueries({ queryKey: qk.kbs });
              router.push('/kbs');
            }}
            trigger={
              <Button type="button" variant="outline" className="text-destructive">
                <Trash2 /> Delete knowledge base
              </Button>
            }
          />
          <Button type="submit" loading={save.isPending}>
            Save changes
          </Button>
        </div>
      </div>
      <aside className="space-y-2 xl:sticky xl:top-6 xl:self-start">
        <p className="text-sm font-medium">Live preview</p>
        <WidgetPreview kbKey={key} theme={s.widgetTheme} />
        <p className="text-xs text-muted-foreground">
          Uses your unsaved theme and answers from this knowledge base.
        </p>
      </aside>
    </form>
  );
}

export default function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const kb = useKb(id);
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title="Settings"
          description="Retrieval, fallback behaviour and the embeddable widget."
        />
        {kb.data ? <SettingsForm key={kb.data.id} kb={kb.data} /> : <Skeleton className="h-96" />}
      </div>
    </AdminGate>
  );
}
