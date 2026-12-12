// In an app, its main sections (the tab row marked `data-sections`) are in the top bar's ☰ menu (web/lib/app-bar.js).
// pickTab: one of those sections picked from ☰; any other tab clicked where it is.
export async function pickTab(page, opts) {
  const any = page.getByRole('tab', { ...opts, includeHidden: true }).first();
  await any.waitFor({ state: 'attached' });
  // (Read from the tab as it is now: one in a section row, or one out of sight (only a section's is), goes by ☰.)
  const viaMenu = await any.evaluate((n) => !!n.closest('#app-host [data-sections]') || !n.checkVisibility()).catch(() => true);
  if (!viaMenu) { await page.getByRole('tab', opts).first().click(); return; }
  await page.locator('#app-menu-btn').click();
  await page.getByRole('menu', { name: 'Menu' }).getByRole('menuitemradio', opts).first().click();
}
/** The section the app's in, as the top bar shows it (its main tabs are in ☰). */
export const sectionShown = (page) => page.locator('#app-section').textContent();
