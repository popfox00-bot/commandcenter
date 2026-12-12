// In an app, its main sections (the tab row marked `data-sections`) are in the top bar's ☰ menu (web/lib/app-bar.js).
// pickTab: one of those sections picked from ☰; any other tab clicked where it is.
export async function pickTab(page, opts) {
  const any = page.getByRole('tab', { ...opts, includeHidden: true }).first();
  await any.waitFor({ state: 'attached' });
  // (Asked of the page each time, so a row the app has just redrawn is seen as it is now.)
  const isSection = async () => page.evaluate(() => !!document.querySelector('#app-host [data-sections]'))
    && any.evaluate((n) => !!n.closest('[data-sections]')).catch(() => true);
  if (!(await isSection())) { await page.getByRole('tab', opts).first().click(); return; }
  await page.locator('#app-menu-btn').click();
  await page.getByRole('menu', { name: 'Menu' }).getByRole('menuitemradio', opts).first().click();
}
/** The section the app's in, as the top bar shows it (its main tabs are in ☰). */
export const sectionShown = (page) => page.locator('#app-section').textContent();
