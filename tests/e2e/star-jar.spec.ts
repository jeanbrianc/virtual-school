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
