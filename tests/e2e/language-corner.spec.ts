import { expect, test, type Page } from 'playwright/test';
import { enterSchool, talkTo, unlockParent } from './helpers';
import { useSyntheticHousehold } from './synthetic-household';

async function openCorner(page: Page) {
  await useSyntheticHousehold(page);
  await enterSchool(page, 'sample');
  await page.getByTestId('discover-ok').click();
  await talkTo(page, 'mira');
  await expect(page.getByRole('heading', { name: 'Language Corner', exact: true })).toBeVisible();
}

test('Mira opens camera-free ASL and keeps each starter language in its own short track', async ({ page, context, baseURL }) => {
  const external = new Set<string>();
  const origin = new URL(baseURL!).origin;
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) external.add(r.url());
  });
  await openCorner(page);
  await context.setOffline(true);
  await expect(page.getByRole('heading', { name: 'Make the letter L' })).toBeVisible();
  await page.getByRole('button', { name: 'I', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Make the letter I' })).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
  for (const [language, phrase] of [
    ['German', 'Hallo'],
    ['Mandarin Chinese', '你好'],
    ['French', 'Bonjour'],
    ['Spanish', 'Hola'],
  ] as const) {
    await page.getByRole('button', { name: language }).click();
    await expect(page.getByRole('heading', { name: phrase, exact: true })).toBeVisible();
  }
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next phrase' }).click();
  await page.getByRole('button', { name: 'Try a quick match' }).click();
  for (const meaning of ['Hello', 'Thank you', 'Goodbye', 'Please']) {
    await page.getByRole('button', { name: meaning, exact: true }).click();
    await expect(page.getByText('Nice match!')).toBeVisible();
    await page.getByRole('button', { name: meaning === 'Please' ? 'See how you did' : 'Next phrase' }).click();
  }
  await expect(page.getByText('4 of 4 meanings matched.', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('language-corner')).toHaveCount(0);
  expect(external.size).toBe(0);
});

test('on-device preview waits for grown-up and Start, then releases the fake feed when leaving', async ({ page, baseURL }) => {
  test.skip(process.env.LANGUAGE_CAMERA_PREVIEW !== '1', 'Optional local model artifacts are not part of the standard build.');
  await page.addInitScript(() => {
    const state = { requests: 0, stopped: 0, audio: false };
    Object.defineProperty(window, '__languageTestState', { get: () => state });
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async (options: MediaStreamConstraints) => {
        state.requests++;
        state.audio = Boolean(options.audio);
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 240;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#123456';
        const stream = canvas.captureStream(15);
        const track = stream.getVideoTracks()[0]!;
        const timer = setInterval(() => ctx.fillRect(0, 0, 320, 240), 70);
        const prior = track.stop.bind(track);
        track.stop = () => {
          clearInterval(timer);
          prior();
          state.stopped++;
        };
        return stream;
      },
    });
  });
  const cameraStates = () =>
    page.evaluate(() => (window as unknown as { __languageTestState: { requests: number; stopped: number; audio: boolean } }).__languageTestState);
  const external = new Set<string>();
  const origin = new URL(baseURL!).origin;
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) external.add(r.url());
  });
  await openCorner(page);
  await page.getByRole('button', { name: 'Camera practice with a grown-up' }).click();
  await expect(page.getByRole('dialog', { name: 'Grown-ups only' })).toBeVisible();
  expect(await cameraStates()).toEqual({ requests: 0, stopped: 0, audio: false });
  await unlockParent(page);
  expect(await cameraStates()).toEqual({ requests: 0, stopped: 0, audio: false });
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByText('Show one hand in the frame.')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('video')).toBeVisible();
  expect(await cameraStates()).toEqual({ requests: 1, stopped: 0, audio: false });
  await page.getByRole('button', { name: 'Spanish' }).click();
  await expect(page.locator('video')).toHaveCount(0);
  expect(await cameraStates()).toEqual({ requests: 1, stopped: 1, audio: false });
  expect(external.size).toBe(0);
});
