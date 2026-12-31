import type { DriveReport, DriveRoot } from './types';

/** One line for a synced folder's last sync, e.g. "3 added · 1 updated · 2 skipped". */
export function reportSummary(report: Partial<DriveReport>): string {
  const parts: string[] = [];
  const n = (k: 'added' | 'updated' | 'removed' | 'unchanged') => report[k] ?? 0;
  if (n('added')) parts.push(`${n('added')} added`);
  if (n('updated')) parts.push(`${n('updated')} updated`);
  if (n('removed')) parts.push(`${n('removed')} removed`);
  if (n('unchanged')) parts.push(`${n('unchanged')} unchanged`);
  if (report.skipped?.length) parts.push(`${report.skipped.length} skipped`);
  if (report.errors?.length)
    parts.push(`${report.errors.length} error${report.errors.length === 1 ? '' : 's'}`);
  return parts.length ? parts.join(' · ') : 'No files yet';
}

export function rootStatusLabel(root: DriveRoot): string {
  switch (root.status) {
    case 'pending':
      return 'Waiting to sync';
    case 'syncing':
      return 'Syncing…';
    case 'error':
      return 'Sync failed';
    default:
      return 'Synced';
  }
}

/** True while any folder still has a sync to finish. */
export const isSyncing = (roots: DriveRoot[]) =>
  roots.some((r) => r.status === 'pending' || r.status === 'syncing');

/** Reads and clears the `?drive=` flag the OAuth callback adds to the URL. */
export function readDriveFlag(
  search: string,
): { kind: 'connected' | 'error'; message: string } | null {
  const q = new URLSearchParams(search);
  const flag = q.get('drive');
  if (flag === 'connected') return { kind: 'connected', message: 'Google Drive connected' };
  if (flag === 'error')
    return { kind: 'error', message: q.get('message') || 'Google Drive could not be connected' };
  return null;
}
