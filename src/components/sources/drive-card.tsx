'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  FolderSync,
  Loader2,
  RefreshCw,
  Trash2,
  Unplug,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { isSyncing, readDriveFlag, reportSummary, rootStatusLabel } from '@/lib/drive';
import { qk, useDrive, useDriveFolder } from '@/lib/queries';
import type { DriveConnectResult, DriveRoot, DriveStatus } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

/** Shows the result of the Google sign-in that the OAuth callback redirected back from. */
export function useDriveFlagToast() {
  useEffect(() => {
    const flag = readDriveFlag(window.location.search);
    if (!flag) return;
    if (flag.kind === 'connected') toast.success(flag.message);
    else toast.error(flag.message);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
}

function useRefresh(kbId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.drive(kbId) });
    void qc.invalidateQueries({ queryKey: qk.documents(kbId) });
    void qc.invalidateQueries({ queryKey: qk.kbs });
  };
}

/** Browse Drive folder by folder and pick one to sync. */
function FolderPicker({
  kbId,
  open,
  onOpenChange,
}: {
  kbId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [path, setPath] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'My Drive' },
  ]);
  const current = path[path.length - 1]!;
  const folder = useDriveFolder(kbId, current.id, open);
  const refresh = useRefresh(kbId);
  const add = useMutation({
    mutationFn: (folderId: string) =>
      api<DriveStatus>(`/kbs/${kbId}/drive/roots`, { body: { folderId } }),
    onSuccess: (_, folderId) => {
      const name = folder.data?.items.find((i) => i.id === folderId)?.name ?? current.name;
      toast.success(`Syncing “${name}”`);
      refresh();
      onOpenChange(false);
      setPath([{ id: 'root', name: 'My Drive' }]);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const folders = folder.data?.items.filter((i) => i.isFolder) ?? [];
  const files = folder.data?.items.filter((i) => !i.isFolder) ?? [];
  const supported = files.filter((f) => f.supported).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Choose a folder to sync"
        description="Everything in the folder and its subfolders is indexed and kept in sync."
        className="max-w-xl"
      >
        <nav aria-label="Folder path" className="mb-3 flex flex-wrap items-center gap-1 text-sm">
          {path.map((p, i) => (
            <span key={p.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />}
              <button
                type="button"
                className={cn(
                  'rounded px-1 hover:bg-accent',
                  i === path.length - 1 ? 'font-medium' : 'text-muted-foreground',
                )}
                onClick={() => setPath(path.slice(0, i + 1))}
                disabled={i === path.length - 1}
              >
                {p.name}
              </button>
            </span>
          ))}
        </nav>
        <div
          className="max-h-80 min-h-40 overflow-y-auto rounded-lg border"
          data-testid="drive-picker"
        >
          {folder.isPending ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          ) : folder.isError ? (
            <p className="p-4 text-sm text-destructive">{errorMessage(folder.error)}</p>
          ) : folders.length + files.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">This folder is empty.</p>
          ) : (
            <ul className="divide-y text-sm">
              {folders.map((f) => (
                <li key={f.id} className="flex items-center gap-2 px-3 py-2">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline"
                    onClick={() => setPath([...path, { id: f.id, name: f.name }])}
                    aria-label={`Open folder ${f.name}`}
                  >
                    <Folder className="size-4 shrink-0 text-primary" aria-hidden />
                    <span className="truncate">{f.name}</span>
                  </button>
                  {f.synced ? (
                    <Badge variant="success">Synced</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => add.mutate(f.id)}
                      loading={add.isPending && add.variables === f.id}
                      aria-label={`Sync folder ${f.name}`}
                    >
                      Sync
                    </Button>
                  )}
                </li>
              ))}
              {files.map((f) => (
                <li
                  key={f.id}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2',
                    !f.supported && 'text-muted-foreground',
                  )}
                >
                  <FileText className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  {!f.supported && (
                    <span className="shrink-0 text-xs" title={f.reason ?? undefined}>
                      {f.reason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {current.id === 'root'
              ? 'Open a folder, or sync one from the list.'
              : `${supported} supported file${supported === 1 ? '' : 's'} here, plus subfolders`}
          </p>
          {current.id !== 'root' && (
            <Button
              onClick={() => add.mutate(current.id)}
              loading={add.isPending && add.variables === current.id}
              disabled={folder.data?.items.length === undefined}
            >
              <FolderPlus /> Sync “{current.name}”
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RootRow({ kbId, root }: { kbId: string; root: DriveRoot }) {
  const refresh = useRefresh(kbId);
  const [open, setOpen] = useState(false);
  const skipped = root.report.skipped ?? [];
  const errors = root.report.errors ?? [];
  return (
    <li className="py-3" data-testid="drive-root">
      <div className="flex items-start gap-3">
        <FolderSync className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-medium">{root.name}</p>
            <Badge
              variant={
                root.status === 'error'
                  ? 'destructive'
                  : root.status === 'synced'
                    ? 'success'
                    : 'default'
              }
            >
              {(root.status === 'pending' || root.status === 'syncing') && (
                <Loader2 className="size-3 animate-spin" aria-hidden />
              )}
              {rootStatusLabel(root)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {root.documentCount} document{root.documentCount === 1 ? '' : 's'} ·{' '}
            {reportSummary(root.report)}
            {root.lastSyncedAt ? ` · ${formatDateTime(root.lastSyncedAt)}` : ''}
          </p>
          {(skipped.length > 0 || errors.length > 0) && (
            <button
              type="button"
              className="mt-1 text-xs text-primary hover:underline"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
            >
              {open ? 'Hide details' : 'Why were files skipped?'}
            </button>
          )}
          {open && (
            <ul className="mt-2 space-y-1 text-xs" aria-label={`Skipped files in ${root.name}`}>
              {errors.map((e) => (
                <li key={`e-${e.name}`} className="text-destructive">
                  <span className="font-medium">{e.name}</span>: {e.error}
                </li>
              ))}
              {skipped.map((s) => (
                <li key={`s-${s.name}`} className="text-muted-foreground">
                  <span className="font-medium text-foreground">{s.name}</span>: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
        <ConfirmDialog
          title={`Stop syncing “${root.name}”?`}
          description={`The ${root.documentCount} document${root.documentCount === 1 ? '' : 's'} from this folder are removed from the knowledge base. Nothing is changed in Google Drive.`}
          confirmLabel="Stop syncing"
          onConfirm={async () => {
            await api(`/kbs/${kbId}/drive/roots/${root.id}`, { method: 'DELETE' });
            toast.success(`Stopped syncing “${root.name}”`);
            refresh();
          }}
          trigger={
            <Button size="icon" variant="ghost" aria-label={`Stop syncing ${root.name}`}>
              <Trash2 />
            </Button>
          }
        />
      </div>
    </li>
  );
}

/** Google Drive source: connect, pick folders, see each folder's last sync. */
export function DriveCard({ kbId }: { kbId: string }) {
  const drive = useDrive(kbId);
  const refresh = useRefresh(kbId);
  const [picking, setPicking] = useState(false);

  const connect = useMutation({
    mutationFn: () => api<DriveConnectResult>(`/kbs/${kbId}/drive/connect`, { method: 'POST' }),
    onSuccess: (r) => {
      if (r.redirectUrl) {
        window.location.assign(r.redirectUrl);
        return;
      }
      toast.success(`Connected ${r.accountEmail ?? 'Google Drive'}`);
      refresh();
      setPicking(true);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const sync = useMutation({
    mutationFn: () => api(`/kbs/${kbId}/drive/sync`, { method: 'POST' }),
    onSuccess: () => {
      toast.success('Sync started');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // When a sync finishes, show its documents.
  const busyNow = drive.data ? isSyncing(drive.data.roots) : false;
  const wasBusy = useRef(busyNow);
  const qc = useQueryClient();
  useEffect(() => {
    if (wasBusy.current && !busyNow) {
      void qc.invalidateQueries({ queryKey: qk.documents(kbId) });
      void qc.invalidateQueries({ queryKey: qk.kbs });
    }
    wasBusy.current = busyNow;
  }, [busyNow, kbId, qc]);

  if (drive.isPending) return <Skeleton className="h-28" />;
  if (drive.isError) return null;
  const d = drive.data;
  const busy = isSyncing(d.roots);

  return (
    <section
      aria-labelledby="drive-heading"
      className="mb-6 rounded-xl border p-5"
      data-testid="drive-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <FolderSync className="size-5" aria-hidden />
          </div>
          <div>
            <h2 id="drive-heading" className="font-semibold">
              Google Drive
            </h2>
            <p className="text-sm text-muted-foreground">
              {d.connected ? (
                <>
                  Connected as <span className="font-medium text-foreground">{d.accountEmail}</span>
                  {d.provider === 'mock' && ' (demo drive)'} · syncs every {d.syncMinutes} min
                  {d.lastSyncAt ? ` · last ${formatDateTime(d.lastSyncAt)}` : ''}
                </>
              ) : (
                'Sync folders from Google Drive. Edits are re-indexed and deleted files removed automatically.'
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!d.connected ? (
            <Button onClick={() => connect.mutate()} loading={connect.isPending}>
              <FolderSync /> Connect Google Drive
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setPicking(true)}>
                <FolderPlus /> Add folder
              </Button>
              <Button
                variant="outline"
                onClick={() => sync.mutate()}
                loading={sync.isPending}
                disabled={busy || d.roots.length === 0 || d.status === 'needs_reconnect'}
              >
                <RefreshCw className={cn(busy && 'animate-spin')} /> Sync now
              </Button>
              <ConfirmDialog
                title="Disconnect Google Drive?"
                description="DocMind's access is revoked and every document synced from Drive is removed from this knowledge base. Your files in Drive are not touched."
                confirmLabel="Disconnect"
                onConfirm={async () => {
                  await api(`/kbs/${kbId}/drive`, { method: 'DELETE' });
                  toast.success('Google Drive disconnected');
                  refresh();
                }}
                trigger={
                  <Button variant="ghost" size="icon" aria-label="Disconnect Google Drive">
                    <Unplug />
                  </Button>
                }
              />
            </>
          )}
        </div>
      </div>

      {d.status === 'needs_reconnect' && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {d.error ?? 'Google Drive access stopped working.'} Synced documents stay searchable
            until you reconnect.
          </span>
          <Button size="sm" onClick={() => connect.mutate()} loading={connect.isPending}>
            Reconnect
          </Button>
        </div>
      )}

      {d.connected &&
        (d.roots.length ? (
          <ul className="mt-3 divide-y border-t">
            {d.roots.map((r) => (
              <RootRow key={r.id} kbId={kbId} root={r} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No folders yet. Add a folder to start syncing.
          </p>
        ))}

      {d.connected && <FolderPicker kbId={kbId} open={picking} onOpenChange={setPicking} />}
    </section>
  );
}
