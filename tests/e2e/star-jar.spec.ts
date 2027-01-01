import { test, expect } from 'playwright/test';

test('grown-ups award stars, redeem a reward, and keep balance after reload', async ({ page }, testInfo) => {
  await page.goto('/#/jar/child_izzy');
  await expect(page.locator('.jar-canvas canvas')).toBeVisible();
  await expect(page.locator('.jar-fallback')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
  const balance = page.locator('.jar-balance');
  await expect(balance).toContainText('0');
  await page.getByRole('button', { name: 'Add a golden star' }).click();
  for (const digit of '1234') await page.getByTestId('pin-' + digit).click();
  await page.getByRole('button', { name: 'Kindness' }).click();
  for (let i = 1; i <= 5; i++) {
    await page.getByRole('button', { name: 'Add a golden star' }).click();
    await expect(balance).toContainText(String(i));
  }
  await expect(page.locator('.jar-canvas canvas')).toHaveAttribute('data-stars', '5');
  await page.screenshot({
    path: testInfo.outputPath('star-jar-five-stars.png'),
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Redeem', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, redeem 5 stars' }).click();
  await expect(balance).toContainText('0');
  await page.reload();
  await expect(balance).toContainText('0');
  await expect(page.getByText('Stars earned all time')).toBeVisible();
  await expect(page.locator('.jar-total')).toContainText('5');
  await expect(page.getByRole('button', { name: 'Grown-ups', exact: true })).toBeVisible();
});

test('full motion ceremony settles a gold star, and camera can be reset', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/jar/child_izzy');
  const canvas = page.locator('.jar-canvas canvas');
  await expect(canvas).toBeVisible();
  await page.getByRole('button', { name: 'Add a golden star' }).click();
  for (const digit of '1234') await page.getByTestId('pin-' + digit).click();
  await page.getByRole('button', { name: 'Add a golden star' }).click();
  await expect(canvas).toHaveAttribute('data-celebrating', 'false', {
    timeout: 30_000,
  });
  await expect(canvas).toHaveAttribute('data-stars', '1');
  await canvas.scrollIntoViewIfNeeded();
  const before = await canvas.screenshot();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.75, box!.y + box!.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await canvas.screenshot();
  expect(after.equals(before)).toBeFalsy();
  await page.getByRole('button', { name: 'Reset jar camera' }).click();
  await canvas.screenshot({
    path: testInfo.outputPath('star-jar-animated.png'),
  });
});

test('grown-ups customize rewards and award new reasons; edits and history persist', async ({ page }, testInfo) => {
  await page.goto('/#/jar/child_izzy');
  await expect(page.locator('.jar-balance')).toContainText('0');
  await expect(page.getByRole('button', { name: 'Manage prizes', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Grown-ups', exact: true }).click();
  for (const digit of '1234') await page.getByTestId('pin-' + digit).click();
  await page.getByRole('button', { name: 'Manage prizes', exact: true }).click();
  await page.getByLabel('Prize name').fill('Play at the park');
  await page.getByLabel('Stars needed').fill('3');
  await page.getByRole('button', { name: 'Prize icon 🌳', exact: true }).click();
  await page.getByRole('button', { name: 'Add prize', exact: true }).click();
  await expect(page.getByRole('progressbar', { name: 'Play at the park' })).toHaveAttribute('aria-valuemax', '3');
  await page.getByRole('button', { name: 'Edit Play at the park' }).click();
  await page.getByLabel('Stars needed').fill('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('progressbar', { name: 'Play at the park' })).toHaveAttribute('aria-valuemax', '2');
  await page.screenshot({ path: testInfo.outputPath('star-jar-custom-prizes.png'), fullPage: true });
  await page.getByRole('button', { name: 'Done managing prizes' }).click();
  await page.getByRole('button', { name: 'Cleaning up toys' }).click();
  await page.getByRole('button', { name: 'Add a golden star' }).click();
  await expect(page.locator('.jar-balance')).toContainText('1');
  await page.getByRole('button', { name: 'Kind to her sister' }).click();
  await page.getByRole('button', { name: 'Add a golden star' }).click();
  await expect(page.locator('.jar-balance')).toContainText('2');
  await expect(page.getByRole('button', { name: 'Using the potty' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Helping at mealtime' })).toBeVisible();
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Play at the park' }) })
    .getByRole('button', { name: 'Redeem' })
    .click();
  await page.getByRole('button', { name: 'Yes, redeem 2 stars' }).click();
  await expect(page.locator('.jar-balance')).toContainText('0');
  await page.reload();
  await expect(page.getByRole('progressbar', { name: 'Play at the park' })).toHaveAttribute('aria-valuemax', '2');
  await page.getByRole('button', { name: 'Grown-ups', exact: true }).click();
  for (const digit of '1234') await page.getByTestId('pin-' + digit).click();
  await page.getByRole('button', { name: 'Manage prizes', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Play at the park' }).click();
  await page.getByRole('button', { name: 'Remove from shop' }).click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(page.getByRole('progressbar', { name: 'Play at the park' })).toHaveCount(0);
  await page.getByRole('button', { name: 'View star history' }).click();
  await expect(page.locator('.jar-history')).toContainText('Play at the park');
  await expect(page.locator('.jar-history')).toContainText('Cleaning up toys');
  await expect(page.locator('.jar-history')).toContainText('Kind to her sister');
  await expect(page.locator('.jar-total')).toContainText('2');
});
