import { expect, test } from 'playwright/test';
import { loadRoutineSample } from './fixtures/routineSample';

test('a learner can explore the school and meet the teacher in the new wing', async ({ page }, info) => {
  await loadRoutineSample(page);
  const map = page.getByRole('button', { name: 'School map' });
  await map.focus();
  await page.keyboard.press('Enter');
  const picker = page.getByRole('dialog', { name: 'Where to?' });
  await expect(picker).toBeVisible();
  await page.screenshot({ path: info.outputPath('map.png') });
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  for (const [room, name] of [
    ['Library', 'Hoot'],
    ['Science lab', 'Nova'],
    ['Math lab', 'Digit'],
    ['Gallery', ''],
    ['Shape studio', 'Pippa'],
  ] as const) {
    await map.click();
    await picker.getByRole('button', { name: new RegExp(room) }).click();
    await expect(picker).toBeHidden();
    if (name) await expect(page.locator('.interact-prompt')).toContainText(name);
    else await expect(page.locator('.interact-prompt')).toBeHidden();
    if (!name || name === 'Pippa') await page.screenshot({ path: info.outputPath(name ? 'studio.png' : 'gallery.png') });
  }
  await page.locator('.interact-prompt').click();
  await expect(page.getByRole('dialog', { name: 'Talking with Pippa' })).toBeVisible();
  await expect(map).toBeHidden();
});
