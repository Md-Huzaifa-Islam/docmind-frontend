import { describe, expect, it } from 'vitest';
import { isSyncing, readDriveFlag, reportSummary, rootStatusLabel } from './drive';
import type { DriveRoot } from './types';

const root = (status: DriveRoot['status']): DriveRoot => ({
  id: 'r',
  folderId: 'f',
  name: 'Support',
  status,
  report: {},
  documentCount: 0,
  lastSyncedAt: null,
});

describe('drive helpers', () => {
  it('summarises a sync report', () => {
    expect(
      reportSummary({
        added: 3,
        updated: 1,
        removed: 0,
        unchanged: 2,
        skipped: [{ name: 'a.png', reason: 'Images' }],
        errors: [{ name: 'b', error: 'x' }],
      }),
    ).toBe('3 added · 1 updated · 2 unchanged · 1 skipped · 1 error');
    expect(reportSummary({})).toBe('No files yet');
  });

  it('labels root status and detects running syncs', () => {
    expect(rootStatusLabel(root('syncing'))).toBe('Syncing…');
    expect(rootStatusLabel(root('synced'))).toBe('Synced');
    expect(isSyncing([root('synced'), root('pending')])).toBe(true);
    expect(isSyncing([root('synced'), root('error')])).toBe(false);
  });

  it('reads the OAuth callback flag', () => {
    expect(readDriveFlag('?drive=connected')).toEqual({
      kind: 'connected',
      message: 'Google Drive connected',
    });
    expect(readDriveFlag('?drive=error&message=Access%20denied')).toEqual({
      kind: 'error',
      message: 'Access denied',
    });
    expect(readDriveFlag('?tab=x')).toBeNull();
  });
});
