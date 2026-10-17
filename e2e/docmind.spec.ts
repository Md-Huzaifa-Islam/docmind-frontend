import { expect, test, type Page } from '@playwright/test';

/**
 * Runs against a seeded stack (backend compose + `make seed`, frontend compose or `pnpm dev`).
 * Signs in with the seeded demo admin and works in the "Northwind Help Center" KB.
 */

const ADMIN = { email: 'admin@docmind.dev', password: 'Demo1234!' };

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/kbs$/);
}

async function demoKbId(page: Page): Promise<string> {
  const res = await page.request.get('/api/v1/kbs');
  expect(res.ok()).toBeTruthy();
  const kbs = (await res.json()) as { id: string; slug: string }[];
  const kb = kbs.find((k) => k.slug === 'demo');
  expect(kb, 'seeded demo KB').toBeTruthy();
  return kb!.id;
}

test('upload a document, ask about it, open the cited passage highlighted', async ({ page }) => {
  await signIn(page);
  const kbId = await demoKbId(page);
  const tag = Date.now().toString(36);
  const codename = `Bluefin${tag}`;
  const filename = `release-notes-${tag}.md`;
  const markdown = [
    '# Release Notes',
    '',
    '## Zephyr release',
    '',
    `The Zephyr release ships on 12 March and its internal codename is ${codename}.`,
    'It adds offline mode for the mobile apps.',
    '',
  ].join('\n');

  await page.goto(`/kbs/${kbId}/sources`);
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: filename, mimeType: 'text/markdown', buffer: Buffer.from(markdown) });
  const row = page.getByTestId('document-row').filter({ hasText: filename });
  await expect(row).toContainText('Ready', { timeout: 20_000 });

  try {
    await page.goto(`/kbs/${kbId}/chat`);
    await page
      .getByLabel('Your question')
      .fill('What is the internal codename of the Zephyr release?');
    await page.getByRole('button', { name: 'Send' }).click();

    const answer = page.getByTestId('assistant-message').last();
    await expect(answer).toContainText(codename, { timeout: 15_000 });
    const chip = answer.getByTestId('citation-chip').first();
    await expect(chip).toBeVisible();
    await chip.click();

    const viewer = page.getByTestId('source-viewer');
    await expect(viewer).toContainText('Release Notes > Zephyr release');
    const highlight = viewer.getByTestId('source-highlight');
    await expect(highlight).toContainText(`its internal codename is ${codename}`);
    await expect(highlight).toBeInViewport();
  } finally {
    // Leave the seeded KB as it was.
    const docs = (await (await page.request.get(`/api/v1/kbs/${kbId}/documents`)).json()) as {
      id: string;
      uri: string;
    }[];
    const doc = docs.find((d) => d.uri === filename);
    if (doc)
      await page.request.delete(`/api/v1/documents/${doc.id}`, {
        headers: { 'X-Requested-With': 'fetch' },
      });
  }
});

test('out-of-scope question gets the fallback, not a guess', async ({ page }) => {
  await signIn(page);
  const kbId = await demoKbId(page);
  await page.goto(`/kbs/${kbId}/chat`);
  await page.getByLabel('Your question').fill('What is the capital of France?');
  await page.getByRole('button', { name: 'Send' }).click();
  const fallback = page.getByTestId('fallback').last();
  await expect(fallback).toContainText("couldn't find this in the documentation", {
    timeout: 15_000,
  });
  await expect(
    page.getByTestId('assistant-message').last().getByTestId('citation-chip'),
  ).toHaveCount(0);
});

test('the widget answers with citations on the demo website', async ({ page }) => {
  await page.goto('/widget-demo');
  await page.getByRole('button', { name: 'Open help chat' }).click();
  const dialog = page.getByRole('dialog', { name: 'Northwind Help' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Your question').fill('Can I pay by bank transfer?');
  await dialog.getByRole('button', { name: 'Send' }).click();
  const chip = dialog.getByRole('button', { name: /^Source 1:/ });
  await expect(chip).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toContainText('ACH bank transfer');
  await chip.click();
  await expect(dialog.locator('mark')).toContainText('ACH bank transfer');
});

test('eval dashboard shows the seeded runs and metrics', async ({ page }) => {
  await signIn(page);
  const kbId = await demoKbId(page);
  await page.goto(`/kbs/${kbId}/evals`);
  await expect(page.getByTestId('run-row').first()).toBeVisible();
  await page
    .getByTestId('run-row')
    .filter({ hasText: 'default: top-k 6' })
    .getByRole('link')
    .click();
  await expect(page.getByTestId('metric-hitAtK')).toContainText('%');
  await expect(page.getByTestId('metric-refusalAccuracy')).toContainText('%');
  await expect(page.getByText('How much does the Team plan cost?')).toBeVisible();
});
