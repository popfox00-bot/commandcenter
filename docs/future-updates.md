# Future updates (saved, not built yet)

Requests the owner asked to keep for later. Nothing here is built until the owner says go.

**Both lists below were built in 3.84 (2026-12-05).**

## Saved 2026-12-04

### Sports: league logos
- Every Sports update card shows the logo of its professional league (NBA, NFL, NHL, MLB, MLS, WNBA…) in its top
  right corner. This covers the Sports app and the desk phone's game lines. (Draw the logos in the app, in the style of the
  app's other art. Don't copy the leagues' official logo files.)

### Desktop: monitors
- **Back button:** inside an app on a monitor, make ‹ back larger when the app fits in that monitor.
- **Too big for one monitor:** zoom in on that one monitor, either wide or full screen. Opening it on a page of its
  own in the web app is fine.
- **Monitors touching:** no gaps between the three monitors.
- **Combine monitors:** a button at the top joins monitors as 1+2, 2+3 or 1+2+3, with one app across them.
- **Opening an app:** start in the view that fits it best for the screen width (one monitor or two). When an app is
  clicked, ask "Open with X monitors" or "Full Screen".
- **Usage data, for later automation:**
  - Quietly record each choice and outcome, with no prompt or UI for it.
  - Record the app, the screen width, the view suggested, the view chosen (1, 2 or 3 monitors, or full screen), and
    whether it was then widened, combined, split or sent full screen.
  - Store it on this device only, appended as it happens.
  - Do nothing else with it yet: no automation, no defaults learned from it, no sync.

## Saved 2026-12-04 (second)

### Admin login from Home (phone and computer)
- A direct **Admin** button on the home screen, on the phone and on the desk.
- It asks **Storage** or **Apps**:
  - **Storage** opens the Vault, with the Vault's existing password (or Face ID).
  - **Apps** opens Socials' hidden page, with Socials' existing password.
- This is a shorter route than going to Admin inside each app. Those existing routes stay.

### Vault: door open, with a profile picture
- While the Vault is unlocked, its door icon shows open.
- The open door reveals a round profile picture for the Vault.
- The picture can be changed, the same way as the Vault's background photo.

### Downloads
- **Queue → Clear All:** a new button that clears the whole queue.
- **Queue size:** show the total size of what's downloaded in the queue right now (for example "2.35 GB"), updated live.
- **Delete once saved:** once a download is saved to the phone, delete its data from the app permanently.
- **History → Clear All:** fix the button, which sometimes gets squashed with its text pushed onto two lines.
- **After clearing History:**
  - Confirm that any downloaded data on the device has actually been erased.
  - If any data couldn't be erased, say so.
  - While erasing is still going on, show it as pending until it finishes.

## Saved 2026-12-05

**Both items below were built in 3.89 (2026-12-05).**

### Desk objects: bigger, more lifelike
- **Calculator:** larger, and lying flat on the desk realistically (seen at an angle, with a shadow), not standing up.
  It still opens the Calculator app.
- **Keys on the hook (Garage):** larger.
- **Phone on its stand (Sports):** larger and taller.
- **Clock (Clock):** larger.
- Each object keeps working as it does now and opens its app on the nearest monitor. Nothing may cover another
  object or the Dock.

### Parking (new app)
- **On the phone:** a new app in Productivity.
- **On the desk:** no icon of its own. Clicking the car keys on the hook asks **Garage** or **Parking**, and the chosen
  app opens on the nearest monitor, like the other desk objects.
- **What it does:** pick a place (an address, or a business such as a restaurant or an event venue) and it finds
  parking near it. Show 5 options, each with its advertised rate when one is available.
- **To check when building:** the app has no parking-data API (like Shopping, which opens map and search links).
  Work out how to get the 5 options and their rates without a paid or keyed service, or say plainly where the app
  can only link out to a map search. Keep the owner's searches on the device.

## Saved 2026-12-10 (found while making the separate Command app)

Fixes found in Command Center's code. **All three were built in 4.21 (2026-12-10).** Game of Life's Admin password
is now set by you on the phone (salted hash only) with Face ID as well.

### Game of Life: its password is in the page's source
- `web/apps/gameoflife/index.html` keeps the Admin Login password as plain text (`ADMIN_PASSWORD`), so anyone who
  opens the page's source, or the repository on GitHub, can read it.
- To decide: keep Edit History behind a login some other way, or open Edit History without one (as Command does:
  Settings → Past days).

### Calendar: the "new event" shortcut throws an error
- `web/apps/calendar/calendar.js`: the home-screen shortcut for a new event calls `edit(null, today)`, but `today`
  isn't defined there, so the shortcut throws instead of opening a new event.
- Fix: `edit(null, dayKey())`. (Fixed in Command 1.0.)

### Updates delete the Minecraft textures and Fortnite map caches
- `web/sw.js` deletes every cache whose name starts with `cc-` except the current version's, and the Minecraft
  textures (`cc-mc-textures`, `web/apps/minecraft/packs-io.js`) and the Fortnite map (`cc-fortnite-map`,
  `web/apps/fortnite/fortnite.js`) use that prefix, so each update throws them away and they download again.
- Fix: give those two caches names outside the `cc-` prefix (Command uses `cmd.mc-textures` and `cmd.fortnite-map`),
  or keep them in the service worker's cleanup.

