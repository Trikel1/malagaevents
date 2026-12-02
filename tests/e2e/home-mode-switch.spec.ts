import { test, expect, waitForWebFonts } from './fixtures/app';

for (const language of ['es', 'en', 'de', 'ar']) {
  test.describe(language, () => {
    test.use({ language, reducedMotion: 'reduce' });
    for (const theme of ['light', 'dark']) {
      test(`Selector ${theme}: cambia de sección sin desplazarse ni redimensionarse`, async ({ page }) => {
        await page.addInitScript(theme => localStorage.setItem('app-theme', theme), theme);
        await page.goto('/');
        const buttons = page.locator('header button[aria-pressed]');
        await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
        // Measure with the final font; a fallback-font box differs by subpixels.
        await waitForWebFonts(page);
        const before = await buttons.first().boundingBox();
        expect(before).not.toBeNull();
        if (!before) throw new Error('Selector no visible');
        const originalControl = await buttons.first().elementHandle();
        if (!originalControl) throw new Error('Selector no disponible');

        await buttons.nth(1).click();
        await expect(page).toHaveURL(/\/sports$/);
        await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
        expect(await originalControl.evaluate(el => el.isConnected)).toBe(true);
        await expect.poll(async () => buttons.first().boundingBox()).toEqual(before);

        await buttons.first().click();
        await expect(page).toHaveURL(/\/$/);
        await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
        expect(await originalControl.evaluate(el => el.isConnected)).toBe(true);
        await expect.poll(async () => buttons.first().boundingBox()).toEqual(before);
      });
    }
  });
}