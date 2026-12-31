'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Library, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/shell/app-shell';
import { useDriveFlagToast } from '@/components/sources/drive-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { qk, useKbs } from '@/lib/queries';
import type { KnowledgeBase } from '@/lib/types';

function CreateKb() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const qc = useQueryClient();
  const router = useRouter();
  const create = useMutation({
    mutationFn: () => api<KnowledgeBase>('/kbs', { body: { name, description } }),
    onSuccess: (kb) => {
      void qc.invalidateQueries({ queryKey: qk.kbs });
      setOpen(false);
      router.push(`/kbs/${kb.id}/sources`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> New knowledge base
        </Button>
      </DialogTrigger>
      <DialogContent
        title="New knowledge base"
        description="A knowledge base holds the documents one assistant answers from."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="kb-name">Name</Label>
            <Input
              id="kb-name"
              required
              maxLength={200}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Customer help center"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kb-desc">Description (optional)</Label>
            <Textarea
              id="kb-desc"
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={create.isPending}>
              Create
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function KnowledgeBasesPage() {
  useDriveFlagToast();
  const kbs = useKbs();
  const { isAdmin } = useAuth();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Knowledge bases"
        description="Each knowledge base has its own documents, assistant settings, evals and widget."
        actions={isAdmin && <CreateKb />}
      />
      {kbs.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : !kbs.data?.length ? (
        <EmptyState
          icon={Library}
          title="No knowledge bases yet"
          description="Create one, then upload PDFs, Word files, markdown or web pages."
          action={isAdmin && <CreateKb />}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {kbs.data.map((kb) => (
            <li key={kb.id}>
              <Link
                href={`/kbs/${kb.id}/chat`}
                className="block rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Card className="h-full p-5 transition-colors hover:border-primary/40 hover:bg-accent/40">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <BookOpen className="size-5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold">{kb.name}</h2>
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                        {kb.description || 'No description'}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">Documents</dt>
                      <dd className="font-medium tabular-nums">{kb.documentCount}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Ready</dt>
                      <dd className="font-medium tabular-nums">{kb.readyCount}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Chunks</dt>
                      <dd className="font-medium tabular-nums">{kb.chunkCount}</dd>
                    </div>
                  </dl>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
