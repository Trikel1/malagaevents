import { test, expect, culture } from './fixtures/app';

const sala = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Sala Trinchera',
  normalized_name: 'sala trinchera',
  city: 'Málaga',
  is_featured: false,
  venue_type: 'concert_hall',
  status: 'active',
  is_publicly_visible: true,
  canonical_venue_id: null,
  former_names: [],
};

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/venues?**', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify([sala]),
  }));
});

test('una categoría sin eventos próximos no elimina el filtro de recintos', async ({ page }) => {
  await page.goto('/events');
  await page.getByRole('button', { name: 'Salas', exact: true }).click();

  const row = page.getByRole('button', { name: /Sala Trinchera/ });
  await expect(row).toContainText('Sin próximos eventos');
  await expect(row).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Mostrar todas las salas' })).toBeDisabled();
});

test('una caída del resumen de agenda no bloquea la selección individual', async ({ page }) => {
  await page.route('**/rest/v1/events?**', route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('select') === 'venue_id,start_at') {
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Agenda unavailable' }),
      });
    }
    return route.fulfill({
      contentType: 'application/json',
      headers: { 'content-range': '0-0/1' },
      body: JSON.stringify([{ ...culture, venue_id: sala.id, venue_name: sala.name }]),
    });
  });

  await page.goto('/events');
  await page.getByRole('button', { name: 'Salas', exact: true }).click();

  const row = page.getByRole('button', { name: /Sala Trinchera/ });
  await expect(row).toContainText('No se pudo verificar la agenda');
  await expect(row).toBeEnabled();
  await row.click();

  const filteredRequest = page.waitForRequest(request => {
    const url = new URL(request.url());
    return url.pathname.endsWith('/events') && url.searchParams.has('venue_id');
  });
  await page.getByRole('button', { name: 'Mostrar 1 recinto' }).click();
  expect(new URL((await filteredRequest).url()).searchParams.get('venue_id')).toBe(`in.(${sala.id})`);
  await expect(page.getByRole('heading', { name: culture.title, exact: true }).first()).toBeVisible();
});

test.describe('fecha activa del resumen', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('un recinto con evento anterior de Hoy es seleccionable', async ({ page }) => {
  const event = { ...culture, start_at: '2026-10-11T22:30:00Z', end_at: '2026-10-11T23:30:00Z', venue_id: sala.id, venue_name: sala.name };
  await page.route('**/rest/v1/events?**', route => {
    const url = new URL(route.request().url());
    const rows = [event].filter(e => url.searchParams.getAll('start_at').every(filter => {
      const [op, ...value] = filter.split('.');
      const limit = Date.parse(value.join('.'));
      const start = Date.parse(e.start_at);
      if (op === 'gte') return start >= limit;
      if (op === 'lt') return start < limit;
      throw new Error(`Unexpected date filter: ${filter}`);
    }));
    return route.fulfill({
      contentType: 'application/json',
      headers: { 'content-range': rows.length ? '0-0/1' : '*/0' },
      body: JSON.stringify(rows),
    });
  });

  await page.goto('/events');
  const title = page.getByRole('heading', { name: event.title, exact: true });
  await expect(title).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(title.first()).toBeVisible();
  await page.getByRole('button', { name: 'Salas', exact: true }).click();
  const row = page.getByRole('button', { name: /Sala Trinchera/ });
  await expect(row).toBeVisible();
  await expect(row).toBeEnabled();
  await row.click();
  await page.getByRole('button', { name: 'Mostrar 1 recinto' }).click();
  await expect(title.first()).toBeVisible();
  });
});
