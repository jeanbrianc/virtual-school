import { expect, test, type Page } from 'playwright/test';
import { APP, enterSchool, talkTo } from './helpers';

test.use({ actionTimeout: 30_000 });

// Every browser context is disposable local CI data. Keep review screenshots visibly synthetic.
test.beforeEach(async ({ page }) => {
  await page.goto(`${APP}#/`);
  await expect(page.getByTestId('enter-izzy')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('izzys-classroom');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(['children', 'parents', 'households'], 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
        for (const name of ['children', 'parents', 'households']) {
          const store = transaction.objectStore(name);
          const request = store.getAll();
          request.onsuccess = () => {
            for (const row of request.result) {
              if (name === 'children') {
                delete row.birthDate;
                row.name = row.status === 'active' ? 'Sample' : 'Sample sibling';
                row.isDemo = true;
              } else if (name === 'parents') row.displayName = 'Sample parent';
              else row.name = 'Synthetic globe fixture';
              store.put(row);
            }
          };
        }
      });
    } finally {
      db.close();
    }
  });
  // IndexedDB writes bypass React's live-query cache; force a document reload.
  await page.reload();
  await expect(page.getByTestId('enter-sample')).toBeVisible();
});

async function openGlobe(page: Page) {
  await talkTo(page, 'globe');
  const explore = page.getByRole('button', { name: 'Explore with Nova', exact: false });
  const shapes = page.getByRole('group', { name: 'Three state shapes', exact: true });
  await expect(explore.or(shapes)).toBeVisible();
  if (await explore.isVisible()) await explore.click();
  await expect(shapes).toBeVisible();
}
async function records(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('izzys-classroom');
      r.onsuccess = () => resolve(r.result);
    });
    try {
      return await new Promise<import('../../src/domain/types').LessonAttempt[]>((resolve) => {
        const r = db.transaction('lessonAttempts').objectStore('lessonAttempts').getAll();
        r.onsuccess = () => resolve(r.result);
      });
    } finally {
      db.close();
    }
  });
}
test('five offline rounds retain retries, hint and skipped outcomes under Nova after reload', async ({ page, context }) => {
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  await openGlobe(page);
  await page.getByRole('button', { name: 'Choose another level or map', exact: true }).click();
  await page.getByRole('button', { name: 'Whole US map · Level 2', exact: false }).click();
  await context.setOffline(true);
  await page.getByLabel('Pick a place on the map').selectOption('Ohio');
  await expect(page.getByTestId('dialogue-line')).toContainText('That’s Ohio');
  await page.getByRole('button', { name: 'Show me a hint', exact: false }).click();
  await page.getByRole('button', { name: 'Michigan', exact: true }).press('Enter');
  await expect(page.getByTestId('dialogue-line')).toContainText('Yes!');
  const next = page.getByRole('button', { name: 'Next place!', exact: false });
  await expect(page.locator('.dialogue-line-reveal')).toContainText('Yes!');
  // Sample the geometry at two points in a typewriter reveal without relying on animation timing.
  const revealMovement = await next.evaluate((button) => {
    const reveal = button.closest('[role="dialog"]')?.querySelector('.dialogue-line-reveal');
    if (!reveal?.firstChild) throw new Error('Expected the visible dialogue line');
    const text = reveal.firstChild;
    const before = button.getBoundingClientRect().y;
    const fullText = text.nodeValue;
    try {
      text.nodeValue = '';
      return Math.abs(before - button.getBoundingClientRect().y);
    } finally {
      text.nodeValue = fullText;
    }
  });
  expect(revealMovement).toBeLessThan(1);
  await next.click();
  await page.getByRole('button', { name: 'Skip this place', exact: false }).click();
  await expect(page.getByTestId('dialogue-line')).toContainText('We skipped');
  await page.getByRole('button', { name: 'Next place!', exact: false }).click();
  for (let i = 2; i < 5; i++) {
    const line = await page.getByTestId('dialogue-line').locator('.sr-only').textContent();
    const target = /Can you find (.*?)\?/.exec(line!)![1]!;
    await page.getByLabel('Pick a place on the map').selectOption(target);
    await expect(page.getByTestId('dialogue-line')).toContainText('Yes!');
    await page.getByRole('button', { name: i === 4 ? 'Finish exploring!' : 'Next place!', exact: false }).click();
  }
  const saved = (await records(page)).filter((r) => r.lessonId === 'globe-states');
  expect(saved).toHaveLength(1);
  expect(saved[0]!.teacherId).toBe('nova');
  expect(saved[0]!.complete).toBe(true);
  expect(saved[0]!.problems.map((p) => p.outcome)).toEqual(['supported', 'skipped', 'independent', 'independent', 'independent']);
  await context.setOffline(false);
  await page.reload();
  expect((await records(page)).filter((r) => r.lessonId === 'globe-states')).toEqual(saved);
});
test('phone portrait and narrow landscape offer countries, cancel/reopen and no save from exposure', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  await openGlobe(page);
  await page.getByRole('button', { name: 'Choose another level or map', exact: true }).click();
  await page.getByRole('button', { name: 'World countries', exact: false }).click();
  await expect(page.getByLabel('Pick a place on the map')).toBeVisible();
  expect(await page.getByLabel('Pick a place on the map').locator('option').count()).toBe(12);
  await page.getByTestId('dialogue-close').click();
  expect(await records(page)).toHaveLength(0);
  await page.setViewportSize({ width: 667, height: 375 });
  await openGlobe(page);
  await page.getByRole('button', { name: 'Choose another level or map', exact: true }).click();
  await page.getByRole('button', { name: 'Whole US map · Level 2', exact: false }).click();
  await expect(page.getByLabel('Pick a place on the map')).toBeVisible();
  await page.getByTestId('dialogue-close').click();
  expect(await records(page)).toHaveLength(0);
});

test('two live tabs save a synthetic globe session once', async ({ page, context }) => {
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  const other = await context.newPage();
  await enterSchool(other, 'sample');
  const run = {
    id: 'synthetic-globe-race',
    lessonId: 'globe-states' as const,
    startedAt: '2026-01-01T00:00:00.000Z',
    complete: true,
    problems: ['Michigan', 'Ohio', 'Alabama', 'Alaska', 'Hawaii'].map((name, i) => ({
      problemId: `round-${i}`,
      skillId: 'geography.states',
      tier: 0,
      prompt: `Find ${name}`,
      responses: [name],
      scaffolds: [],
      outcome: 'independent' as const,
    })),
  };
  await Promise.all(
    [page, other].map((tab) =>
      tab.evaluate(async (input) => {
        await window.__izzy!.savePractice(input);
      }, run),
    ),
  );
  expect((await records(page)).filter((r) => r.id === run.id)).toHaveLength(1);
  await page.reload();
  expect((await records(page)).filter((r) => r.id === run.id)).toHaveLength(1);
  await other.close();
});

test('beginner state shapes fit phone sizes and preserve supported, skipped and independent rounds', async ({ page, context, isMobile }, testInfo) => {
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  await openGlobe(page);
  const choices = page.getByRole('group', { name: 'Three state shapes', exact: true }).locator('button');
  await expect(choices).toHaveCount(3);
  await expect(page.getByTestId('dialogue-line')).toContainText('Which state is Florida?');
  await expect(page.getByLabel('Pick a place on the map')).toHaveCount(0);
  for (const viewport of [
    { width: 320, height: 740 },
    { width: 375, height: 812 },
    { width: 412, height: 915 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await choices.first().scrollIntoViewIfNeeded();
    for (let i = 0; i < 3; i++) {
      const box = await choices.nth(i).boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(100);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`state-shapes-${viewport.width}x${viewport.height}.png`) });
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await context.setOffline(true);
  const wrongName = await choices.evaluateAll((buttons) =>
    buttons.find((button) => button.getAttribute('data-state') !== 'Florida')!.getAttribute('data-state'),
  );
  const tap = async (name: string) => {
    const button = page.locator(`.geography-shape-choice[data-state="${name}"]`);
    if (isMobile) await button.tap();
    else await button.press('Enter');
  };
  await tap(wrongName!);
  await expect(page.getByTestId('dialogue-line')).toContainText('Let’s look for Florida together');
  await page.getByRole('button', { name: 'Show state names for help', exact: true }).click();
  await tap('Florida');
  await expect(page.getByTestId('dialogue-line')).toContainText('Yes!');
  await page.getByRole('button', { name: 'Next place!', exact: false }).click();
  await page.getByRole('button', { name: 'Skip this place', exact: false }).click();
  await expect(page.getByTestId('dialogue-line')).toContainText('We skipped');
  await page.getByRole('button', { name: 'Next place!', exact: false }).click();
  for (let i = 2; i < 5; i++) {
    const line = await page.getByTestId('dialogue-line').locator('.sr-only').textContent();
    await tap(/Which state is (.*?)\?/.exec(line!)![1]!);
    await expect(page.getByTestId('dialogue-line')).toContainText('Yes!');
    await page.getByRole('button', { name: i === 4 ? 'Finish exploring!' : 'Next place!', exact: false }).click();
  }
  const saved = (await records(page)).filter((record) => record.lessonId === 'globe-states');
  expect(saved).toHaveLength(1);
  expect(saved[0]!.complete).toBe(true);
  expect(saved[0]!.problems.every((problem) => problem.skillId === 'geography.state-shapes')).toBe(true);
  expect(saved[0]!.problems.map((problem) => problem.outcome)).toEqual(['supported', 'skipped', 'independent', 'independent', 'independent']);
  expect(saved[0]!.summary).toContain('three choices');
  await context.setOffline(false);
  await page.reload();
  expect((await records(page)).filter((record) => record.lessonId === 'globe-states')).toEqual(saved);
});

test('whole US map fits laptop and phone frames with both insets and no map scrolling', async ({ page }, testInfo) => {
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  await openGlobe(page);
  await page.getByRole('button', { name: 'Choose another level or map', exact: true }).click();
  await page.getByRole('button', { name: 'Whole US map · Level 2', exact: false }).click();
  const map = page.getByRole('group', { name: 'United States map, Alaska and Hawaii shown as insets', exact: true });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 1100, height: 620 },
    { width: 375, height: 812 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    if (viewport.width < 700) await map.scrollIntoViewIfNeeded();
    const bounds = await map.evaluate((svg) => {
      const frame = svg.parentElement!;
      const mapBox = svg.getBoundingClientRect();
      const dialog = svg.closest('.dialogue')!;
      const dialogBox = dialog.getBoundingClientRect();
      return {
        scrollWidth: frame.scrollWidth,
        clientWidth: frame.clientWidth,
        scrollHeight: frame.scrollHeight,
        clientHeight: frame.clientHeight,
        map: { top: mapBox.top, bottom: mapBox.bottom, left: mapBox.left, right: mapBox.right },
        dialog: { top: dialogBox.top, bottom: dialogBox.bottom },
        states: [...svg.querySelectorAll('path')].map((path) => {
          const box = path.getBoundingClientRect();
          return { name: path.getAttribute('aria-label'), top: box.top, bottom: box.bottom, left: box.left, right: box.right };
        }),
      };
    });
    expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.clientWidth);
    expect(bounds.scrollHeight).toBeLessThanOrEqual(bounds.clientHeight);
    expect(bounds.states).toHaveLength(50);
    for (const state of bounds.states) {
      expect(state.left, state.name!).toBeGreaterThanOrEqual(bounds.map.left);
      expect(state.right, state.name!).toBeLessThanOrEqual(bounds.map.right);
      expect(state.top, state.name!).toBeGreaterThanOrEqual(bounds.map.top);
      expect(state.bottom, state.name!).toBeLessThanOrEqual(bounds.map.bottom);
    }
    expect(bounds.map.top).toBeGreaterThanOrEqual(Math.max(0, bounds.dialog.top));
    expect(bounds.map.bottom).toBeLessThanOrEqual(Math.min(viewport.height, bounds.dialog.bottom));
    await page.screenshot({ path: testInfo.outputPath(`whole-us-${viewport.width}x${viewport.height}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: 'Michigan', exact: true }).press('Enter');
  await expect(page.getByTestId('dialogue-line')).toContainText('Yes!');
  await page.getByTestId('dialogue-close').click();
  await openGlobe(page);
  await expect(page.getByRole('group', { name: 'Three state shapes', exact: true })).toBeVisible();
});
