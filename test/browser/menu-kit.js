// In an app, its main sections (the tab row marked `data-sections`) are in the top bar's ☰ menu (web/lib/app-bar.js).
// pickTab: a tab clicked where it shows; one that lives in the menu, picked from ☰.
export async function pickTab(page, opts) {
  const any = page.getByRole('tab', { ...opts, includeHidden: true });
  await any.first().waitFor({ state: 'attached' });
  const shown = page.getByRole('tab', opts);
  if (await shown.count() && await shown.first().isVisible()) { await shown.first().click(); return; }
  await page.locator('#app-menu-btn').click();
  await page.getByRole('menu', { name: 'Menu' }).getByRole('menuitemradio', opts).click();
}
/** The section the app's in, as the top bar shows it (its main tabs are in ☰). */
export const sectionShown = (page) => page.locator('#app-section').textContent();
