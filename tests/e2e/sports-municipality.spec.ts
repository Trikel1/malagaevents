import { test, expect, sport } from './fixtures/app';

test('Deportes: elegir Torremolinos filtra los partidos de la misma fecha', async ({ page }) => {
  const coast = { ...sport, id: '55555555-5555-4555-8555-555555555555', city: 'Torremolinos', title: 'Partido QA Torremolinos' };
  await page.route('**/rest/v1/sports_events?**', route => {
    const cities = new URL(route.request().url()).searchParams.get('city');
    const rows = [sport, coast].filter(event => !cities || cities === `in.(${event.city})`);
    return route.fulfill({ contentType: 'application/json', headers: { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` }, body: JSON.stringify(rows) });
  });
  await page.goto('/sports');
  const list = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Próximos eventos deportivos', exact: true }) }).last();
  const capitalMatch = list.getByRole('heading', { name: sport.title, exact: true });
  const coastMatch = list.getByRole('heading', { name: coast.title, exact: true });
  await expect(capitalMatch).toBeVisible();
  await expect(coastMatch).toBeVisible();
  await page.getByRole('combobox', { name: 'Seleccionar municipio' }).click();
  await page.getByRole('option', { name: 'Torremolinos', exact: true }).click();
  await expect(capitalMatch).toHaveCount(0);
  await expect(coastMatch).toBeVisible();
});

test('Deportes: conservar municipio al volver del partido', async ({ page }) => {
  const coast = { ...sport, id: '55555555-5555-4555-8555-555555555555', city: 'Torremolinos', title: 'Partido QA Torremolinos' };
  await page.route('**/rest/v1/sports_events?**', route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has('id')) {
      const event = [sport, coast].find(e => params.get('id') === `eq.${e.id}`);
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(event ?? null) });
    }
    const cities = params.get('city');
    const rows = [sport, coast].filter(event => !cities || cities === `in.(${event.city})`);
    return route.fulfill({ contentType: 'application/json', headers: { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` }, body: JSON.stringify(rows) });
  });
  await page.goto('/sports');
  const list = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Próximos eventos deportivos', exact: true }) }).last();
  const capitalMatch = list.getByRole('heading', { name: sport.title, exact: true });
  const coastMatch = list.getByRole('heading', { name: coast.title, exact: true });
  await expect(capitalMatch).toBeVisible();
  await expect(coastMatch).toBeVisible();
  await page.getByRole('combobox', { name: 'Seleccionar municipio' }).click();
  await page.getByRole('option', { name: 'Torremolinos', exact: true }).click();
  await expect(capitalMatch).toHaveCount(0);
  await expect(coastMatch).toBeVisible();
  // Entrar al detalle desde la tarjeta filtrada
  await coastMatch.click();
  await expect(page).toHaveURL(new RegExp(`/sports/${coast.id}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(coast.title);
  // Usar el botón Volver y comprobar si el selector mantiene Torremolinos
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/sports(?:\?.*)?$/);
  await expect(page.getByRole('combobox', { name: 'Seleccionar municipio' })).toHaveText('Torremolinos');
  // Comprobar que sigue mostrando el partido de Torremolinos y no el de Málaga Capital
  await expect(capitalMatch).toHaveCount(0);
  await expect(coastMatch).toBeVisible();
});