import { test, expect } from './fixtures/app';

test('Arrastrar la burbuja adapta su tamaño y abre la sección elegida', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('.bottom-nav-dock');
  const first = await nav.locator('button').first().boundingBox();
  const calendar = await nav.locator('button').nth(2).boundingBox();
  if (!first || !calendar) throw new Error('Navegación no visible');
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(calendar.x + calendar.width / 2, calendar.y + calendar.height / 2, { steps: 8 });
  await expect(nav.locator('button').nth(2)).toHaveAttribute('aria-current', 'page');
  await expect.poll(async () => {
    const bubble = await nav.locator('.bottom-nav-bubble').boundingBox();
    const target = await nav.locator('button').nth(2).boundingBox();
    return bubble && target ? Math.abs(bubble.width - target.width) : 100;
  }).toBeLessThanOrEqual(1);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/calendar$/);
});

for (const language of ['es', 'en', 'de', 'ar']) {
  test.describe(language, () => {
    test.use({ language, reducedMotion: 'reduce' });
    for (const theme of ['light', 'dark']) {
      test(`Burbuja ${theme}: se adapta al contenido sin apretar ni recortar etiquetas`, async ({ page }) => {
        await page.addInitScript(theme => localStorage.setItem('app-theme', theme), theme);
        await page.goto('/');
        const nav = page.locator('.bottom-nav-dock');
        const widths: number[] = [];
        for (const index of [0, 1, 2, 3, 4]) {
          await nav.locator('button').nth(index).click();
          await expect(nav.locator('button').nth(index)).toHaveAttribute('aria-current', 'page');
          await expect.poll(async () => nav.evaluate(el => {
            const active = el.querySelector('button[aria-current="page"]');
            const bubble = el.querySelector('.bottom-nav-bubble');
            const label = active?.querySelector('.bottom-nav-label');
            if (!active || !bubble || !label) return false;
            const br = bubble.getBoundingClientRect(), ar = active.getBoundingClientRect(), lr = label.getBoundingClientRect();
            return Math.abs(br.width - ar.width) <= 1 &&
              Math.abs(br.left - ar.left) <= 1 &&
              lr.left - br.left >= 8 && br.right - lr.right >= 8 &&
              br.bottom - lr.bottom >= 5 && label.scrollWidth <= label.clientWidth;
          })).toBe(true);
          const rect = await nav.locator('.bottom-nav-bubble').boundingBox();
          if (!rect) throw new Error('Burbuja no visible');
          widths.push(rect.width);
        }
        expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(5);
      });
    }
  });
}