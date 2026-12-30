# Command Center

A personal, phone-first app. Its home screen is in three parts:

- **Updates**: one card with a line each of **Calendar** (what's next), **Weather** (now, high and low,
  any alert) and **Sports** (every game today, a line each, live ones in red; the card grows with them),
  from what each last loaded (Home itself goes online for nothing). Each line opens its own tab of the
  **Updates** page (Calendar, Weather and Sports), and a game opens Sports on that game.
- **Productivity**: **Notes**, **Files**, **Draw**, **Units**, **Parking**, **Laundry Timer**, **Recipes**, **Budget**,
  **Workouts**, **Plants**, **Checklists**, **Game of Life**, **Bills**, **Inventory**, **[Sell](#sell)** (listings for eBay, Amazon,
  Facebook Marketplace and Etsy) and **Language** (translate offline, and learn English,
  Spanish or Romanian).
- **Creativity**: **Rap**, **Socials**, **Shopping**, **Events**, **Inkling** and **Trade Desk**.
- **Games**: **Games** (Fox Games), each of its games as an app of its own (Basketball Draft only there), **Daily Grid**,
  **Word Ladder**, **Quick Tap**, **World Trivia**, **GTA** (a map of Leonida), **Fortnite** (the island, weapons and
  loadouts) and **Minecraft** (WorldAtlas, Farms and Design).

**⚙ Settings** is at the top right, beside the version (tap the version for what changed in each, and
**Update to Latest Version**). The version is at the top right of every screen of the app's own (each app
too), not only Home; apps with a page of their own (WorldAtlas, Trade Desk, Inkling, Laundry Timer, Games) keep
their own look. The tiles are small, four across. **Hold one down** (half a second) to start editing: the tiles
wiggle, and one dragged lands where it's let go, in any category (Minecraft into Productivity…; empty categories
show "Drop apps here" while editing); while editing, **✕** on a tile hides it (hidden ones are listed at the top, **+** brings
one back) and **⭐** puts it in the Dock (pick Left 1, Left 2, Right 1 or Right 2: the one there swaps); **Done** (or
Escape) stops. **Your layout on all your devices** (`web/lib/layout-sync.js`): with Saved Files connected, the home
screen (order, categories, hidden apps), the Dock, Map Art Builder's and Design's options and your WorldAtlas worlds
(names and seeds) are one small file, Saved Files/Command Center/Layout.json (plain: only settings), checked on
opening, on coming back to the app and after changes: changed here, it's sent; changed on another device, it's taken
(the newest wins; a device's first time takes what's there; worlds are only added to). Settings → Edit Home Screen
says when it last checked, with ↻ Sync layout now. The order can also be changed in
Settings → Edit Home Screen (drag a row by its ☰; its Reset to default order also puts every app back in its own
category), and any app hidden from the home screen with its switch (Show all
brings them back); **Jobs** is opened from Settings. **Recent edits** (unfinished work, newest first: tap
to continue) are shown in the apps they belong to: Files (all of its own), the Photo Editor (its other
parts': a collage in progress, seen from Edit), and the Vault (FM, Reverse Fill, Fashion).

**Any screen, fitted automatically** (`web/lib/screen-fit.js`, no setting). A phone held sideways gets a slimmer
top bar and Dock (about a quarter of the height between them), dialogs that fit and scroll inside, and the Photo
Editor and PDF tool beside their tools. Tablets get the wider layouts, and computers the Desk. Big screens (a 2560 × 1440 or 4K monitor at
100%, a TV) are scaled up as a whole (1.25× to 2.5×, a TV a step more, as it's seen from the couch) so they read
as an ordinary computer would. A test opens every app on a small phone, a phone held sideways, an iPad and a 4K
screen and checks that nothing runs off the side (`test/browser/devices.e2e.js`).
**A TV's remote** (`web/lib/spatial-nav.js`): on a TV the arrow keys move to the nearest button or link that way (a row
first, then the next), OK/Enter opens it, Back closes a dialog or goes back a screen; what's chosen shows with a thick
bright ring. On any screen the arrow keys move between the home screen's tiles and the Dock. Text boxes, sliders and
apps that use the arrows themselves (games, readers) keep them.

**The Dock.** Along the bottom of every screen of the app's own (Home, each app, Jobs), a short bar: in its
middle a rounded square (the app's icon) that goes back to the home screen, and two **Favorites** on each side,
each opening its app in one tap (the one you're in outlined). To start: Notes and Clock on the left, Socials and
Calculator on the right. Hold one down (or right-click it) to pick another app for that place, or use Settings →
**Dock** (Left 1, Left 2, Right 1, Right 2); picking one already in the Dock swaps the two. Kept on the phone. On a
computer (the desk) the Dock has **two more on each side**, eight in all (to start: Files and Units further left, Rap
and Shopping further right; Settings → Dock → Far left / Far right).
The Vault's apps are never offered. It steps out of the way while you type (the keyboard's up), and
anything full screen sits over it; Socials' own tab bar sits just above it (`web/lib/dock.js`). Apps with a page
of their own (WorldAtlas, Trade Desk, Inkling, Laundry Timer, Games) keep their own look, without it.
It can be **tucked away**: then only a small Command logo shows at the bottom left; tap it to open the Dock (the
logo then floats just above the Dock's left corner), and again to close it. Each app remembers its own choice (tapping the logo in it, or Settings → Dock → **Show the
Dock in…**: Shown or Tucked away for the home screen and each app). Socials starts tucked away, its logo just above
its own tab bar.

- **No zooming in on a phone**: every text box and picker is 16px at least, app-wide (`styles.css`, each imported page's `cc-frame.css`), and each page's viewport has `maximum-scale=1`, so iPhone Safari never zooms in when one is tapped; `test/browser/converter.e2e.js` checks every app and page.
- **Everything but Weather and Sports works offline** (after the first visit, from the phone's cache): Calendar,
  Notes, Files, FM, Draw, QR, Rap, Games and Settings; `test/browser/offline.e2e.js` opens and uses each
  one with no connection. Only what's online by nature needs one: Weather, Sports, Saved
  Files (your Drive) and Jobs.
- **[Files](#files-draw-and-qr)** is a page of its own apps, all on your phone, offline: the
  [Photo Editor](#photo-editor) (Edit, [Collage](#collage--superimpose), [Cutout](#cutout-and-characters)),
  the [Video Editor](#video-editor) (trim, crop, resize, rotate, sound, reverse, combine, and 2D → 3D for VR),
  the [File Converter](#file-converter), [Write on PDF](#write-on-pdf) and [Scan](#scan) (documents, and
  [QR codes](#qr--barcode): scan with a link safety check before anything opens, make your own).
  Converted images have an **Edit** button (opens the photo editor) and converted PDFs a **Write on
  it** button. **[Draw](#draw)** is a sketching canvas that saves to Photos or to Saved Files.
- **The Vault**, while it's open, shows its round door swung aside and, in the doorway, a round picture of yours (set
  under the shelves, like its background; kept only on this phone). It holds **[Downloads](#downloads)** (a video from a link, with a queue and a history; it needs
  a connection), **[FM](#fm-facemask)** (face swaps), **[Reverse Fill](#reverse-fill)** (take a label, logo or
  stain off a surface), **[Fashion](#fashion)** (put a top, pants, a hat or shoes from one photo onto the person in
  another), **[Saved Files](#saved-files)** (your own Google Drive folder), **[Private Socials](#socials)** (your Socials accounts, posts and messages, and VSCO) and Reader, each opened straight from it.
  It's behind its own password (set on the phone; only a salted hash of it kept) and not on the home screen; a link
  to one of its apps asks for the password first. Each app inside Files or the Vault shows its own name at the top,
  and **‹** goes back to Files or the Vault.
- **[Calendar](#calendar)**: your own events, in a week, day or month view, kept on the phone.
- **[Weather](#weather)** (Weather Service alerts, forecast, freezes, wind, air quality for ZIP 80214
  by default) and **[Sports](#sports)** (a calendar of your teams' games, plus college football near
  your ZIP, with live scores, TV, lines and results): two apps. Both work on the phone with no setup;
  the same rules drive push notifications from two jobs.
- **[FM](#fm-facemask)** (FaceMask, in the Vault): face swaps, ⚡ Quick Swap and Characters, on the phone, offline.
- **[Notes](#notes)**: notes and checklists with photos and files (pictures, GIFs and videos shown in
  the note, anything else attached), Encrypted Notes (titles only until Unlock), and a grocery list that sorts itself by
  store section with an icon per food, remembering the exact brand (with a photo) of what you buy.
- **[Games](#games)**: Fox Games (Best Move, Checkers, That One Ad, Spelling Bee, Daily Word,
  Solitaire, Tile Match, Blackjack, Basketball Draft).
- **[Minecraft](#minecraft)**: WorldAtlas (the world map), Farms (farm designs in 3D), Design (a photo
  made into block art, with its materials, placement map and a 3D model) and Map Art Builder (a .mcaddon that
  builds it in the game).
- **[Trade Desk](#trade-desk)**: the LHS Fantasy Football trade analyzer.
- **[Settings](#settings)**: the app's background color, a preset or any color.
- **Look:** every button is clearly outlined from the background (on any background color), its text
  and icon centered; explanations that aren't needed to use something (how it works, privacy,
  sources) are folded under a small **ⓘ About**.
- **Jobs** (in Settings), an automation dashboard. Jobs run on a schedule or on demand, results are
stored in Cloudflare D1, new matches are pushed to your phone with ntfy, and an installable PWA
shows every job as a card with its latest results and a **Run now** button.

Everything runs on free tiers. See [Free-tier budget](#free-tier-budget) for the numbers and the
choices that keep usage under them.

```
 iPhone PWA (GitHub Pages, or served by the Worker)
     │  GET /api/*  POST /api/jobs/:id/run          bearer CC_API_TOKEN
     ▼
 Cloudflare Worker ──── D1 (jobs, runs, items = dedupe keys + results)
     │  workflow_dispatch (fine-grained PAT: this repo, Actions write)
     │  cron: stale runs, retention, watchdog, re-enable scheduled workflow
     ▼
 GitHub Actions: cc-scheduled (20-minute sweep of due jobs) / cc-dispatch (one job)
     │  Node 22 + Playwright Chromium
     │  POST /ingest/*  HMAC-signed with CC_INGEST_SECRET (a separate secret)
     ▼
 ntfy.sh ──► phone        (new items, failures, selector breaks, stalled scheduler)
```

## Contents

- [Files, Draw and QR](#files-draw-and-qr): [Video Editor](#video-editor) · [Reader](#reader) · [Saved Files](#saved-files) · [Downloads](#downloads)
- [Saved status and work in progress](#saved-status-and-work-in-progress) · [FM (FaceMask)](#fm-facemask): face swaps, Quick Swap, Characters · [Reverse Fill](#reverse-fill) · [Fashion](#fashion)
- [Calendar](#calendar) · [Notes](#notes) · [Rap](#rap) · [Socials](#socials) · [Games](#games) · [GTA](#gta) · [Travel and World Trivia](#travel-and-world-trivia) · [Settings](#settings)
- [Weather and Sports](#weather-and-sports): [weather](#weather) · [sports](#sports) · [push jobs](#push-jobs-weather-alerts-and-sports)
- [Repository layout](#repository-layout)
- [Quick start (local, no cloud)](#quick-start-local-no-cloud)
- [Cloud setup](#cloud-setup): [ntfy](#1-ntfy) · [Cloudflare](#2-cloudflare-worker--d1) · [GitHub](#3-github-secrets-and-token) · [PWA on iPhone](#4-install-the-pwa-on-iphone)
- [Configuration](#configuration)
- [Adding a job](#adding-a-job)
- [Free-tier budget](#free-tier-budget)
- [Security](#security)
- [Optional: Cloudflare Access](#optional-cloudflare-access)
- [Optional: Google Sheets export](#optional-google-sheets-export)
- [Planned jobs](#planned-jobs-design-notes)
- [Assumptions to verify](#assumptions-to-verify)
- [Troubleshooting](#troubleshooting)

## Files, Draw and QR

Open **https://popfox00-bot.github.io/commandcenter/** in Safari, then Share → **Add to Home
Screen**. Files and Draw work immediately; the Jobs app needs the cloud setup below. (Old links and
bookmarks still work: the Tools icon's tools, QR (now in Files → Scan), Saved Files (now behind its password).)

Everything they do happens in the browser on your phone. Nothing is uploaded (except what you save
to [Saved Files](#saved-files), your own Drive; [Downloads](#downloads) only fetches the video link
you paste), and after the first visit they work offline: the
service worker precaches the whole app, including its libraries (about 16 MB). **An update downloads only what
changed**: each file is listed in `web/sw.js` with a hash of its content (`npm run precache`), each version's cache
keeps the hashes it was filled with, and a new version copies every file whose hash is the same from the last one,
downloading the rest (usually a few small files, not the whole app). The big on-device models (face recognition,
pose, cut-outs, text recognition, upscaling: `vendor/mediapipe`, `face`, `tesseract`, `esrgan`, `ort`, about 55 MB)
are cached the first time a tool uses them, in a cache named by their content, so they're kept across updates and
downloaded again only if they change; a tool needs a connection the first time it uses one.

### Video Editor

**Files → 🎬 Video Editor**, on the phone (its own H.264 encoder through WebCodecs, with
[Mediabunny](https://mediabunny.dev), MPL-2.0, in `web/vendor/mediabunny/`). Every file made is MP4 (H.264 +
AAC) and is checked before it's offered (it opens; its size, length, frame count and sound are as they should be);
anything off is shown in red or as a warning, never left out. Needs WebCodecs (iPhone: iOS 16.4 or later); a
browser without says so plainly.

- **✂️ Edit**: trim on a **timeline** (a strip of the video's frames, the part kept between two handles; or start/end,
  or **Here** at the player's position), **text** on the video (top, middle or bottom; small to large; five colours,
  outlined), **speed** (¼× slow motion to 4×; the sound with it, higher or lower), **🎞 GIF** (a part of up to
  15 s, 320–640 px, 8–15 frames a second; gifenc in `web/vendor/gifenc/`, MIT), centered crop (1:1, 9:16, 16:9, 4:5,
  4:3), size (longer side), rotate, flip, and sound kept, removed or **replaced** by another file's (music, a
  recording, a video). Also **⏪ Reverse** (picture and sound), **➕ Combine** (clips joined in order, fitted into
  the first one's frame) and **🎵 Sound only** (.m4a). Sound already in AAC is copied untouched.
- **📱 Socials Frame** wraps a video in a social-app frame, the app's own designs in familiar shapes (no other app's
  name or logo): **📖 Story** (progress bars, the account, a reply box), **🖼 Feed post** (4:5 with header, likes,
  caption; light or dark), **🎬 Short video** (likes and comments down the side, caption and sound below) and **📞 Video
  call** (the caller's name, a running call timer, your small picture: a soft copy of the video, your picture or none,
  and call buttons). Name, picture, caption, counts and "how long ago" are yours to set, with a preview. It's cropped
  to each frame's shape around the people in it (faces found every half second with face-api's tiny detector, eased
  between moments: `video-frame-core.js`), and every output is the same: MP4, 1080 × 1920 portrait, sound kept.
  **📤 Make a Socials post** under the result puts it on the account you pick as a draft (with the caption), waiting in
  Socials for you to share it (Socials must have been opened once this session, for its password).
- **🥽 2D → 3D** makes a stereoscopic copy for VR headsets (Meta Quest: Skybox VR, DeoVR, Meta's player):
  - Layouts: **Full SBS** (2W×H, `_SBS_LR`), **Half SBS** (W×H, each eye squeezed to half width, `_3dh`) and
    **Top-Bottom** (W×2H, each eye full size, `_TB`). The endings are in one place (`VR_SUFFIXES` in
    `web/tools/video/video-core.js`). Size per eye: 1080 / 1440 / 1920 px on the longer side, or the source's.
  - Depth from an AI model on the phone (Depth Anything V2 Small, Apache-2.0, ~26 MB, downloaded once from
    Hugging Face, then offline; WebGPU where there is one). It's steadied between frames (small flicker smoothed
    away, real movement kept) and started afresh at scene cuts; near edges are grown and softened before the eyes
    are drawn, and the gaps uncovered behind near things are filled from the background side.
  - Controls: 3D strength, Pop-out (screen plane), Steadiness, Depth detail, depth every 1/2/3 frames (cuts
    always), Swap eyes, trim. **Preview this frame** shows it side by side, as depth, red-cyan or cross-eye, and
    estimates the time; converting shows frames done / total, time left and **Cancel**. Frame rate, length and
    sound are kept (AAC copied as it is; other sound encoded to AAC).
  - Speed: about a second a frame on a phone with WebAssembly (faster with WebGPU), so a minute of 30 fps video
    can take half an hour; Fast detail and every 2nd or 3rd frame cut that down.
  - Next to the file: how to watch it on a Quest.

### File Converter

| From | To |
| --- | --- |
| HEIC/HEIF*, JPEG, PNG, WebP, GIF, AVIF, BMP, SVG | JPEG, PNG, WebP, or PDF (one page per image, one combined PDF or one per file) |
| PDF (each page) | JPEG, PNG, WebP, or PDF (pages become images; useful to merge PDFs and photos) |

- Options: quality, max size (long edge), PDF page size (fit / Letter / A4), lossless PDF pages, PDF
  reading resolution.
- Photo orientation is applied, then **all metadata is removed** (EXIF, GPS location, camera).
- Results: **Share** (Save Image to Photos, Save to Files, AirDrop), **Save** (download), or
  **Download all** as a .zip.
- Limits: iPhone Safari caps an image canvas at 16.7 megapixels, so 24/48 MP photos are scaled to
  fit and the result says so. Very large batches can run out of memory; convert in smaller groups.

\* HEIC opens only where the browser can decode it (Safari on iPhone, iPad and Mac). When you pick
from Photos, iOS often hands Safari a JPEG already.

Libraries (vendored in `web/vendor/`, Apache-2.0): pdf.js for reading PDFs, libwebp (via jSquash)
for WebP encoding because Safari can't encode WebP itself. Writing PDFs and ZIPs uses small modules
in `web/lib/`.

### Photo Editor

Modeled on the iPhone Photos editor; edits are non-destructive and the original is never changed.

On a computer (or any wide window) the photo sits on the left, as tall as the window, and every tool is in a column
beside it: the quick actions, the Adjust / Filters / Crop / Markup / Clean Up tabs and their controls, all with line
icons and nothing to scroll. Moving it from a Desk monitor to full screen carries on with the same photo.
The rest of Files does the same on a computer: **Collage** and **Cutout** (the collage or photo on the left, their
tools beside it), **Video** (the video left, what to do with it beside it, in its own scroll), **Convert** (the files
left, format and options beside them) and **Scan** (the pages left, page size and Make PDF beside them), all with
line icons; a phone keeps one column (`web/tools/editor/split-layout.js`, `.fx-split` in styles.css).

- **Adjust**: Auto, Exposure, Brilliance, Highlights, Shadows, Contrast, Brightness, Black Point,
  Saturation, Vibrance, Warmth, Tint, Sharpness, Definition, Noise Reduction, Vignette.
  Double-tap a slider or chip to reset it.
- **Filters**: Vivid (+ Warm/Cool), Dramatic (+ Warm/Cool), Mono, Silvertone, Noir, plus Fade and
  Sepia, each with an intensity slider.
- **Crop**: Freeform, Original, Square, 4:5, 3:4, 2:3, 9:16 and the landscape ratios; drag corners,
  edges or the whole box; rotate 90°, flip, and straighten ±45° (auto-zooms so no corners go empty).
  **🪄 Generative Expand**: a new shape (1:1, 4:5, 3:4, 2:3, 9:16, 4:3, 3:2, 16:9, 2:1) without
  cropping. The photo, with its edits, stays as it is on the side you pick (left / center / right,
  or top / middle / bottom), a preview shows the black space, and **✨ Expand** fills it from the
  photo's own detail (`web/tools/editor/expand.js`, in a worker; on the phone, offline). First, the
  photo is carried on from its seam: each piece continues from the strip of the photo whose edge
  matches best, so a horizon or a wall's edge lines up. Where nothing continues it better than the
  edge itself (a sky that darkens upward), the edge is drawn on. Then the new space is rebuilt from
  patches of the photo, coarse to fine, at a working size and refined up to 1200 px. A smooth sky
  keeps its light and only takes fine detail from the patches. **✓ Use it** opens the expanded
  picture (up to 2048 px) as the photo to keep editing; **↩ Before expanding** goes back to the
  original and its edits.
- **Faces** are found on the phone, offline (`web/lib/face.js`): first by a dense face mesh
  (`web/lib/face-mesh.js`: MediaPipe's Face Landmarker, WebAssembly, vendored in
  `web/vendor/mediapipe`, Apache 2.0), 478 points with their depth (the face's real shape), from which
  the usual 68 landmarks are taken, steadier than before on a soft or turned face; where that can't
  run, by face-api's tiny face detector and its 68-point landmarks (`web/vendor/face`), tried with the
  picture turned too, so a tilted head or a photo on its side is found.
- **Zoom within the photo** (in every mode, and in Cutout): pinch with two fingers to zoom in and
  out, and drag with two to move around; one finger keeps drawing, tracing, cleaning up or fixing
  where you touch the zoomed photo. The page itself doesn't zoom. Zoomed in, the photo is drawn at
  more detail (up to its own). On a computer, Ctrl/⌘ + scroll or a trackpad pinch zooms at the
  pointer. **⤢ Fit** goes back to the whole photo (`web/lib/zoom.js`).
- **Markup**: pen, highlighter, line, arrow, box, oval, text (optional background box), eraser;
  colors and size. Markup stays attached to the picture when you crop, rotate or flip.
- **Clean Up** (like the iPhone's): remove anything, a person in the back, a sign, a speck, an
  overlay icon. **👤 Remove a person**: one tap on someone (a photobomber, a stranger in the back) takes
  out their whole outline (found by the person finder on the phone; in a group, only them), with its soft
  rim and the shadow at their edge, filled from the background only (never copied from anyone else). **Tap** it (a spot the brush size), **brush** over it, or **draw a circle around**
  it (the shape is recognized: everything inside goes). The area is rebuilt from the picture around
  it, coarse to fine (the layout first, then the texture: lines and patterns run on), and its light
  and color are evened out where it meets the photo (`web/tools/editor/cleanup.js`). If a fill looks
  smudged, **📋 Copy From Area**: tap a clean spot elsewhere (sand, sky, wall), then tap, brush or
  circle the area to cover: it gets that spot one to one, its edge blended into the new surroundings
  (or **Use on the last clean-up** to redo the last one that way). (Reverse Fill, removing a thing
  by its colors, is an app of its own in the Vault: [Reverse Fill](#reverse-fill).) Each
  clean-up is one undo step, is shown without it under ◑, and is part of every export.
- With a mouse, chip rows (Adjust, Filters, Markup…) have a scroll bar, and the scroll wheel moves
  them sideways.
- Undo/redo for every step, hold ◑ to compare with the original, and **autosave**: if iOS closes the
  app, reopening the editor offers to continue where you left off.
- **Done** exports at full resolution (or 4096/2048/1080 px) as JPEG, PNG or WebP, then Share (Save
  Image to Photos) or Save.

Rendering runs on the GPU (WebGL 2) in two passes: geometry and color in one, then sharpness,
definition, noise reduction and vignette. Full-size export is limited by the same 16.7 MP canvas
cap and the device's maximum texture size.

Planned next: text with more fonts and moving/resizing items (layers), blur/pixelate a region,
curves and per-color HSL, social-size presets and templates, then automatic background removal with
an on-device model.

**Many photos at once.** "Choose photos" accepts a multi-selection from the Photo Library. With more
than one, the editor opens the bulk screen:

- Thumbnails with a circle to include or skip each photo; tap a photo to preview the edits on it.
- Two big buttons up front: **✂️ Auto-Crop** (on by default) and **✨ Auto-Enhance** (tuned per photo).
  That's all most batches need.
- **More edits ▾** (optional, closed by default) holds drop-downs for precise changes, each showing its
  current setting: Filter, Light & color, Rotate & shape (square, 4:5, 16:9, …, centered), Auto-Crop
  app colors, and File type & size (same type as each photo — HEIC becomes JPEG — or JPEG/PNG/WebP;
  full size or 4096/2048/1080 px; quality).
- **Apply** edits them one by one with progress (Stop is possible), then lists every result with its
  size and what Auto-Crop did. **Save to Photos** / **Save to Files** open the iPhone share sheet with
  all of them, each as its own file (no zip); names are unique ("IMG_1-edited.jpg", or
  "image-edited-2.png" when the Photos picker gives every photo the same name). If the sheet can't take
  them all at once, they come in groups of 20. Each result can also be shared on its own.

**Auto-Crop** (bulk screen, and the ✂️ button under a single photo) takes a phone screenshot of a
social post (Instagram/Threads-style feed) and crops it to just the post's photo or video: no status
bar or banners, account header, carousel dots, action bar, caption, floating tab bar, or the next post
peeking in. It's deterministic (no ML), in `web/tools/editor/autocrop.js`:

Tuned on feed screenshots laid out as Instagram's (`test/autocrop-feed.test.js`): the app's bottom tab bar isn't taken
for a post's action icons (its icons are spread across, a post's are grouped at the left), so a short, wide photo
near the top isn't swapped for the next post's photo filling the screen below; each post shown whole (a header with
its action bar the right distance below) is paired, and the one across the middle wins. An ad's call-to-action bar
under its media ("Learn more ›": one even color, text at the left, a chevron at the right) is cut off. A photo whose
top fades into the app's color is cropped where its header puts the top, not where the fade ends.

0. **Letterbox first**: a photo shown full width between two plain bands (black, white, gray, any colour, and
   the top and bottom can differ). Each band's colour is what fills the top and bottom 3% of the screen; the
   bands run in from the edges while nearly every pixel of a row is that colour (a status bar's clock or a home
   bar near the very edge is skipped, and further in, a strip of the app's buttons or words on the band, up to 6% of the
   height, when the plain band carries on after it), each at least 3% of the height, with nothing band-coloured in between
   that looks like an app's bar. Checked on the full-size pixels, so a very dark photo isn't taken for a band.
   Anything else goes on to the steps below.
1. It analyses a copy about 400 px wide and refines every edge on the full-size pixels (±8 px).
2. The app's chrome color is the most common color in the screen margins (top 4%, bottom 8%, sides
   2%). Rows that are mostly that color are app (flat bars, or text and icons on them); everything
   else is content. This goes by distance from the chrome color, not flatness, so a flat gray photo is
   still a photo.
3. The media is a run of content rows: gaps under 1% of the height merge (thin lines in a photo), and
   runs under 15% are dropped (banners, buttons). It works out from the middle of the screenshot:
   the post's account header (round avatar and name) nearest above the middle and its action icons
   (like, comment, share) nearest below it frame the media, so posts peeking in above or below are
   ignored. Instagram places the media a fixed distance under the avatar and over the action icons
   (the same share of the screen's width whatever the photo's size; carousel dots sit in the gap
   below), so an edge that lands outside that window is moved into it, onto the strongest line
   there: no leftover margin from a divider or shaded band, and a photo that looks like the app at
   its sides (a night sky, an almost black or a white photo) is stretched out to the window instead
   of cut short. With no line there at all, the edge goes where the layout puts it (2.7% of the
   width under the avatar, 8% over the action icons). Only the rows above and below it are cut: the crop always keeps the
   full width, never the sides.
4. Each edge snaps to the strongest color step near it, and the result gets a confidence from how
   clean and straight the edges are.
5. When the photo's own background is the app's color (a white photo in light mode), its edges can't
   be seen. Then it falls back to the account header above and the action icons below.

**Anchored by the icons and the media's shape** (for a dark photo in a dark app, or a white one in light mode,
whose edges can't be told from the app): the overlay icons are first looked for along the screenshot's left and
right sides at full size (`findOverlays` in `retouch.js`), counted only at the app's inset from the side (3% of the
width; the status bar's battery pill is farther in). The counter pill's top is that inset under the media's top,
a button's bottom that inset over its bottom, so where they show they place those edges (the clearest line
within 1.2% of the width, else exactly there), over any edge found by color. With one edge known and the other
not seen (the header or the action bar off the screen, no icons), the media is taken to be one of Instagram's
shapes, full width: the tallest of 4:5, square and 1.91:1 that fits, applied when a clear line is at its edge,
else offered with the crop handles on it.

**🩹 Remove Pills** (beside Auto-Crop in the editor; in bulk, a switch when Auto-Crop is off): the same icons
filled in without cropping. On a screenshot the media is found first (as Auto-Crop would) only to know where the
icons are and where to copy background from; on a photo that's already just the media, its corners are used.
Auto-Crop still removes them as part of its crop.
Icons are also looked for along both sides of the whole photo, by their white symbol or "n/m" text (which stays high
contrast even where the see-through pill or button matches a dark photo around it), and filled wherever they are, so
a media box that's the whole screenshot or a little off no longer leaves them in (`test/pills-dark.test.js`).

**Overlay icons:** the buttons apps draw on the media are removed, each looked for in its own corner:
the **person** (tagged people) button bottom left, the **sound** button bottom right, and the carousel
counter pill ("11/13") top right. The buttons are recognized by their white symbol's shape (compared
with the person and speaker symbols measured from real screenshots), whatever the background: on
white, black or busy photos, even where the see-through gray disc can't be seen. The symbol is
looked for twice, the second time as pure white only, so a light stripe, glints in hair or a bright
window right next to the button don't get lumped in with it. The disc is placed
from the symbol and fitted to its edge where that shows. The pill is traced around its white text, or
fitted to its whole rounded outline (a see-through pill darkens whatever is behind it by the same
amount, so its edge shows over gradients and lines too), or placed from the "n/m" text itself when
its edge doesn't show. Its text is the characters that share one top and bottom line and height, so
bright specks in leaves around it aren't mistaken for it; where its inside is one even tint, the fill
is widened to everything that tint reaches, so no dark rim is left; and only a pill tight in the
top-right corner counts. White words, signs and logos without a
button's shape stay. Each one is filled by **copying background from just beside it**: the nearby
spot whose surroundings best match is copied in and blended at the edges (seamless cloning), so
textures, grain and patterns continue through. Where a line or an edge runs into it (a pole, a
cable, the horizon), it's filled patch by patch from the edge inward instead, lines first, each small
patch copied from the best match nearby (exemplar inpainting), so the line carries straight through
and lines up on both sides. A smooth fill is used only when there's no room to copy from. Then the
fill is **rebuilt like a content-aware clean-up**: coarse to fine, every small patch over it is
swapped for the best-matching patch from the picture around it, until they all agree where they
overlap (PatchMatch with voting). The last pass takes each pixel from its single best-matching patch
rather than an average, so the grain and detail come out as sharp as the photo around it. That takes
out blur, seams and color steps, so it fits in with the surroundings. The fill is a retouch patch in the edit, not a change to the original: Compare shows it
without the patch, undo removes it, and it's part of every export (`web/tools/editor/retouch.js`).

A crop that's at least 60% sure is applied. A less sure one isn't applied: in the single editor the
crop handles open on the best guess, and in bulk the photo is left uncropped with a **✂️ Check crop**
button. Photos that aren't screenshots are left alone. The app colors under More edits are optional
hints (#022157 and #0B1014 by default); the chrome color is read from each screenshot by itself.
All thresholds are in one commented object, `AUTO_CROP_DEFAULTS`. The single-photo editor also has
**✨ Auto-Enhance** next to it, with the full tools below.

**✨ Auto-Enhance** makes slight but meaningful changes, worked out for each photo from its own pixels
(`web/tools/editor/enhance.js`). It measures brightness, clipping, haze, color cast, saturation and fine
detail, then solves for settings using an exact copy of the renderer's color math (checked against the
GPU in the tests):
- a darker photo is brightened part of the way, without newly clipping highlights; a bright photo is
  never darkened for it;
- large bright areas with detail are recovered and large dark areas opened up;
- a white background (a product shot, a studio wall, a page, a screenshot: bright, colourless and even, no
  more than 0.025 from the pixels around it) stays white: it isn't counted as highlights to recover or as
  blown out, and the final settings are eased (highlights, a lower exposure, the black point) until it's no
  more than 0.01 darker, and a white balance shift that would tint it is halved;
- haze gets its black point back and a flat photo some contrast, except where a big even backdrop
  explains the flatness;
- a color cast in gray areas is corrected about halfway, so a golden hour stays golden;
- a muted photo gets more vibrance than a colorful one, plus a little sharpening and definition
  (more for a soft photo, light noise reduction instead for a dark one being brightened).
Everything is capped small, and running it again replaces its settings instead of stacking them.

Everything happens on the phone: photos are decoded, edited and encoded locally, kept in memory until
you save them, and nothing is uploaded. It works offline.

### Collage / Superimpose

Under the Photo Editor (**✏️ Edit · 🧩 Collage · ✂️ Cutout**). Going to Collage from a photo you're
editing puts it (with its edits) in the first empty frame; going to Cutout asks whether to **Trace a
cutout** of it or **Add a Character** to it (it becomes the background in Free / Superimpose, and the
Characters open). Each photo is handed over once (again after new edits).

- **Grid**: pick a layout (2 side by side, 2 stacked, 3, 4, 6 or 9), a shape (square, 4:5, 9:16,
  16:9, ...), spacing, rounded corners and a background color. Drag a photo to reposition it in its
  cell, pinch or use the Zoom slider to crop; **hold it, then drag** to move it to another frame
  (swapping); Replace and Remove act on the selected cell.
- **Free / Superimpose**: set a background photo, then add photos or saved Characters on top. Drag
  to move, pinch (or the corner handle) to resize and rotate; Flip, Forward/Backward, Duplicate,
  Delete and Opacity act on the selected layer. **🎨 Match color** blends the selected layer into
  the background photo behind it (or the background color), from 0 (as it is) to 100.
  **🧽 Erase** a part of the selected layer (brush over it) to show what's under it, the layer below or the
  background photo; **🖌 Restore** brings it back (**Brush size**, **Softness**; ↺ Restore all of it; undo;
  kept with the collage and in what's saved). The **Layers** list (top first, then the background): tap one
  to select it, 👁 to hide or show it, ↑ ↓ to move it up or down.
- **🖼 Overlay image** (in Edit, beside Auto-Enhance and Auto-Crop): the photo you're editing goes to Free /
  Superimpose as the background (the collage takes its shape), and you pick the image to lay over it; then
  erase parts of it, fade it, match its color, and so on.
- Export at 1080–4096 px as JPEG or PNG: Share, Save, or **Edit in Photo** to keep adjusting.
  Work is autosaved.

### Cutout and Characters

Cut an object out of a photo: trace around it with your finger (**Trace**), with undo/redo and an
**Edge softness** slider. **Preview cutout** shows the result on a checkerboard.

- **Your Characters as a folder**: **⬇ Save all…** saves every Character as `Characters.zip`, a
  "Characters" folder of their images with a `characters.json` of their names; on a computer it can
  also write that folder straight to disk, and with Saved Files set up, put it in a "Characters"
  folder in your Drive. **⬆ Install…** puts them back on this phone or another, from the ZIP or
  images, a folder, or Saved Files. Names and order are kept; ones already here are skipped.
- **A thin scroll bar on the right** (phones): the photo takes every touch for tracing, so to scroll
  the page past it, slide along the bar at the right edge. It glides (the page moves about as far as
  your finger, never more than 2.5× it), a tap doesn't jump, and the page (photos too) stops short of
  it, so nothing is under it.
- Press and hold on a photo while tracing, patching or using the wand (or drawing, cropping or
  cleaning up in the editor) just keeps going: no text selection, no "save image" menu.
- **A magnifier under the finger**: while your finger is down (tracing, Patch, Wand, Brush, and in
  the editor Clean Up and Copy From Area, Reverse Fill, and Fashion's color taps), what's under it shows enlarged just above it
  (below it near the top), with a crosshair at the exact spot and the patch or brush size. Slide to
  aim; **the edit happens when you lift your finger** (a patch or brush stroke is drawn as a trail,
  then applied along it).

- **✨ Smart edges** (on unless turned off): a loose finger trace comes in to the object's edge. Only
  a band just inside the trace is looked at, never the middle (so a fruit basket's many colors stay
  whole), and nothing outside the trace is ever added. Working in from the trace, a pixel is cut when
  it looks like the background just outside the trace there and clearly unlike the object further
  in, or, when it looks like both, only if it's the color all round the outside (the background
  proper; so where the trace runs through the object, nothing is cut). Strong edges stop it; a very
  loose trace gets up to three passes. When the object can't be told from its background, the trace
  is kept as drawn. The panel says how much it trimmed.
- **➕ Add to trace:** trace inside your outline around a part to leave out, like the sky under a
  basket's handle. With smart edges, only what looks like the inside of that trace goes; the handle
  it ran over stays.
- **Fixing what's still off**: three tools, all **✨ Auto** by default: they tell the object from the
  background themselves, by **color and texture** (how busy a spot is: smooth sky or skin against
  grass, hair or wicker), from what your trace already holds, and settle the edge where those change.
  **✂️ Cut away** (only takes away) or **↩︎ Keep** (only brings back) can be picked for the next stroke
  or tap; after it, it's back to Auto. While your finger is down, a **magnifier** in the top corner
  shows what's under it, with the patch or brush size.
  - **🩹 Patch fix** (**Patch size** slider): tap, or drag along an edge; every spot along the drag is
    worked out again (the object's and the background's colors and textures, from around the spot,
    from deep inside the cut, and from the whole photo; look-alike neighbours pull together).
    **✨ Refine whole edge** does it all the way round the outline in one step.
  - **🪄 Wand** (**Reach** slider): tap a leftover, like grass between a handle and the fruit, and
    everything joined to it that looks like it goes; tap a part cut off and it comes back (inside your
    trace). On Auto it never spreads into what looks like the other side.
  - **🖌 Brush** (**Brush size**): on Auto a smart brush (under it, each pixel goes with the object or
    the background); with Cut away or Keep, exactly where your finger goes.
- **🗑 Remove trace:** tap a trace or a fix (a patch's ring, a brush or wand dot) to delete it. **Undo** and **Redo** cover every step.

The result can be saved as a transparent PNG, shared, placed on another
photo (opens Collage in Free mode), or saved as a **Character**: a named library of cutouts kept on
the device (IndexedDB) that you can reuse from Collage ("+ Character"), rename, share or delete.

### Write on PDF

Fill in and sign PDFs: **Text** (tap to type; tap text to edit, drag to move), **Signature** and
**Initials**, **Draw**, **Check** ✓ and **Cross** ✗ marks, **Box**, **Highlight**, **White-out**,
and an **Eraser**, with undo/redo and autosave. **Scroll** mode lets your finger scroll the pages
instead of drawing.

- **Saved signature and initials**: draw them once; after that each tap places them (drag to move).
  They're kept on this device only; **Redraw** replaces them and **Forget saved** removes them.
- **Page tools**: each page's corner has a small bar: **Move page up** / **Move page down**, **Rotate page** (a
  quarter clockwise each time; what you've added turns with it), and **Remove page**. Pages are numbered as shown; undo
  takes any of it back; saving writes the pages in that order, turned and taken out (copied as they are, not re-drawn).
- **Extract pages**: in **Save PDF**, "Only these" with pages like `1-3, 5` (numbered as shown; `4-` runs to the end)
  saves just those as a PDF of their own.
- **On a computer**: the pages scroll in their own column and every tool sits in a column beside them, with line icons.
- **➕ Add**: another PDF (its pages go at the end: two PDFs combined into one), or an image on the page
  in view (a logo, a stamp, a photo): drag it to move it, drag its corner to size it, Eraser removes it;
  it's saved into the PDF (PNG transparency kept).
- **Zoom**: pinch with two fingers, or use Zoom out / Fit width / Zoom in (100–400%). Pages are
  re-rendered sharp at the new size.

Saving writes your additions into the original PDF (pdf-lib, vendored, MIT): existing pages are not
turned into images, their text stays selectable, and your typed text is real PDF text too. Rotated
pages (common in scans) are handled. Limits: typed text uses the standard Helvetica font, so
characters outside Western European languages (and emoji) become "?" (the save dialog says when);
password-protected PDFs can be viewed but not saved.

### Scan

Photograph paper documents (camera or library) and get a clean PDF. Edges are found automatically
and the page is flattened; drag the corners to adjust (**Auto** / **Whole photo**). Each page has a
filter (**Clean**, **Gray**, **B&W**, **Original**), rotate, reorder and remove. **Make PDF** at
US Letter, A4 or the scan's own size, then Share, Save, or **Sign / write on it** (opens Write on PDF).

### Draw

A blank canvas to sketch and design on (**Draw** on the home screen):

- **Pages:** square, portrait, phone or landscape (2048 px on the long side), on plain, dotted,
  grid or lined paper.
- **Tools:** pen (its line follows Apple Pencil pressure), marker, highlighter (see-through), eraser
  (takes ink away, the paper stays); line, arrow, box and circle (outlined or filled); text.
  Twelve colors plus any color, size and opacity.
- **Moving around:** one finger draws; two fingers pinch to zoom and move the page; **Fit page**
  brings it back.
- **Undo and redo** for every step, **Clear page** (undoable), **Duplicate**, **Delete**.
- **My drawings:** every drawing is saved on the phone as you go (with a thumbnail) and opens again
  later, also offline. **Save image** saves a full-size PNG to Photos or Files through the share
  sheet. **☁️ Save to Files** puts the PNG in [Saved Files](#saved-files) (your Google Drive folder)
  when that's set up; otherwise it offers to set it up. Nothing else is uploaded.

### Downloads

**Downloads** (its own app on the home screen) takes the address of a video that plays in the browser
(a CDN link ending in .mp4, .webm, .mov…). It has three tabs:

- **Download:** paste a link with **📋 Paste** (it picks the link out of what you copied; an iPhone
  first shows a small "Paste" bubble by the button to tap; or press and hold in the box and tap
  Paste) or type it. It's **checked as soon as it's in**. Kept simple: one line saying it's safe (and
  when a signed link expires), its **size · length**, **⬇️ Download** (then its progress, then
  **💾 Save to phone**), and **six stills** spread evenly through it, each the whole picture at the
  video's own shape, all the same size (quick, small previews, drawn three at a time; never played;
  tap one for a closer look up to the next). **▸ More** has the rest: every minute's still, all it knows (type, picture,
  codecs, site, resumable; a token in the link, tracking removed) and **✂️ Just a part** of an MP4
  (only that part and the file's index are fetched). **✕** clears the link; **+ Queue** queues it and
  clears the box for the next. *Options & privacy* holds "only accept files labelled as video".
- **Queue:** the link on the Download tab (marked **Now**) and every queued one, **numbered in order**,
  each with its size · length (or why it was refused) and, while downloading, its own progress bar;
  tap one for its view. A number gets a **green ring** once it's downloaded, and **fills in green**
  once it's saved to the phone (💾 Save to phone went through; cancelling the share sheet doesn't count).
  **💾 Save all** saves every downloaded file in the queue (the Now one too) to the phone: a few at a
  time, since a phone's share sheet copies every file it's given and too many big videos at once made
  iOS close the app. A file over 200 MB goes alone; the rest are packed by size into the fewest
  batches of up to 200 MB (not in order: two 100 MB files share one) for one share sheet each (an
  iPhone: "Save N Videos"); several batches are listed, each saved with its own tap. Where there's no share sheet for
  files, each is downloaded in turn. The same file downloaded twice (same fingerprint) is saved once, and
  files with the same name get distinct names ("clip (2).mp4"). Every saved number fills in green.
  Each shows **six small stills** side by side under it (drawn in the background, one link at a time,
  and shared with its view). Starting one while another downloads offers **⬇️ Download now** (shares
  the connection: each slower) or **⏳ After the others**. **⬇️ Download all** goes **smallest first**
  (the quickest done first), **several at once** while that's actually quicker: up to three small
  files (under 50 MB) or two medium ones at a time, a file over 200 MB alone; it measures the speed,
  and if downloading together isn't faster on this connection, it goes one at a time. Each download
  holds at most 4 MB in memory, the rest is stored as it arrives.
- **History:** every download (name, size · length, Save or its progress, ✕; the rest under **▸ More**),
  kept on the phone, stored **piece by piece** as it arrives (so a big
  file never has to fit in memory): **⏸ Pause / ▶ Continue**, and a dropped connection or a closed
  app picks up where it stopped (where the site sends byte ranges and the file hasn't changed;
  otherwise it starts over). Each has its **fingerprint** (SHA-256, worked out as it downloads: tap
  it to see it all; paste one from the site to check ✓ / ✗), its **details** read from the file
  (picture size, frame rate, codecs, sound, bitrate), **💾 Save to phone**, **✂️ Save a part** of a
  downloaded MP4 (cut on the phone), **⟳ Download again**, **✕** to remove it, and **🗑 Clear all**. After Clear all it
  checks the app's storage and says so: every downloaded file erased (and how much), or what couldn't be (still
  stored), with ⏳ while it's erasing.
- **Saved means erased:** once a download is saved to the phone (the share sheet's Save, a download on a computer, every
  part of one saved in parts, or Save all), the app's copy is erased from its storage for good (a minute later for a
  computer's download, which reads it from storage as it goes), checked afterwards. Its record stays, marked
  **✓ Saved to the phone · erased from the app** (or why it couldn't be, tried again when the app next opens).
- **Queue:** the size its downloads take on the phone right now ("2.35 GB downloaded in the queue on this phone",
  live as they download), and **🗑 Clear all**: every link out of the queue and what they downloaded (not saved yet)
  erased, checked, with what was freed.

**🔎 Find videos on a page** (a switch, off by default): with it on, a link that isn't a video file
is taken as a web page. It's checked (https, not your own network, not a scam), then sent to **your
own Worker** (the Jobs setup), which fetches the page and answers with only the video files on it
(a `<video>` and its sources, the page's og:video / player stream tags, its structured VideoObject,
links to video files, addresses in its player's settings). Pick one to **Open** (the usual checks,
stills, Download) or **+ Queue all**. Streams in pieces (.m3u8 / .mpd) are counted but can't be saved
as a file, and big video sites that stream or protect their videos have no file on the page to find.
Only the page's link goes to your Worker; the videos still come straight from their sites. (Your
Worker needs its new version deployed once for this: Cloud setup → Cloudflare.) Off, a page's link is
refused as before ("not a video").

**Privacy:** only the video at the link is fetched, straight from its site to the phone: no other
server in between, no cookies, sign-ins or referrer sent, nothing from the page it came from runs.
The links you paste and the queue are kept in memory only, for this visit: they're never written to
the phone, and a link cleared (✕) or removed from the queue is forgotten. A download is kept (its
file and its link, in the app's own storage, to resume and save it) until you remove it in History,
which deletes both. Downloads go on while you use other apps in Command Center (not twice when you
come back to it); on an iPhone they pause while the app is in the background and continue after.

It needs a connection, and it's careful about what it fetches:

- **The link is checked first**, by the same checker as QR. Refused, and nothing fetched: anything
  not https, a name or password in the address, a device on your own network (router, 192.168…,
  .local), a streaming playlist (.m3u8, .mpd) or a file that isn't a video (.exe, .apk, .html, .zip…),
  anything that looks like a scam, and **signed links that have expired**. Cautions (an odd port, a
  short link, a cheap domain ending) are shown and you choose whether to go on.
- **Signed CDN links:** when one stops working is shown ("Stops working in 12 min": CloudFront,
  Google, S3, Azure and Akamai links, and the common exp / expires), and a link carrying an **access
  token** says so (anyone with the link may download it as you: don't share it).
- **Tracking tags** (utm_…, fbclid, gclid…) are taken off before fetching, and it says which; never
  from a signed link (changing it would break it).
- **Only that file is fetched**, straight from its site to the phone: no other server in between,
  no cookies, sign-ins or referrer sent, nothing from the page it came from runs. If the site sends
  it on to another address, that one must pass the check too.
- **It must really be a video**: it stops at once if the site says it's a web page or playlist, or
  if its first bytes aren't a video (MP4/MOV, WebM/MKV, Ogg, AVI, FLV, MPEG-TS), before anything is
  stored. **Only accept files the site labels as video** (a checkbox) also refuses ones the site sends
  as a generic file type. It won't start what there isn't room for on the phone.
- **Sites that don't let apps fetch their files** (no CORS): the previews are shown as paused frames
  instead of stills, and a failed download offers **↗ Open in the browser** to save it from there.


**Too big to save in one go:** a phone's share sheet copies the file it's given, and a video of about 670 MB made
Safari close the page (400–500 MB were fine). So a file over 520 MB (`SAVE_LIMIT`) is saved in parts:
- **An MP4** is cut by time into halves (thirds…, each under the limit) with the same cutter as ✂️ Save a part. Each
  part is a video that plays on its own, made only when its 💾 Save is tapped, straight from storage.
- **Other kinds** go as pieces of the file, to put back together on a computer.

Each part is its own share sheet. Save all does the same for a file that's too big.
### Reader

(In the **Vault**.) Your private files, in folders, encrypted on this phone, opened by themselves while the Vault is open.
- **The figures** at the top: how many files, how big, how many folders (for the folder you're in too), and how much it
  takes on the phone (compressed and encrypted).
- **＋ Add files** (each compressed where that helps, then encrypted), **📁 New folder**, **Select** → Move to… /
  Export / Delete; folders renamed or deleted from their row. Tap a file to look at it (photos, videos, sound, PDFs,
  text: decrypted in memory only), ‹ › for the folder's others, Share / Save / Delete.
- **📤 Export** a folder (or what's picked): one compressed ZIP, folders kept, **locked** (`.ccv`) with Reader's
  password, a different one, or not locked; then 💾 Save to a drive (on a computer), Share → Save to Files → the drive
  (iPhone), or Download. **📥 Import** a package from a drive (Reader's own open with no question; others ask their
  password or recovery key), a ZIP, or any files: in, encrypted, a package of several into a folder of its name.
- **💽 Drive · STORAGE** (a computer's Chrome or Edge, e.g. Windows): connect a drive once (pick the drive or its
  `STORAGE` folder; it's made if missing; remembered, Chrome asks your OK once a session). **🔒 New package from a folder…
  / from files…** packs, compresses (where it helps: photos and videos aren't tried again) and encrypts straight into
  `STORAGE\Name.ccv`, a piece at a time (CCV2, `lib/ccv2.js`: any size, never all in memory; about 400 MB/s for video,
  170 MB/s for text on a fast machine, so the drive itself is usually the limit), with progress, speed, time left and
  Cancel (nothing left behind). The figures: packages and their size; each package opens (Reader's own with no
  password) to show its files and size: look at one, **📂 Take everything out to a folder…** (folders kept), or **📚 Add
  to the library**. Nothing is uploaded: it's all this browser, this computer, the drive. On an iPhone, 📥 Import opens
  these packages too.
- **Encryption:** AES-256-GCM with Reader's own 256-bit key, a random IV for every file; the list of names and folders is
  encrypted too. The key is wrapped by a key of this device the browser won't hand out (so it opens with the Vault, no
  second password), and by Reader's password and a recovery key (PBKDF2-SHA256, 600,000 rounds), shown once at setup.
  Exported packages are the same CCV1 files Saved Files makes and Drive packages are CCV2 (both in `FORMAT.md`);
  `decrypt.py` opens both (`--list` for what's inside) on any computer with the password or recovery key, and `decrypt.html` the CCV1 ones (`web/apps/reader/`, `lib/vault.js`, `decryption/FORMAT.md`).

### Saved Files

(In the **Vault**: reached from Files' settings, behind its own password or Face ID. A photo opened
from it goes to Files → Photo Editor, a PDF to Files → PDF. The Vault can have a **background picture** of yours,
set in it, kept only on this phone.)

**Background pictures and the Vault's picture** (Socials, a profile page, a chat's wallpaper, the Vault's
background, the Vault's round picture): a picked photo opens in the photo editor first. Crop it to the screen's
shape (to start) or any other, or round for the Vault's picture. Drag it into view, pinch or slide to zoom, turn it,
and add filters and adjustments. **✎ Edit** opens it again later from the original photo, which is kept too, so
cropping again never loses any of it (`web/lib/bg-image.js`).

- **★ Favorites.** ☆ on a file stars it (★ takes it off); **★ Favorites** shows the starred ones as cards in two
  columns, about four to six on a phone's screen (scroll for the rest): each its picture (a photo; a video's frame
  with a row of four stills from all through it under it; any other file its kind's icon), its title (the file's
  name to start) and, if you add one, a description: tap a card to change them, open the file, or unfavorite it.
  Drag a card's ⠿ (or ← → on it) to put the ones you like most first: they fill the columns from the top. Kept on
  this phone (list, titles, order and the pictures made from each file), so they show offline too
  (`web/tools/saved/favorites.js`).
- **🔎 Search.** Next to ★ Favorites: every file seen in Saved Files (each folder's list is noted as it's opened,
  or all of them with **⟳ Look through every folder**), found by words in its name or folder, by kind (Photos,
  Videos, Documents, Other), by person (the character matches) and by date (this week, month, year, older), with
  their small pictures and 👤 marks. It works offline (opening a file needs the connection); **Folder** goes to
  where it is. The list is kept on this phone, encrypted with Saved Files' key when encryption is on (searchable
  once it's unlocked) (`web/tools/saved/search.js`).
- **🔎 Scan for characters.** Reads a batch of the folder's photos and videos (all, or the ones you tick) on the
  phone: a photo once, a video at 12 stills from all through it. **Every face**, not just the biggest: the detector
  sees a 608 px picture, so a group's faces get small in a wide or big photo, so it looks in passes (the whole
  photo; for a wide or tall one, square pieces across it; when the faces are small, pieces half that size, where a
  face in the back is twice as big), keeps each face once, and describes each from a close-up of it; a face is kept
  only when its close-up confirms it (a hand or a sleeve a far-off pass took for one isn't). Each face found is compared with your Socials
  accounts' faces (each account's profile photo, and its posts': a post with only its poster in it is that account;
  in a post with several people, each face goes to whoever of the poster, those tagged and accepted collaborators
  it's clearly closest to), and who it might be is suggested, with how sure ("@amy · 92% likely"). To check by,
  each file shows its picture (a video four stills from through it) and each suggestion the face found beside the
  account's profile photo. A face that's nearly someone but not clearly (a little further off than a match, or
  about as close to two people: often a group's face in the back, smaller or turned) is suggested too, marked
  **maybe** in amber. Answer each with **✓ Yes** (green), **? Maybe** (amber) or **✕ No** (red): ? keeps it in
  **⚙ Character matches → ? Maybe**, to answer Yes or No there later or **🔁 Scan again** (its files found and matched
  afresh, with all you've said since); a Yes or No anywhere takes it off. **✕ No** means the first match was wrong,
  so it tries again: the next closest of your accounts for that face (when one is near) is offered right below it to
  answer too, and the file goes on **⚙ Character matches → 🔁 Rescan**, to **Scan again** (one, or all of them) for who
  it really is; the accounts you said No to are never suggested for it again. A file leaves Rescan once it's scanned
  again or you say Yes for it. Yes puts the file on that account in Socials as a
  **draft, waiting for your OK** (nothing is shared until you share it there), and marks the file **👤 @amy** in
  Saved Files. A file with several of your accounts in it can match each of them (say ✓ to each: the first has the
  draft and each after is added to it as a collaborator, tagged, so it's one post with them all; the file is marked
  **👤 @amy, @bo**). Chips above the list (and in ★ Favorites) show only one person's files (a file with several
  people is under each). Photos and videos saved
  from the phone are scanned as they're saved (from the files picked, nothing downloaded again), with a note to
  review any that might show your accounts. Socials' data is encrypted on the phone, so scanning asks to unlock
  Socials once a session if Socials hasn't been opened: **🔓 Use Face ID** (when it's set up for Socials) or the
  Socials password. When a suggestion's file has several people in it, **🔍 Rescan: pick the face** shows each of
  their faces: tap the one meant, and it's matched again on its own ("94% likely (this face)", or that it looks more
  like another of your accounts) before you say ✓ or ✕, which then use that face. **Not scanned yet (n)** ticks only
  the files never scanned. Scanned files keep a small picture on the phone,
  shown in place of their icon. **⚙ Character matches** lists the confirmed ones by account, each removable
  (`web/tools/saved/scanner.js`).
  It learns from your answers: each ✓ adds that face to the account's known faces (from more angles, so it's found
  more often), and each ✕ remembers that face isn't that account (it isn't suggested for it again, here or for
  Socials' own collaborators). Up to 24 of each per account, kept with Socials (encrypted).
  **👥 Unknown people** (a tab in ⚙ Character matches): faces that are none of your accounts, gathered as you scan
  and grouped by person across files (the most files first, each with its clearest face and a few others).
  **＋ Make a Socials account** makes one from a group (a username, a name, Friend or Celebrity): its clearest face
  is the profile photo, its other faces are learned, its files are matched to it (and, if you tick it, put in its
  drafts), and later scans know it. **🏷 Identify** says who a group is supposed to be, one of your accounts already
  in Socials: its faces are learned as that account and its files matched to it. **Not someone** sets a group aside (its faces keep joining it, hidden; bring it
  back any time).
  **📊 Stats** (a tab in ⚙ Character matches): the folder's photos and videos scanned, not scanned yet and in all
  (with a bar), the files scanned in all folders, the files identified as each character (most first), and the
  unknown people not identified yet.

**Files → Saved Files** keeps files in your own Google Drive folder: the folder that holds your
"Saved Files" spreadsheet. A small Google Apps Script in that spreadsheet
([`apps-script/saved-files.gs`](apps-script/saved-files.gs)) does the Drive work, so the app needs no
Google sign-in, API key or client secret, and nothing about your Drive is in this repository.

- **Save files to Drive** (any kind, up to 25 MB each; a bigger one asks: **don't save it**, or **save it as split
  files** in a folder "<name> (parts)", each under 24 MB: a video as equal-length clips that each play on their own,
  remade on the phone; anything else, or a video this phone can't read, as equal parts of its bytes, `name.part1of3`…,
  in order; `lib/split-file.js`), see them listed newest first, **Open** them
  (photos and PDFs show right there), **Edit** a photo in the photo editor, **Write on** a PDF,
  **Save to phone**, or **Delete** (to Drive's trash, for 30 days). Each save is logged in the
  spreadsheet's "Saved Files" sheet (when, name, type, size, from which app, link; and when it was
  deleted). Draw's **Save to Files** saves there too.
- **Folders** (with version 3 of the script): **+ New folder** (in the main folder, or inside the
  folder you're in), tap a folder to open it (the path at the top takes you back up), **Rename** or
  **Delete** a folder (with everything in it, to Drive's trash), **+ Save files here** into the open
  folder, and **Move** any file to another folder or back to the main one. **Move** on a folder (script
  version 4) takes it, with everything in it, into another folder or back to the main one (never into
  itself or a folder inside it).
- **Colour-coded icons:** each file shows a coloured tile by kind, with its extension: photos green,
  PDFs red, videos purple, audio orange, spreadsheets teal, documents blue, slides dark orange,
  archives brown, text and code steel blue, anything else grey; folders are yellow, locked files dark. They're real Drive folders
  inside the Saved Files folder, so they look the same in Drive; the script only reaches folders and
  files inside that folder. With encryption on, the files in folders are encrypted like any other, but
  **folder names are not** (Drive shows them as you named them), so don't put secrets in a folder name.
- **Updating the script** (for new features; folders need version 3, moving folders version 4): paste the new
  `apps-script/saved-files.gs` over the old one and save, then Deploy → Manage deployments → ✎ edit →
  Version: **New version** → Deploy. The web app URL and the access key stay the same; in Settings,
  **Save and check** shows if the script is older than the app expects.
- **Setup, once:** open the spreadsheet → Extensions → Apps Script; paste in
  `apps-script/saved-files.gs` and save; run **setup** once (allow access) and copy the access key it
  shows in the log; Deploy → New deployment → **Web app**, Execute as **Me**, Who has access
  **Anyone**; copy the web app URL. On the phone: **Settings → Saved Files** → paste the URL and the key →
  **Connect**. The folder and spreadsheet stay **Restricted**: nothing is shared.
- **Why "Anyone":** the phone calls the web app without signing in to Google; the access key is what
  keeps everyone else out (every request without it is refused, and the script only touches files
  in that one folder). The URL and key are kept only on your phone. To lock a phone out, run
  **setup** again (a new key) and reconnect the phones you want.
- **Encryption** (Settings → Saved Files → 🔒 Turn on encryption): files are encrypted on the phone
  before they go to Drive, so Google, the script and the spreadsheet log only see scrambled data,
  under scrambled names (`ccv.…`; the spreadsheet logs those). AES-256-GCM (which also catches any
  change to a file), with a random data key per vault that's kept in Drive only wrapped twice: by a
  key made from your password (PBKDF2-SHA-256, 600,000 rounds, slow to guess on purpose) and by one
  made from a **recovery key** (160 random bits, shown once when you turn it on; keep it in a password
  manager or written down). You unlock once per session (password or recovery key); the key is kept
  in memory only, so closing or reloading the app locks it again (**🔒 Lock** does it now). **Change
  password** keeps every file as it is; **New recovery key** replaces the old one. Files saved before
  encryption show "not encrypted" with **🔒 Encrypt** (or **Encrypt all**): an encrypted copy is saved
  and the plain one goes to Drive's trash. Each file also carries the wrapped key, so **Open an
  encrypted file** (in Settings) opens a downloaded `ccv.` file with just the password or recovery key,
  on any device and in any browser, with nothing uploaded. Without the password and the recovery
  key, the files can't be opened by anyone, including you (`web/lib/vault.js`).
- **Back up the extras kept on this phone** (Settings → Saved Files): what's kept only on the phone and nowhere
  else (★ Favorites with their titles, order and pictures, files' small pictures, character matches, background
  pictures, the Dock, Socials' and the Sports front's settings, the scanner's unknown people) in one file, `cc-extras-YYYY-MM-DD.ccx`, encrypted
  on the phone with a backup password of your own (PBKDF2-SHA-256, AES-256-GCM): put in a **Backups** folder in
  Saved Files, or saved to the phone. Restore from the newest in Saved Files or from a file, with the same
  password (`web/lib/extras-backup.js`). Socials itself and the Vault's and Saved Files' own files aren't in it:
  they're in your Drive already, encrypted. **Every week, by itself** (a switch there, set with the backup password
  once): a backup goes to Backups once a week when the app's opened online, and only the newest 4 are kept. The key
  made from that password stays on the phone, unusable outside the app (non-extractable); restoring still asks
  for the password.
- **📲 Setting up a new phone?** (Settings → Saved Files, once it's connected with its URL and key): one password
  brings everything back from your Drive: Saved Files' encryption unlocked, Socials joined (its accounts and posts
  come down when it's opened), the newest backup of the extras restored, and the Vault given the same password
  (untick to set its own). Each part shows how it went; one with a different password asks for it
  (`web/lib/new-phone.js`).
- **Decryption kit** (`web/decryption/`, also saved to a **Decryption** folder in your Drive when you
  turn encryption on, or with **💾 Save decryption kit to Drive** in Settings): three ways to open
  your files if this app ever stops working, each needing only a `ccv.` file and your password or
  recovery key. **decrypt.html** is one page with no connection to anything: open it in any browser,
  even offline, pick the files, enter the password. **decrypt.py** does the same on any computer with
  Python 3 (`pip install cryptography`, then `python3 decrypt.py FILE…`). **FORMAT.md** describes the
  file format byte by byte, so any programmer could write a decryptor. The kit holds no keys, so it's
  safe to keep anywhere (they're plain files in Drive). The kit goes into its own folder with the
  current Apps Script; a script from before that keeps it in the main folder as "Decryption - …"
  (update it: paste the new `apps-script/saved-files.gs`, then Deploy → Manage deployments → edit →
  New version; the URL and key stay the same).
- It needs a connection; the rest of Files works offline. Requests go as plain-text JSON, which
  Apps Script web apps accept from a web page without a CORS preflight.

### QR & Barcode

(In **Files → Scan → ▦ QR codes**.)

**Scan** with the camera (live) or from a photo or screenshot (several codes in one picture are
listed). QR codes, Data Matrix, Aztec, PDF417 and product barcodes (UPC/EAN/ISBN, Code 128, ...) are
read on the device with ZXing-C++ (WebAssembly, vendored). **Nothing opens by itself**: you first
see what the code holds:

- **Links** get a safety check on the phone, without visiting the site: the real site name in bold
  (`paypal.com.`**`secure-login.ru`**), look-alike spellings (`paypa1`, Cyrillic letters), brand names
  in the wrong place, disguised `user@host` addresses, number-only or local addresses, unencrypted
  http, short links and QR-code services that hide the destination, links forwarded inside other
  links, risky downloads (iPhone configuration profiles, app installers), sign-in and
  parking/toll-payment pages, scam-heavy domain endings and tracking tags. The verdict is
  **No warning signs found**, **Be careful** or **Don't open this**. Opening a risky link asks first.
  **Open without tracking** strips `utm_*`, `fbclid` and similar tags.
- **Check where it leads** (optional, tap to run): with the Jobs setup, your Worker opens the link
  from Cloudflare, not your phone. It follows every redirect (HTTP, refresh tags, simple script
  redirects; never into local-network addresses) and reports each hop, the final page's title, file
  downloads, each domain's registration date (brand-new domains are a top scam sign) and, if you add
  the optional `GSB_API_KEY` Worker secret, Google Safe Browsing matches. The site does see a visit
  (from Cloudflare). Without a Worker, the phone only looks up the domain's age (RDAP).
- **Wi-Fi** (password hidden until you tap Show, copy buttons), **contacts** (Add to Contacts),
  **events** (Add to Calendar), email, phone, text messages (warns about premium and short-code
  numbers), map locations, product barcodes (check digit, web search), two-factor setup codes and
  payment codes (warnings, no open button), app links and enterprise app installs (blocked).
- **History** of scans stays on the phone; it can be turned off or cleared. Wi-Fi passwords are
  masked in the list.

**Create**: Link, Text, Wi-Fi, Contact (vCard), Email, Phone, Text message, Location (Apple Maps,
Google Maps or `geo:`, with "use my current location"), Event and Social profile (Instagram, TikTok,
X, YouTube, ...). Style it: colors (with contrast warnings), see-through background, square/rounded/dot
modules, square/rounded/circle corners, a logo or photo in the middle, a caption underneath, border
size and error correction. Every design is **test-scanned** as you edit ("✓ Scans correctly"). Save
as PNG (1024 px) or SVG (any size), share it, or keep it under **Saved** (e.g. your home Wi-Fi). Codes are
static: the content is in the code itself, with no QR service in between, so they never expire.

**App codes** (Saved → 📇 App codes): your apps' "add me / pay me" codes (Snapchat, Venmo, Cash App,
PayPal, Zelle, Instagram, TikTok, WhatsApp, Facebook, LinkedIn, X, Telegram, Discord, Spotify, or any
other) kept as cards to show someone in person or share as a picture. **+ Add from screenshot**: take
a screenshot of the code in the app, pick it, and the code in it is read on the phone; the app and
your handle are worked out from it (`https://venmo.com/u/Alex-Fox` → Venmo, @Alex-Fox), and the code
is redrawn sharp on a card in the app's colors with its name, your name and handle (only the apps'
names and colors are used, not their logos; white text gets a thin dark outline, so it reads on
Snapchat's yellow). If the picture has no QR code in it (Snapchat's ghost
Snapcode, for one), the picture itself goes on the card. Tap a card to show it big, **Share** it as a
PNG (1080×1440), **Open in** the app, edit or delete it. Cards stay on the phone.

### Developing the tools

```bash
npm run vendor          # re-copy web/vendor from node_modules (after upgrading pdfjs-dist / @jsquash/webp)
npm run precache        # regenerate the offline file list in web/sw.js (a test fails if it is stale)
npm run test:web        # browser tests in Chromium: conversions, WebP encoder, offline mode
npm run typecheck       # TypeScript checks the files marked // @ts-check (tsconfig.check.json)
node scripts/score-swaps.mjs <folder>   # FM's face swaps on your own photos, scored (see below)
```

**Finishing touches** (`web/tools/editor/fit-finish.js`): above the brows, the photo's **own
forehead** shows through more and more toward the hairline (its texture, shading and stray hairs),
so the new face sits in that head instead of a big blank forehead of its own; and **color blotches**
on its skin (a sunburned nose, flushed cheeks, a patch the recolor turned purple) are brought back
toward its skin's tone, its brightness kept, so freckles and marks still show as marks (eyes, brows
and lips left as they are).

**Scoring FM's swaps** (`scripts/score-swaps.mjs`, `web/tools/editor/swap-score.js`): give it a folder
with one folder per pair, each holding `base.jpg` (the photo to change) and `char.jpg` (the new face).
For each pair it runs ⚡ Quick Swap in the real app (a local browser, offline), finds the faces again in
the result, and prints its numbers, each 0 when perfect: **aligned** (how far the result's landmarks
are from the base face's, as a share of the eye spacing: ~0.05 is close), **inner** (the same for the
eyes, brows, nose and mouth only, leaving out the jaw, which is the new face's own when its shape is
kept), **shape** (how much the new
face's own proportions changed, eye size, nose, mouth width and so on: ~0.05 is itself, 0.1 or more
looks reshaped) and **seam** (how much busier the picture is along the edge of what was put in than the
photo was there: ~0 can't be seen). Any `result*.jpg` in a pair's folder is scored too, so earlier or
other results can be compared. The seam number is steadier on the swaps it runs itself than on saved
JPEGs (their compression noise blurs where the change begins). The photos stay where they are; `--json
out.json` saves the numbers, `--save <folder>` each swap's result image (to look at).

Add a tool: create `web/tools/<id>/<id>.js` exporting `mount(host)` (return an unmount function),
add it to `web/tools/index.js`, and run `npm run precache`.

## Links (in the Vault)

**🔗 Links** (`web/apps/links/`) keeps links to open again, **encrypted** and **synced** to your other devices.

- **Encrypted with the Vault** (`web/lib/vault-key.js`, `links-store.js`):
  - The Vault has a data key, a random AES-256-GCM key. It's never stored as it is: it's locked with a key made
    from the Vault's password (PBKDF2-SHA-256, 310,000 rounds) and, where the Vault's Face ID passkey can keep a
    secret, by Face ID too.
  - The key opens when the Vault opens (the lock's hooks in `hidden-lock.js`), stays open in that tab while the
    Vault is open, and is forgotten when it's locked.
  - Links keeps everything with it, encrypted: links, notes, covers, folders and stars, on the phone (IndexedDB
    `links.enc`). The old unencrypted list is brought in and removed the first time.
  - A Face ID set up before this can't give the key, so Links asks for the Vault password once. Vault → 🔑 Let
    Face ID open Links too then makes it keep the key.
- **Synced to Saved Files** (your Drive, `Vault/links.ccl`), by itself:
  - A sync runs after each change, when Links opens, when you're back online, and every minute while it's open.
  - The file holds the links encrypted, plus the data key locked with the Vault's password. Any device of yours
    opens it with that password: the first time, it asks for the Vault password used on the other device, then
    uses the same key.
  - Copies from two devices are merged link by link (`mergeStates`): each as it was last edited, deletions kept.
  - Drive only ever holds encrypted data. The data key there is only as strong as the Vault password, so a long
    one is better.
- **Adding:** paste a link (or several) into the box and it's added: no button (Enter works too, and so does a
  whole link typed). 📋 pastes from the clipboard. 🖼 finds links in screenshots, read on the phone (Tesseract,
  offline: `links-ocr.js`):
  - each link found is listed to check, with the line of the screenshot it was on, a box to correct it and a tick;
  - a link wrapped onto the next line is joined again;
  - misreadings are put right ("http5://", spaces around dots and slashes);
  - bare addresses count only with a known domain ending;
  - cut-off links ("…") and ones already saved are flagged.
- **Rows:** compact, about nine to a phone screen. A row has:
  - a small cover, or a colored initial;
  - the title, with its **stars** as colored badges of their initials (★WL);
  - in small print, the length, the site and the views (👁);
  - ★ to make it a favorite, and ⌄.

  Covers, titles and lengths come from the link's own site (`links-meta.js`):
  - YouTube: oEmbed title and thumbnail (YouTube doesn't share a video's length this way).
  - Vimeo and Dailymotion: title, length and cover.
  - TikTok: title and cover.
  - Video files: length and a frame. Pictures: themselves.
  - Other pages: their og: tags, when the site allows it.
- **Folders and stars:**
  - Folders sort links; a link can be in several.
  - Stars are named tags (Watch later, Funny…), each with a color.
  - **Stars from titles:** when a link's title is found, typed or pasted, each star whose name is in it (whole words,
    any case) is put on the link. A new star goes on the links already titled with it. A star taken off a link by hand
    isn't put back.
  - Above the list, chips show All, ★ Favorites, each folder (and No folder) and each star, with counts.
  - A link added while one is showing goes in it.
- **⌄ Details**, hidden until asked:
  - notes (saved as you type);
  - **Folders**: a checkbox each, and ＋ Add folder;
  - **Stars**: a dropdown with a checkbox each, and ＋ New star;
  - the title to edit, or 📋 to paste it from the clipboard; the address (#n), and views and dates;
  - **Open in** any browser, once;
  - Copy, Find details, Reset views and Delete.
- **Opening:** a tap opens the link in the browser chosen in ⚙ Settings, and counts the view. The choices are Firefox,
  Firefox Focus, Safari (`x-safari-https://`), Chrome (`googlechromes://`), Brave (`brave://open-url`), Edge, or this
  browser. If that browser isn't installed, Links says so.
- **🔒 Private mode:** one switch in ⚙ Settings, on by default, for whichever browser is chosen.
  - Firefox and Brave are asked for a private tab by their link (`&private=true`).
  - Firefox Focus is always private.
  - Safari, Chrome and Edge can't be asked by another app, so Settings shows the one step in that browser that makes
    links from other apps open privately. For Chrome that's "Ask to Open Links from Other Apps in Incognito"; for
    Safari and Edge it's leaving them in a private tab.
  - This browser (Command Center's own) can't open private tabs, and Settings says so.
- **⚙ Settings:** the default browser; folders and stars (rename, recolor a star, delete); and the encryption and
  sync status, with ☁ Sync now.
- **Order and search:** 👁 Views, ⏱ Opened, 🕒 Added or A–Z, favorites first. Search looks in titles, sites,
  addresses and notes.

Tests: `test/links.test.js` (cleaning, kinds, numbering, lengths, order, browsers and Private mode, stars from titles, initials, merging, the Vault key;
links found in text read off a screenshot) and the Links browser tests in `test/browser/vault-links.e2e.js` (saving,
opening, order, notes, kept encrypted; links from a screenshot; folders and stars, encrypted sync to Saved Files, and
a second device opening them with the Vault password, its edits coming back).

## Passwords (in the Vault)

**🔑 Passwords** (`web/apps/passwords/`) keeps your logins, two-factor codes and recovery codes, **encrypted** and
**synced** like Links. Its rules are in `passwords-core.js`.

- **Encrypted and synced** (`passwords-store.js`, on the shared `web/lib/vault-sync.js`, which Links uses too):
  - Everything is encrypted with the Vault's data key, on the phone (IndexedDB `passwords.enc`) and in Saved Files
    (`Vault/passwords.ccl`).
  - Changes sync by themselves and are merged entry by entry.
  - Another device opens them with the Vault password. When a phone takes another device's key (through Links or
    Passwords), everything the Vault keeps on it is re-encrypted with that key.
  - Nothing is ever sent anywhere unencrypted.
- **Rows:** the site's initial, the title, then 👤 the user name and 🔑 •••• (each a tap to copy) and, with
  two-factor on, the code now with a ring for its seconds left (a tap copies it).
  - Copied passwords and codes are cleared from the clipboard after 45 s where the phone allows it.
- **⌄ Details:**
  - title, user name, and the password shown or hidden;
  - 🎲 to make a new password;
  - its strength (an estimate in bits, with why it's weak: common words, runs, repeats, length);
  - a warning when the same password is used elsewhere;
  - the website;
  - two-factor (see below), recovery codes, notes, ☆ favorite and Delete.
- **Two-factor codes** (TOTP, RFC 6238; HOTP counters too; SHA-1/256/512, 6 or 8 digits), checked against the
  RFCs' test vectors. Add them from:
  - **📷 a photo or screenshot** of the site's QR code, read on the phone with the QR tool's decoder;
  - its `otpauth://` link;
  - the secret key itself.

  **📷 Scan 2FA** on the main screen adds an entry straight from a QR code. Google Authenticator's export
  (`otpauth-migration://`) brings every account in it at once.
- **Recovery codes:** paste them in, tick them off as you use them, and copy the next unused one. It shows how many
  are left.
- **🎲 Generator:** random passwords (8–64 characters, chosen sets, look-alikes left out) or passphrases (3–10 words
  from the EFF's short word list, CC BY 3.0 US, in `words.js`). Copy one, or start a new login with it. Everything
  is made with `crypto.getRandomValues`, without bias.
- **🛡️ Check:** weak passwords, passwords used more than once, logins without two-factor, and entries with few
  recovery codes left. It runs on the phone.

Tests: `test/passwords.test.js` (RFC 4226/6238 vectors, otpauth and migration parsing, the generator, strength,
merging, recovery codes) and the Passwords browser test in `test/browser/vault-links.e2e.js` (a login, a new
password, two-factor from a secret and from a QR screenshot, recovery codes, Check, kept encrypted; and a phone's
own passwords still opening after it takes another device's key).

## Editor (in the Vault)

**🪄 Editor** is one app for what's done to people in photos (`web/apps/vedit/`), with five ways of its own along its
top, each a large button with its icon and what it does: **🎭 Faces** (FM, below), **👕 Fashion**, **🎨 Reverse
Fill**, **🩹 Blemish** and **🔤 Text Removal** (below). Under them, the steps of the one open, numbered, the one you're on lit in its colours and the ones done ✓:

- Faces: 1 📷 Photo · 2 🙂 Find faces · 3 🎭 Swap or insert · 4 🎚 Fit & blend · 5 💾 Save
- Fashion: 1 📷 Two photos · 2 ✂️ Pick the piece · 3 🧍 Put it on · 4 🎚 Fine-tune · 5 💾 Save
- Reverse Fill: 1 📷 Photo · 2 👕 Choose the area · 3 🎯 Pick the color · 4 ✨ Remove & fill · 5 💾 Save
- Blemish: 1 📷 Photo · 2 🩹 Tap or drag · 3 ✨ Fixing · 4 💾 Save
- Text Removal: 1 📷 Photo · 2 🔎 Find text · 3 ☑️ Choose · 4 ✨ Remove · 5 💾 Save

and a line saying what to do now (always three lines tall, so the photo under it never jumps). Each tool says which
step it's on (`reportStep` in `lib/adjust.js`, an `edit-step` event the Editor listens for). Every adjustment is framed
the same way (`adjustBox` in `lib/adjust.js`): its icon and name with the value beside it, the slider, what its two
ends mean ("Only that exact color" … "Similar shades too", "Crisp" … "Soft"), and a line saying what it does; the
colors drawn on the photo are said in words beside it (`zoneKey`: "The top", "Where it looks", "What will go").
**◑ Before**, held, shows the photo as it was in each. In Reverse Fill and Fashion the clothes found are highlighted on the photo,
each in its own color with its name on it, to tap (in Fashion: on the piece's photo, the piece to take; on the base,
with 👆 Tap what it goes on, what it goes on; 🟦 Hide / Show the clothes found to tap colors instead). Each way keeps its own address (`#/fm`, `#/fashion`,
`#/refill`, so links, recents and Socials' Open in… go straight to it) and its own photo; the Vault's Editor case
(`#/vedit`) opens the one used last.

## Blemish

**🩹 Blemish** (a way of the Vault's Editor, `#/blemish`) is a spot fix: **tap** a spot, or **drag across** text, a
logo, a watermark, a mark or a stain, and let go. It's taken out and the space rebuilt from the photo around it, as
one undo step (hold ◑ Before to compare). It works entirely on the phone, from the photo alone (no service, no
connection), in a worker so the screen keeps going, and it never blurs (`web/tools/editor/blemish.js`):

- **The spot** (`spotMask`, with 🎯 Snap to the spot, on at first): what in your stroke the photo around it can't
  reach. The surface is followed in from all around the stroke a pixel at a time wherever the color changes only a
  little from one pixel to the next (no more than the surface's own steps, measured around the stroke: shading,
  folds, grain). Text and marks have sharp edges, so what's behind them is never reached: that's the spot. Each such
  patch is kept only if a good part of it is unlike the surface right around it (a pocket of shirt boxed in by folds
  isn't a mark), the rest of a letter just past the stroke's edge is taken too, and the spot is grown by its soft rim
  (anti-aliasing, a shadow). White letters on a white T-shirt crossing the stroke: the letters go, the T-shirt stays.
  With nothing (or nearly everything) standing out, or Snap off, the whole stroke is rebuilt.
- **The fill** (`blemishFill`): rebuilt coarse to fine over an image pyramid. A first guess at the coarsest size is
  built from the edge in (onion peeling: ring by ring, each missing pixel from the best-matching patch of what's
  known around it). Then at every size each 7×7 patch over the hole is matched to the most alike whole patch around
  it (PatchMatch: random guesses, spread to neighbours, searched nearer and nearer), compared by color and by the
  slope of the light (so edges and lines carry on through), nearer patches preferred (what's behind a spot is most
  often what's beside it; the room it copies from is sized by how thick the spot is, so a line of text takes from
  above and below it), and each pixel is the weighted vote of every patch over it, a few rounds a size (as in
  Wexler et al.'s completion); the last votes are sharpened so the texture stays crisp.
- **The seam** (`seamless`): the fill is put in by its gradients (Poisson / seamless cloning). What the patches made
  of the ring just outside is compared with the photo there, and that difference is spread smoothly over the hole (a
  Laplace solve), so light and color meet the photo exactly at the edge while the texture inside stays as built.
- **The grain**: where the fill came out smoother than the photo around it, the fine detail of the very pixels it
  was copied from is added back, scaled to the photo's own grain.

Brush size is framed like every adjustment (A speck … A wide stroke; a fine line at first, 9 px); while you draw,
the magnifier above your finger shows the line you're drawing over the photo, close up (Clean Up's too); the area
being fixed shows pink with moving stripes until it's done. On a phone a fix takes a second or a few, more for a big area. Tests: `test/blemish.test.js`
(the spot, the fill against the photo without the text: texture, light, no seam, the same each time) and the Blemish
browser test in `test/browser/face.e2e.js`.

## Text Removal

**🔤 Text Removal** (a way of the Vault's Editor, `#/textrm`) takes text off a photo, just its letters, and shows
what's behind them (Blemish, above, blends away an area; this is for text). On the phone, offline: the reader is
Tesseract with its English model, bundled with the app (`vendor/tesseract`).

- **Found and suggested first.** As soon as a photo is in, its text is found and listed under the photo, each line
  a card with a picture of it, a number, and what it reads ("SALE 50% OFF"), highlighted on the photo in its own
  color. All are ticked to take off; tap a card, or the text on the photo, to leave it in (☑ All / ☐ None).
- **How it's found** (`web/tools/editor/text-find.js`, `text-ocr.js`): letter-like shapes are looked for in
  brightness and in color (red–green, blue–yellow: red letters over hair and a wall are redder than both). They
  are pixels darker or lighter than the photo around them (a local mean and spread), joined into shapes. A shape
  counts as a letter when it's a sensible size, neither a solid block nor a scatter, sharp-edged, and drawn with an
  even stroke (a distance transform along its ridges). Letters side by side, of one height and baseline, make a
  candidate line. Each candidate is then **read**: its letters are drawn clean, black on white, each kind (white
  letters, their dark outline, their color) on its own, and read by Tesseract. Only real words count, and the
  rules depend on length. A short word must read the same again at another size: a shape that only looks like
  letters reads differently each time, and a word taller than its letters was read off something else. A line's
  unread letters between and just beside its words (a "50%" between "SALE" and "OFF") go with it.
- **Just the letters** (`lineFromWords`, `lineMask`): within each word read, the letters are the kind of shapes
  that sit inside its box, about as many as its characters, and stand out most from the colors around the words;
  outlined letters take their outline too. A threshold in the letters' own channel then gives their full-size
  pixels, plus a small rim (anti-aliasing). The holes in letters and the gaps between them stay as they are.
- **Drawn along by hand** (`textUnder`): text the list missed is drawn along with a fine pen (or circled). The
  letters the line touches are found in the area around it, each one whole even past the line, with their
  neighbours on the same line. Only those letters are added to the list, not the area drawn over.
- **⬚ Box around** (beside ✏️ Draw along): drag a box around text. The letters inside it are found
  (`textInBox`), any size that fits, in lines of letters, of the kind that stands out from the box's own edges and
  what's around it. Only those letters are taken, not the box; its background stays. What the box reads, if
  anything, labels its card.
- **🧩 Examples of the text**: add crops of text like what you want gone (a watermark, a caption style, a logo's
  words), from this photo or others. They're kept on the phone (`textrm.examples` in IndexedDB, up to 12) and used
  for every photo. Each is looked at (`exampleFeatures`: its letters, their Lab color and their shape scaled to a
  24 px-high template) and read. Each candidate line of a photo is compared with them (`likeExample`: the kind of
  its letters nearest the example's color, the color difference, and the shapes correlated when about as long for
  their height). Those like an example are read first and need fewer sure letters to count. A line that reads the
  same as an example (`sameText`: case and marks aside, within 30% edits) counts as like it too. A line very like
  one, even unread, is suggested from its letters as found. Such cards say 🧩 Like example N and are listed
  first; when there's a choice, the letters nearest the example's color are the ones taken.
- **✨ Remove text**: each chosen line's letters are filled in turn, from the photo around them, by Blemish's fill
  (patch synthesis, the seam by gradients, the grain matched), in a worker. All of it is one undo step.

Tests: `test/text-find.test.js` (letters found, not the surface's grain; a word's mask is just its letters, holes and
gaps kept; a line drawn finds the letters it touches, whole; words told from noise) and the Text Removal browser test
in `test/browser/face.e2e.js` (the text read and listed, left in, drawn along, taken off, the stripes behind it
rebuilt, undone; a box taking one word and not the other; an example crop finding text like it, kept).

## Background Remover

**✂️ Background Remover** is a way of the Vault's Editor (`#/cutout`, `web/apps/cutout/`). It cuts a photo's subject
out of its background by itself and makes it a sticker, all on the phone. (Files → Photo Editor → Cutout is the
other kind: you trace around something by hand.) The rules are in `web/tools/editor/cutout-core.js`.

- **Finding the subject** (`web/tools/editor/cutout-worker.js`): a background-removal model run on the phone by the
  bundled Transformers.js, on the graphics chip with WebGPU where there is one, else WebAssembly. There are two
  models to choose from:
  - **⚡ Quick:** ORMBG, Apache 2.0, about 44 MB quantized. Good on people, pets and things.
  - **💎 Best:** BiRefNet lite, MIT, about 115 MB. Sharper on hair and fine edges.

  Each downloads from Hugging Face once, after you tap to allow it, and is kept by the browser, so it works offline
  after. The worker's network is fenced in to that model's own files (the Socials AI guard) and to nothing once it's
  here, so the photo never leaves the phone. Photos are worked on at up to 1,600 px.
- **🖌 Touch up:** 🖌 Keep and ✖ Erase brushes (soft-edged, any size; a fast drag leaves no gaps), shown over the
  photo faintly so what to bring back shows. ↶ Undo (20 steps), and ↺ As found.
- **✨ Sticker:**
  - an **outline** in white, black, yellow, pink, sky or lime, any width, round at corners (from a distance
    transform);
  - a soft **shadow**;
  - **trim to the subject**;
  - a clear, white or colored **background**;
  - the edge moved in or out (exactly, by distance) and made sharper or softer.
- **💾 Save PNG** (the share sheet, so Save Image or Messages, or a download) or **📋 Copy** to paste as a sticker.

Tests: `test/sticker-cutout.test.js` (brush, edges moved exactly, bounds, outline distances, the sticker's layers)
and the Background Remover browser test in `test/browser/face.e2e.js`, with the model stood in for.

## FM (FaceMask)

Everything for faces, an app of its own on the home screen (`web/apps/fm/`: the photo editor with only
its face tools, and a photo of its own, kept apart from the one open in Files), in three steps, or in one with **⚡ Quick Swap**: two photos,
the one to change and then the one with the new face (on its start screen, **⚡ Quick Swap faces**;
with a photo open, **⚡ Quick Swap** offers it as the first). The biggest face in the second is
cut out, fitted onto the biggest face in the first, recolored and blended (all as in step 3 below)
and placed as one undo step, ready to save with **Done**; **✂️ Keep that face as a Character**
saves the face it used.

**👥 Best face from another shot** (with a group photo open): someone's eyes closed or a smile missed?
Pick another shot of the same group; the faces in both are matched by where each person stands (in order
across the picture when both shots have as many), you tap whose face to fix, and that person's face from
the other shot (their open eyes, their smile) is fitted, relit and blended on as Quick Swap does. One undo
step.
1. **🙂 Identify faces**: the faces are found (on the phone) and outlined along their own shape;
   with more than one, each gets a number: tap it (or **Face 1**, **Face 2**…) to pick it.
2. **✂️ Cut out & save as Character**: the face, cut out in one go along its own outline from its
   landmarks (the jaw from ear to ear, the forehead up toward the hairline) with a generous border
   around it, so none of its detail is lost; it's trimmed to fit when it's put on a face. Its edge is
   softened, and it's shown, named and kept with your Characters, along
   with where its eyes, nose, mouth and jaw are (so it's always fitted by its real features; a face
   cropped this tight is hard to find again) (`web/tools/editor/facemask.js`). Fine-tune its edge in
   Cutout if you like. Characters saved before that have their face looked for with room around it.
3. **🎭 Insert Character**: one of your Characters (or any transparent image) on the picked face. A
   Character with a face of its own (one cut out like this) is **🧬 fitted to the face** for a
   realistic result rather than pinned to every point of the face it replaces. **Its own shape is kept**:
   it's placed as one piece by its eyes, nose and mouth (the eyes counting most: moved, sized and turned,
   never bent, narrowed or stretched, `rigidPlacement`), so it looks like itself; **📐 Fit its shape to
   the face** bends and sizes it to that face instead (as described below). Its own mouth is kept as
   it is unless the expressions clearly differ: its lips parted (and not a wide smile) on a face whose
   mouth is shut, then it's closed to match by itself (a wide smile is kept: shutting it looked forced;
   a mouth is never opened by itself); two chips: **🧊 Turn to its pose** is **on unless you turn it
   off** (it only turns a face posed differently from the one it goes on: a Character turned or tilted
   away, put on a face looking straight on, lined up much better that way; a face already posed alike
   is left as it is): it turns it in 3D to that face's pose: a generic head (the 68 landmarks with their depth) fitted to both faces
   gives how each is turned left/right and up/down, and the Character's own face, given that depth
   (its own, from the face mesh, when it was found by it: all 478 points of its real shape, its mouth
   aside), is turned by the difference (most of the left/right, a little of the up/down) and drawn again
   over a mesh of its landmarks, nearest last, so a nose covers the far cheek as it would
   (`web/tools/editor/face3d.js`). **👄 Match the mouth**: closed when that face's is shut, or,
   when that face's is open (its teeth showing) and the Character's isn't, **opened**: its lips parted
   (each as thick as it was, its chin dropping a little), put right onto that face's lips, and
   see-through between them, so that face's own teeth and open mouth show there. A Character whose face
   is much smaller than the one it goes on is first **made twice as big with its detail drawn in**
   (`web/lib/upscale.js`: ESRGAN Slim ×2, a compact super-resolution network under 1 MB, vendored in
   `web/vendor/esrgan`, MIT, run by the TensorFlow.js that comes with face-api), its face only, so it
   isn't put on blurry. A Character photographed turned, being turned toward the side it
   barely shows, is first turned to face straight on and made symmetric there: its far side drawn
   from its well-seen near side, flipped across its middle line (more of it the more it was turned),
   then turned to the pose, so that side is a full face rather than a thin strip stretched wide. Then it's turned by its eye line
   onto that face's and lined up across by the eyes and down by its eyes, mouth and chin together (the
   eyes the most, so the old eyes never show past the new ones); for a head turned away,
   narrowed across and its nose, mouth and chin slanted along under the eyes to where that face has
   them (its own face otherwise kept as it is), then sized so the new face has a natural forehead within that face's own
   height, hairline to chin (its forehead about its own, its chin on the chin; only ever bigger, up to
   1.3×, and never much wider than that jaw). Only its jaw is bent a little toward that face's
   (moving least squares, a third of the way), its eyes, nose and mouth keep their own proportions,
   and its forehead fades gently into the one it's on. It's **✂️ trimmed** along that face's clean contour: the jaw from ear to ear and its
   hairline, found in the photo (from the brows up, where the skin gives way to hair), with the soft
   edge inside it (`web/tools/editor/facefit.js`). The outline ends where the face's own skin does:
   along lines out from the nose and up from the brows, each point is compared with the skin just
   before it (so shading, a redder cheek or a paler forehead are still skin), and the edge is where
   it changes to something else: hair over a temple or cheek, the far side of a turned face. Only
   the Character's own face goes in (its own jaw and hairline, found the same way), never the hair,
   background or anything else (a flower behind an ear) kept in its border. **Face-part maps** make
   that exact (`web/lib/face-parts.js`: MediaPipe's multiclass selfie segmenter, vendored in
   `web/vendor/mediapipe`, Apache 2.0, telling hair from face skin pixel by pixel): the Character keeps
   only its face skin and features, and that face's own hair (bangs, a strand across the forehead or
   cheek) stays in front of the new face. **Bangs** (`web/tools/editor/fit-bangs.js`): a face whose eyes
   are under bangs isn't found by the face finders, so its shape is worked out from the skin that shows
   (a generic face's 68 points laid on its cheeks and chin); inside that shape, what's the color of their
   own hair around it (and not their skin), joined to it, is bangs as well as what the maps call hair. The
   Character goes on behind them, and the face's colors and light are worked out with the bangs filled in
   from its skin, so the hair over it isn't taken for its skin tone. Where that face's own eyes, brows or mouth aren't all covered
   by the new face (at its soft edge, on a turned head: the corner of the old mouth beside the new one),
   they're first filled in with that face's skin around them, so nothing of the old face shows past it. A Character looking
   the other way from the face is **⇋ flipped** to look the same way (tap ⇋ Flip to flip it by hand).
   Any other image covers the face, turned with it.
   **🎨 Blend into the photo** (0–100, on by default): the Character is recolored to that face's skin
   (the same way all over, so its own shading and detail stay), **lit the way that face is lit, by its
   shape** (`shadeByShape`: from that face's dense mesh, which way its surface faces at each pixel; its
   skin's brightness fitted as an even light plus one from a direction, the same fitted to the Character
   on it, and the Character shaded by the difference, so the side of its nose, its cheeks and brow catch
   the light and the shadow where that face's do), then blended both ways at its border
   (the difference at its edge carried smoothly across all of it, as a gradient-domain blend does:
   that face's light and color, its own detail), matched to the face's own skin there (never the hair
   or background past it), and what's left
   of the old face that it doesn't reach (a strip of forehead up to the hairline, the edge of a cheek,
   and any skin of that face past its outline, found by its skin color) takes on its colors, easing
   back to the photo further out, so nothing of the old face stands out. That face's **own skin
   texture** is kept: over the skin (its features left out), half of the Character's fine detail is
   swapped for the photo's there, its pores and grain where they are, so the new face is on that face's
   skin rather than airbrushed (its own freckles still show). Its **texture** is matched
   too: how sharply it's drawn, by its strongest edges and the face's (eyes, brows, lips), a Character
   crisper than the photo softened to it and a softer one (from a smaller or blurrier picture)
   sharpened, within reason; then the photo's grain added over its skin where it has less (seeded: the
   same photos give the same result), so it isn't the one smooth or crisp thing in the picture. Its edges fade in widely,
   so it looks part of the face rather than cut out and laid on it.
   Tap another face's number to move it there, or **🙂 On every face** to put one on each (each fitted
   to its own face). **🔀 Compare looks** shows it four ways side by side (as it is, its mouth matched,
   turned to the pose, both), close up on the face: tap the one that looks right. Fitted, **🎚 Fine-tune** it without losing the fit: **Size**, **Across**, **Up /
   down**, **Turn** and **Edge softness** (dragging and pinching it do the same; **↺ Reset fine-tuning**
   puts it back), and **🖌 More of it** / **🧽 Less of it** paint more of the new face in (where it was
   trimmed away) or let the photo show (with a brush size; **↶ Last stroke** takes one back). Not
   fitted, drag to move, pinch (or **Size** and **Turn**) to resize and rotate. The preview shows it as
   it will be. The fitting and blending run off the page's thread (`fit-worker.js`), so the screen
   doesn't freeze while it's worked out.
   **✓ Place** paints it in at full detail: one undo step, part of every export.
**🙂 Level this face** turns the photo so the picked face is upright, eyes level and above the
mouth (quarter turns and straighten; undo to go back).

## Reverse Fill

**🎨 Reverse Fill** (an app of its own in the Vault; once FM's second tab) removes a thing by its colors, a label
off a can, a sticker, a logo, a flower in the hair, and fills in with the surface around it, its color,
light and texture, not what's behind. **Clothing pieces first:** once a photo is in, the clothes in it are
found on the phone (the people in it, their faces and poses; `findClothing` in `web/tools/editor/clothing.js`) and
offered to choose from first: highlighted on the photo, each in its own color with its name on it (tap one there),
and as chips: 👕 Top, 🧥 Jacket, 👖 Bottom, 👗 Dress, 🧢 Hat, 👟 Shoes, one each per person in a group photo
(Top · 1, Top · 2… from the left), All clothes, and 🖼 Whole photo. Pick one and it's outlined in blue, and
everything after stays inside it: a press outside it is refused with a note, and the area found from your
colors (and the lasso, and Widen) is cut to that piece, so a similar color on the wall, a chair or another
person is left alone. With Whole photo (or when no clothes are found) colors are picked anywhere, as before.
**Press on the color** to remove: a magnifier shows what's under
your finger, closer up, with the exact color it will pick beside it; slide to aim and let go to pick
it. The area of that color is **found and outlined by itself** (yellow): everything joined to where
you pressed that's near that color, or of its hue in shadow or catching the light (each step on from
the last a small one: an edge stops it), with room all around it for the surface it's on (a
quarter of its size, 12 to 90 px; `autoTrace` in `web/tools/editor/cleanup.js`). What will go shows in pink; pick more shades of it
(its center, its edge) and each joins in, and **Match** sets how close a shade counts. **✨ Remove &
fill** takes it out (with its soft edge and any tinted halo around it, so no outline is left) and
fills it from the parts of the surface that border it most (the can above and below the label),
coarse to fine. Its light and color are then matched to the surface all the way around: each edge
pixel to a robust average of the surface just past it (wider for a bigger area, so it reads the real
surface rather than the removed thing's tinted fringe, and a stray speck doesn't throw it), spread
smoothly across the fill, so a gradient of light carries through it; then the surface's grain is
added where the fill is smoother. (On a lit, grainy test surface this cut the fill's tone error by
about two thirds compared with before.) A surface with a **pattern that repeats** (tiles, bricks,
stripes, checks, a weave) is found by itself (the shift at which it matches itself, and a brick
offset) and filled by copying it a whole repeat away, so its lines run on through; its light is matched
where it meets the photo (`findRepeat` / `repeatFill`). **Skin and other textured surfaces** (since 4.44) aren't filled
with one flat color: the fill keeps its broad shading, matched to the edge, and takes the surface's own finer layers
(its blotches of warmer and cooler tone, its fine grain: each pixel less its surroundings, about 15 px around, in every
channel) from clear spots of that surface nearby, in overlapping tiles each from its own spot, blended so neither a
seam nor a repeat shows (`carryTexture`). Where the area **meets two surfaces** (a logo across where skin meets a
shirt), each part is filled and matched from its own surface only (no smudge of one color into the other), and the line
between them is redrawn smooth and anti-aliased, about as soft as a photo's own edges, carrying on the course it had
(`surfacesAround` / `blendSurfaces`). And where its outline meets **something that isn't its surface** (skin, when a
shape is recoloured with Fill From; a shirt a strap ran into), the outline is kept exactly: each pixel along it is read
as its share of the old color and of what's beside it, and the new color takes the old one's share, so the shape stays
the same, just as soft, with no rim of the old color left, and what's beside it isn't touched (`keepOutline`). The filling runs in a worker
(`cleanup-worker.js`), so the screen keeps going on a big area. After a fill, **◑ Hold for before**
shows the photo as it was, and **👕 Use as a Fashion piece** / **🧍 Dress it in Fashion** open the
result in [Fashion](#fashion) (a logo taken off a shirt, then put on someone). With
**🎯 Fill From**, pick the surface to fill with yourself; **✏️ Draw my own loop** traces it by hand
instead (tap the shades, then draw a rough loop around it). Pick the same color in other places to take
them all at once (each is found and outlined), and touch up what goes with **🖌 Add to it** and **🧽 Take
away** (brushed, with a brush size). One undo step.

## Fashion

**👕 Fashion** (in the Vault) puts a piece of clothing from one photo onto the person in another, on the
phone (nothing is uploaded). Pick **1 · Base** (the person to dress) and **2 · Piece** (a photo with
the clothes in it: worn by someone, or on its own).

- **Natural edges, placed by itself**: the edge is worked out pixel by pixel from the photo, not blurred. In
  Replace, each pixel along the old garment's outline gets its share of the old garment from where its
  color falls between the garment's own color beside it and what's beside that (a wall, an arm, the pants;
  a pixel that's neither is left alone), and exactly that share is swapped for the new piece: the photo's
  own crisp or soft edge stays, with no rim of the old color. In Overlay, the piece's own edge is worked
  out the same way in its photo, and the background it was photographed against is taken out of it. A
  collar riding up above where a top is looked for is taken off with it, and what a shorter hem uncovers is
  filled from the person's other clothes (the pants), not their skin.
- **Depth**: what's in front of the garment it goes on (in a group photo, the next person's arm across a
  jersey) is taken as hiding it, not as its edge: row by row, where one side is clearly shorter than the
  other (measured from the body's middle, by the pose) and right past it is someone else, the garment goes
  on behind them as far as the other side reaches; it's laid in at its full width there and they're kept in
  front of it, with a soft shadow where they meet it. A side running off the photo is laid in as going on
  past the edge (as far as the body does), and a body turned a little is laid in about its front middle
  (where the old garment's prints say it is), each half onto its own half: the number lands on the chest.
- **Text and logos kept**: prints on the piece (lettering, a number, a brand mark: marks that stand out from
  the cloth around them by color, more than a fold's shade) are found and taken out of the cloth (filled
  with its own color) before it's laid in row by row, then put back each as one rigid piece: one scale,
  one turn and a shift, fitted to where the cloth around it went, so a word keeps its shape and
  proportions but still follows the body's orientation (tilted with the torso, sized to the chest). Trims
  along the garment's edges (a collar, an armhole's binding) aren't taken for prints; the photo's folds and
  light are laid over the prints as over the cloth.
- **Realistic finish**: what hid the piece in its photo (hair, a hand) is filled with the cloth's own
  texture (its weave and sheen, from the clean cloth beside it), following the light around it; straps are
  matched (both have them: the base's take the new color; a strapped piece onto bare shoulders: straps
  drawn up over the shoulders, as wide as the piece's, shaded by the skin under them; a strapless piece:
  the base's straps taken off, filled from the skin); the piece's own neckline is followed (higher: it
  covers the base's neckline pixel by pixel; lower: the base person's skin shows, shaded as the light on
  them); it's made as sharp and as grainy as the photo; and hair or an arm over it casts a soft shadow.
- **Check before saving** (Replace): what would give it away is looked for first: bits of the old garment
  still showing around it, or the new piece reaching past the person. If there's anything, a sheet shows
  each spot with **Show me** (it's marked on the photo and the brush that fixes it is picked) or **Save
  anyway**; with nothing found, it just saves.
- **Your pieces**: **⭐ Keep this piece** saves it on the phone (its picture, outline and kind); it's under
  **2 · Piece** next time ("Or one of your pieces"), ✕ to remove it.
- **Sharp**: saving lays the piece in again at full size from its own photo opened at full size (not the
  preview blown up); a piece stretched taller blends between its rows (no streaks); where two people meet,
  each pixel goes to whoever's color it's nearest (no stair steps).
- **The waist by the body**: with the person's pose found, the waist (where a top ends and a bottom starts)
  is taken from their hips, not from where the clothes change color: a jersey's big lettering, or a top and
  shorts of one color, don't fool it, so the whole top is taken and it ends at the waistband. What the
  person finder takes for skin inside someone's clothes (a white jersey in warm light, a number's
  skin-toned trim) is treated as clothes. An arm running along the photo's edge, mostly out of the picture,
  isn't taken for a sleeve; with both people bare-armed, an upper body swaps only the clothes and leaves
  all of their skin as it is.
- **Where a top really ends**: from the pose's waist, the hem is found in the photo itself, column by
  column: the first clear change going down from the top's colors (a waistband curving, the shadow of a
  loose jersey on the shorts), followed smoothly across. The piece's own hem is one level line (its
  waistband's stripes aren't the jersey). Measured by the face's size, so a large photo finds the same line
  as a small one. What the finder wasn't sure was cloth inside the garment (a dark
  number beside an arm in front) is taken off with it; the old garment's color carried onto what's left of
  it (straps, a sliver) only where it's joined to it, never on the skin, an arm, or below the hem.
- **Group photos**: with several people in a photo, each is told apart on the phone (one for each face;
  each grows out from their face and their pose over everyone's pixels, parting where the color changes,
  so two people side by side part where one's dress meets the other's, and each patch of one color, a
  dress's light side or its shade, stays with whoever's colors it matches). **Whose clothes?** (the piece)
  and **Who to dress?** (the base) show a face for each: tap one, or tap the person in the photo.
  Each person's pose is found again on them alone (a group's poses can cross from one person to the next).
  An arm two poses both claim (one person's arm hidden behind the next person's) goes to the one it hangs
  outward from, not the one it would cross in front of, and is seeded along its skin only.
  Each person's pose also gives where their body can be (torso, arms, legs, head, with room for loose
  clothes), and growing past it costs more, so a neighbour's jersey, shorts or shoulder beside them isn't
  taken in; the outline is then snapped to the photo's own edges (holes filled, each edge pixel judged by
  the colors on either side), so it's tight around the person.
  Tattoos on a bare arm (the finder can take them for clothes) are skin: past where a sleeve ends, a sleeve
  doesn't start again. A shoulder hidden behind the next person's arm (the pose puts it on that arm) gives
  the arm to its owner; clothes given to someone out past their own bare arm, touching the next person's,
  are the next person's (marks on their own arm don't join it to their top, and its soft rim goes with it).
  Beside an arm in front, the garment's edge is the person finder's, not judged by color (a dark letter
  next to the arm looks like the arm); "skin" just past someone's clothes where their own arm isn't (it's
  hidden behind the next person) is checked against their clothes' color like any inside them.
  What the finder wasn't sure of, seen past an arm in front of the garment (between the forearm and the
  body), is the garment too, taken off with it (below the shoulders only; joined to it directly, only when
  it's within their torso by the pose).
  Told apart wrongly (two people's shoulders where they hug)? **🧍 Part of them** brushes what belongs to
  the chosen person. Everything after (what's found, taps, the zones, the fit) is about that person only. The same photo can
  be both: a dress from one person put on another standing beside them.
- **Pick the piece**: **Found in this photo** lists what's worn there, found by itself (a top, a bottom, a
  dress, a hat, shoes; each with a small picture of it): tap one. Only what can be there is listed (a
  bottom only where the top's end is seen, no shoes when the feet are out of the photo). Or say what it
  is (👕 Top, 🧥 Jacket, 👖 Pants · shorts, 👗 Dress, 🧢 Hat, 👟 Shoes, ✨ Other) and **👆 tap its color**
  (on a person, only what they're wearing is taken, never the wall behind them however alike; a white
  shirt doesn't spread into a light gray wall), **🧽 take colors away**, **✏️ trace** around it, or 🖌 / 🩹
  brush.
- **Made whole**: cloth isn't see-through, so the piece is made solid (the specks and gaps a pick leaves
  closed). What was in front of it in its photo (long hair over the shirt, a hand across it) is rebuilt
  from the cloth around it, under its own shoulder line (the shoulders hidden by hair carried level from
  those seen, a hidden neckline a gentle U). A piece cut off at the bottom of its photo is carried on down
  (its bottom mirrored) to the length it needs.
- **Body zones**: **🧍 Upper body** (neck to waist), **🦵 Lower body** (waist to ankles) and **Whole outfit** take
  all of that part of the body at once as one clean outline of that person, whatever they wear there: the
  waist is found by the body (from the pose's hips, or the person's proportions), not where the clothes
  change color; the hair over their shoulders is part of it, out to their shoulders; its clothes and its skin (a shirt with the vest over it and the
  necklace on it, and the bare arms, shoulders or legs: more than the 👕 Top, which is only what's worn);
  never the face or hair, nor the background seen through the loop of an arm. Laid in by both people's
  poses: the piece's shoulders on the base's shoulders and its waist on their waist (each person's
  proportions, however they lean). The waist tilts as the hips do (weight on one leg), and a **Waist line**
  slider on each photo raises or lowers it (the outline shows a moment as you move it). An upper body's
  new hem casts a soft shadow on what's worn below it, cloth over cloth, not a cut. Skin that has to be
  made up (a bare arm where a sleeve was, a lower neckline) takes the person's own skin texture from their
  clearest patch of skin, not a flat color; their own hand across their front stays in front. Fine strands
  of their hair stay over the new clothes, crisp: besides the hair the finder is sure of, pixels near it of
  the hair's own color rather than the clothes' (each with its share of hair, from its color between the
  two). A sleeve laid over a bare arm takes the arm's own light and shade (its roundness, the side turned
  from the light), and the new clothes' edges cast a faint shadow on the skin right under them (a sleeve's
  hem on the arm, a strap on the shoulder). Pixels at the piece's edge that are nearly all its photo's
  background are left out of it, so no haze comes with it. They're in the found list
  (marked "clothes + skin", where that part of the person is in the photo) and among what it is. A hand
  across the body isn't part of it: it's rebuilt from the cloth around it. Skin and clothing are told apart part by part: the person's pose (shoulders, elbows,
  wrists, found on the phone by MediaPipe's Pose Landmarker, `web/lib/pose.js`) tells each arm from the
  torso beside it, and each is covered (a sleeve) or bare. When an arm differs (a tank top put on someone
  in a jacket, or the other way round): a sleeve onto a bare arm is laid over the arm in its shape; a bare
  arm onto a sleeve takes the sleeve off (an arm in the person's own skin color, lit round, the rest of
  the sleeve filled from what's behind it); bare shoulders where the base was clothed get their skin;
  each patch of the base's own bare skin (the neckline, a shoulder) is covered only when the piece's
  cloth covers most of it.
- **🔁 Replace lays the piece's design into what the base is wearing**: the new garment takes exactly the
  outline the base's own garment (or zone) has on their body, in their pose, so it can't come out too big
  or in the wrong place, and the piece supplies its look (its color, pattern and texture, row by row from
  its left edge to its right, top to bottom; across its gaps, the cloth on either side carried over).
  The base's own folds and shadows (read from their clothes only) are laid over it; it goes on under
  their hair, which is laid back over it; their neckline is decided as a whole: their bare skin shows
  unless the piece's own cloth covers most of it (only cloth seen in the piece's photo covers skin, never
  what was rebuilt or bridged). A dress is laid in to its hem (a gown's to the feet). What's left of the
  old garment outside its outline (thin straps, a sliver at its edge) takes the new one's color, keeping
  its own shading. A black, white or grey garment (or one so dark its hue is noise) takes the piece's own
  color shaded by its lightness only, so a light piece stays its color on a black top; its parts cut off
  by hair (its side by the armhole, between strands) are replaced too, while the hair itself stays as it
  is, in front (dark hair beside a black top is never recolored); and the old garment's own color isn't
  kept in front as an arm where the person finder misread it as skin.
  A top laid in keeps its own look: cut at its real hem (something of another color picked with it below
  that, a sliver of the pants, isn't laid in as it), laid in at one scale (both people's shoulders) when
  most of the old top is hidden (long hair over it) or a shirt with sleeves goes onto a sleeveless top, so
  its buttons and pockets keep their shape; where the old top is longer than the piece, its bottom rows are
  mirrored on (never one row repeated); and a piece is only carried on past its photo's bottom edge when its
  cloth really runs off there, and never more than half as long again.
  In a body zone (Upper body) with sleeves onto bare arms, the torso is laid in the same way (only the
  piece's cloth, cut at its hem, at one scale); the zone is carried down past its waist line to where the
  garment worn there really ends (rows of its own color joined to the row above, along the row through its
  color, until the stripes of the pants stop it); and each sleeve is bent along both people's arms
  (shoulder, elbow, wrist), as long and as wide as it is on the piece, turned with the arm.
- **The engine** (`web/apps/fashion/engine.js`, since 3.00): Replace on a top, a dress or an upper body, with both
  people's poses found, puts the piece on as one continuous mapping, rigged: the torso by a gentle thin-plate warp
  through the chin, shoulders and hips; each arm by its bones (how far along shoulder → elbow → wrist, how far to
  the side, scaled by the bodies' sizes); blended per pixel by distance near the shoulders (the shoulder's cap is
  the torso's). Only the piece's own cloth is sampled (its person's clothes, not anyone's skin, face or hair; small
  holes filled, its neckline open; below its waist only cloth continuing from above; cut at its real hem), its
  colors carried smoothly past its edges so none of its background comes along. An arm the piece's photo hides
  (its bones over someone else, or a forearm folded short) is read from its other arm mirrored; a part hidden but
  worn on the base is taken from its other side; cloth cut off by its photo or zone is carried on, mirrored. The
  layer then goes through the same finish as before (light, what's in front, grain, edge shadows). Slivers of
  cloth only a pixel or two thick (the back of a collar glimpsed behind its model's neck) are left out, so
  they don't land as thin lines across the base's neck, and so are small scraps of it on their own. Past the
  torso, around each shoulder, it's mapped evenly from that shoulder (scaled as the bodies are, turned as they
  are), not by the torso's warp carried on, which stretched a sleeve's top into a wing. A side of the piece its
  photo hides (its arm behind the person beside them) is read whole as a mirror image of its other side (its
  shoulder, side and sleeve together), from a third of the way out to that shoulder, so its middle stays its
  own. Only the piece's own colors are its cloth: at its edges, what's none of the colors well inside it (the
  shaded arm under a sleeve, someone's hair) isn't laid on; and what was rebuilt as cloth under something over
  it counts only within its torso, so an arm hanging at its model's side isn't taken for more sleeve. Without
  both poses, the older ways below are used.
- **Taken off first** (Replace: a top, a dress, an upper body): all of the garment worn there is found, joined
  or not: every bit of clothing in the upper body zone of that person is it (its side seen past a lock of
  hair, a strip by the armhole the person finder called skin, what shows between strands: by its own color,
  nothing like their skin), down to where it really ends, never something of its color off on its own beside
  them; its prints and buttons are part of it. It's made their bare skin (their own skin's tone, from their
  body's clear skin unless that's far from their face's color (a hand, a lock of hair), else their face's lit
  skin; their fine texture, or the photo's own grain; lit as their skin is around it, smoothly, with no steps;
  round as a body is, darker toward their figure's outline, each limb by its own width (an arm lit down its
  middle); lighter on the side the light comes from, as their
  face is; the collarbones and the hollow at the throat softly shaded; their own hand over it left as it is).
  Where it meets their real skin it goes on from it: the old collar's half-and-half edge pixels just outside it
  (a white collar's light top edge) are made again too, and the made skin fades over a few pixels onto the
  real skin, so no line is left; where some real neck shows above the old collar, the made neck starts exactly
  as wide as it and eases into its own shape further down (one continuous neckline), with no second, made chin
  shadow under the real one; and the real skin's color carries much further in than its light, so the made
  skin keeps the real neck's warmth (no greyer band below the collar line). Where their hair falls over a
  colorful part of what was worn (a red stole under its tips, or in its shade), that color is taken out of
  the hair's tips (their lightness kept, their hair's own color from just beyond; right at the garment's edge
  too, fully), the made skin's last pixel or two against the hair takes the made skin just inside it (no thin
  line of the garment's color along the hair), and the shade beside the
  neck is their hair and what's behind it without it; that shade is only just beside the neck, so the
  shoulders out past it are skin, not the old garment's light rim. Real skin counts for the made skin's color
  only where it's skin-colored. An arm made bare is shaded round by the pose (shoulder → elbow → wrist), a
  lit cylinder darkening toward each side, the side against the body too; and the made skin's outer edge is
  blended a pixel or two with what's behind them. The piece's edges lying on made skin (its neckline, a short
  top's hem over a bare midriff, a jacket's open front) cast a soft shadow just next to them on it, so the skin
  sits under the piece rather than looking cut out. A sheer piece (lace) shows its model's arm through it at a
  sleeve's end, smooth where the lace is full of detail: there, by the arms, a sizeable smooth patch reaching
  the cloth's edge is taken as the arm, not the cloth (no flat blue patch past the lace's hem). Where the
  made skin meets their real skin (the neck above an old collar), its color is read from their skin a few
  pixels away from the old garment, not from the collar's shadow right against it, and across the edge a few
  pixels each side are a smooth blend of the two, so no line or greyer band is left. An upper body put on
  over a longer garment: below the piece's waist, inside its opening (between an open jacket's fronts, under
  a short top), what its model wears there (a belt, jeans) is laid on as it is, not their bare skin carried
  on down; and the piece isn't faded out at the bottom edge of the photo,
  and the piece is laid
  onto that: its own color and texture kept (no folds or color taken from what was worn there), only the
  photo's light and the light and shade on their bare skin under it (a sleeve over a lit arm). Under strands
  of hair the new piece shows, not skin. A waist line moved by hand still ends an upper body there.
  An upper body is matched body to body by both people's poses: each arm of the piece is whatever of its
  selection lies along that arm (shoulder → elbow → wrist) outside its torso (between its shoulders and
  hips), bent onto the same arm of the person (as wide as that arm, a little more for loose cloth, never over
  what's in front of them), whether or not the person finder told that arm apart; the piece's torso is the
  rest. A row of the piece too short where the person is wider takes the nearest row that reaches.
  Each sleeve is laid on whole: straightened from the piece's arm into a strip (its folds and texture as they
  are, its gaps filled from the cloth beside them, as long as it is), then wrapped onto the person's arm across
  that arm's own width at each step, under any hair beside it. An open collar shows their neck, shaded as the
  shadow under the chin. Skin made where the garment was meets their real skin seamlessly: the difference
  between the skin it borders (the jaw's shaded underside counts) and the made-up skin is spread smoothly into
  it (a membrane), all of it at the border and fading out a third of a face's height in; unsure pixels between
  (a thin line of hair, shadow) don't stop it. A high dark collar rising beside the jaw is taken off too. Its rim
  too: the garment's own color right beside what's found of it, where the finder is unsure, is grown into (a
  dark garment's pure black just under the jaw even where the finder says hair), and a few pixels of skin along
  the edge much darker than their skin (the collar's shadow on the jaw) are made again from either side, so no
  dark line is left along it.
  Made-up skin takes the person's own texture: many patches of their clear skin (arms, shoulders, chest; the
  face's skin if no other shows), each its fine detail (pores, grain) and half its soft mottling, the broad
  light taken out, patches with something in them left out and marks (a mole) held back, laid on as a
  patchwork of randomly picked, turned and blended patches with its contrast kept: no repeating tile.
  A made neck is shaped as one: a column from the chin's lowest point leaning to the shoulders' middle, a
  third of a face wide at the jaw and flaring toward the shoulders, lit round, with soft shadow beside it;
  and made skin is shaded where it meets hair or a deep shadow (the hollow under a lock of hair). These shapes
  come in only away from their real skin (over about a fifth of a face's height), so where made skin meets
  theirs it is exactly theirs, matched to its exact shade (not a blur of it); beside the neck, what's around it
  (the dark behind it, their hair) is carried in smoothly; and the piece's open collar fades in over a band, its
  edge on the made skin softened over a few pixels. Their skin's color is matched channel by channel (a ratio, so its warmth
  is kept, never washed toward grey), its exact shade where it meets their skin, and only a little way in (a
  sixth of a face's height) before it's the made skin's own light: the deep shade under a jaw stays by the jaw.
  Each side of a made neck is one smooth line (its shape, or just inside where their hair comes in, smoothed
  down the neck): skin inside, the dark behind the neck past it, so the hair's ragged edge lies on dark, not
  skin. The piece's own skin in its open collar is dropped there, and a thin line of something on it the finder
  called cloth (the model's necklace) with it.
  A piece is sized by the middle of several measures between the two people (the shoulders' span, the face's
  height, the shoulders to the hips), so a piece photographed turned (its shoulders foreshortened) isn't laid
  on far too big. When either person is turned, an upper body is laid on body to body even if both wear
  sleeves: the piece's torso is mapped onto theirs frame to frame (the four-sided shape between each one's
  shoulders and hips, carried on past it), the shoulders' caps with it, each sleeve bent onto its own arm;
  where it lands on the piece's own skin (a bare midriff) theirs shows, and below the piece's waist only the
  cloth that goes on from above (a jacket's sides) is laid on, not a belt or jeans. A piece that's one person of a group
  photo is laid on body to body too; a part of it hidden in its photo (hair over a shoulder, the person beside)
  is taken from the same place on its other side, mirrored, while its own neckline stays open; and nobody
  else's hair or skin in that photo is copied in. Made skin's texture comes only from skin the color of their
  face and no more textured than it, never from near a wrist (a hand), else from their face.
  Opened again after an update, the piece is placed afresh, and a drag, pinch or turn made on the old placing
  is dropped (the sliders are kept). A jacket keeps its own shape (its long sleeves over bare arms), and a hat and shoes are
  fitted as they are.
- **Put it on**, fitted for you: **🧥 Overlay** (on top of what's worn there, fitted to it as far as **Fit to
  body** says: at 0, as it is: a hat, shoes, something new) or **🔁 Replace**. In either, **drag** to move the
  whole piece and **pinch** to size and turn it (in Replace, what it no longer covers of the old garment is
  taken off). It's sized by the body: as wide
  across the chest as what it goes on, checked against the two people's faces (when an arm hides a
  shirt's side, the faces win), centered, at the same height under the chin. With nothing worn there, it's
  fitted to the outline of the body. Its light is matched from each photo's whites (not faces: two people's
  skin isn't the same color), so a white shirt stays white; it's given a cloth's roundness from its own
  shape and only the base's broad light direction (nothing of what's beneath, a print or a neckline,
  shows through). Hair and face (where the person finder is sure) and hands and arms stay in front; in
  Replace, what the piece doesn't cover is filled from bare skin or the background only.
- **More edits** has the rest, by hand: tap, trace or brush what it goes on, 📏 **Guides** (chin, waist and
  ankle lines to drag), **Size**, **Width**, **Length**, **Turn**, **Fit to body**, **Form**, **Light**,
  **Edge**, edge shading, and what's kept in front. Drag it to move it and pinch to size and turn it at
  any time; **↶ / ↷** undo and redo; **◑ Before** (held) shows the photo as it was. Your work is kept on the
  phone: come back and **Continue** (after an update, what was found by itself is found again by the new
  version; what you picked or brushed by hand is kept).
- **💾 Save** works it out again at full size (up to 2560 px, about 6 MP) and shares or downloads it.

The workings are in `web/tools/fashion/fashion-core.js` (tested in `test/fashion.test.js`); the app
is `web/apps/fashion/fashion.js`.

## Weather and Sports

**Weather** and **Sports** are two apps on the home screen (once one app, Updates, with a tab for
each; its old links open the right one). Both load directly from public sources on the phone (no
account, no key, no setup) and refresh when you come back to the app.

### Weather

For ZIP **80214** (Lakewood) by default; **Change** takes any U.S. ZIP code or **📍 Here**.

- **Now**: temperature, conditions, wind and the current U.S. Air Quality Index with its color.
- **Weather Service alerts** for the exact point (warnings, watches, advisories), with the full
  text and "what to do" on tap.
- **Heads-up (next 36 hours)**, the same rules the push job uses:
  - **Freeze** at or below 32°F in spring and fall (March–May, September–November), "hard freeze"
    at 28°F or below. Not in winter, when every night freezes.
  - **Bitter cold** at or below 10°F, any month.
  - **Strong wind**: gusts of 45 mph or more; **damaging wind** at 58 mph or more (a second alert).
  - **Air quality**: U.S. AQI 101 or worse ("Unhealthy for Sensitive Groups" and up), with the main
    pollutant (ozone or smoke particles).
- Next 24 hours (temperature, precipitation chance, gusts), 7-day forecast, and links to the NWS
  forecast page, radar and AirNow.

Sources: [api.weather.gov](https://www.weather.gov/documentation/services-web-api) (alerts, hourly
and 7-day forecast, gusts from the gridded forecast) and
[Open-Meteo air quality](https://open-meteo.com/en/docs/air-quality-api) (U.S. AQI from the CAMS
model; AirNow's own API needs a key, so the app links to AirNow for official monitor readings).
ZIP lookup: Zippopotam.us.

### Sports

Each game and team card shows its league's badge in its top right corner (NFL, NBA, NHL, MLB, MLS, WNBA, NCAA, EPL; drawn in
the app, `lib/league.js`, not the leagues' own logos), on the home card and the desk's phone too.

A **calendar of the games**: a **week** view by default (the view you pick is remembered), as a
list focused on **today**: today at the top, the week before above it (grayed, fading the further
back it goes, a scroll up), and the next two weeks below (softer, still easy to read). **Day** (each
game with TV, the betting line and the venue) and **Month** views too; tap a day to open it, ‹ › to
move a week, **Today** to come back. A game shows once even when two of your teams play each other;
live games refresh every 45 seconds.

**Live games stand out**: a red-tinted card with a red edge, a pulsing **LIVE** tag with the clock
in a narrow column on the left, and the score in its own column on the right (the leader in bold),
so the teams keep their room in the middle. In Month view a live game's chip is red.

**📊 Update stats** pulls live data on request: every team's games again, the scoreboards of the
leagues with a game on today (fresh score and clock, the situation such as down and distance or the
count and runners, the last play, top performers, team stats), and for each live game its box score
and win probability. A live game's stats open under it; any live or finished game's **📊** opens or
folds its stats, laid out like a box score: the score by period (quarters, then OT), the game's
leaders side by side (a row a stat, in the sport's order: Points, Rebounds, Assists; Passing, Rushing,
Receiving; each team's leader side by side, with their headshot (or initials), name and line, its numbers
bold and its words light: "16 TOT, 6 OFF, 10 DEF"), then the key team stats. Where ESPN's
game summary can't be read, the scoreboard's stats are shown instead.

Under it, your teams: starts with the Broncos, Nuggets, Avalanche and Rockies, each with its record
and standing, a **live** score while a game is on, the **next game** and the **last result**.
**Edit** adds teams from the NFL, NBA, NHL, MLB, MLS, WNBA, college football and basketball, or the
Premier League, removes them, or resets to the Denver teams.

**Local college football** (on unless you turn it off): the FBS teams within 150 miles of the ZIP
picked in Weather (for 80214: Colorado, Air Force, Colorado State, Wyoming), nearest first, or the
two nearest when none is that close. Their games go in the calendar too. ESPN's team list has no
locations, so the app matches it to a built-in table of where each FBS team plays
(`web/apps/updates/college-sites.js`). Data: ESPN's public site API (no key). Lines
are shown for information only; nothing logs into or automates a sportsbook.

### Push jobs: weather-alerts and sports

The same rules run in the cloud and push to your phone with ntfy, once per thing:

| Job | Runs | Pushes |
| --- | --- | --- |
| `weather-alerts` | every 20 min | each new Weather Service alert (Extreme/Severe/Moderate by default; Extreme ones at max priority), each freeze night, bitter cold, wind day (strong, then damaging), and air-quality day/category |
| `sports` | hourly | each final score (within 36 h of the game) and a game-day reminder for games in the next 14 h, only between 8 AM and 10 PM Denver time |

Settings (ZIP and coordinates, thresholds, severities, teams, quiet hours) live in
`config/jobs.yaml` and are validated on every run. The app's own team list and ZIP are separate (they
are stored on the phone).

**Try them without any setup:** Actions → **cc-try** → Run workflow. It checks every data source
(status, CORS for the app, robots.txt) and runs both jobs in dry-run mode: nothing is stored, and the
notifications they *would* send are printed in the log. It also runs automatically on pushes that
change a job or the Weather and Sports apps.

**Real pushes** need the [cloud setup](#cloud-setup) (ntfy, the Worker, GitHub secrets), then turn on
the schedule in `cc-scheduled.yml` (it runs every 20 minutes; the weather job is due every run, the
sports job hourly).

## Notes

Open **Notes** on the home screen. Everything is stored on the phone (IndexedDB) and works offline.

- **Notes**: a title and text, or a **checklist** (Enter adds the next item; switch between text and
  checklist any time), photos from the camera or library, **pin** to the top, search across titles,
  text and checklist items, and **Share** (text, photos, memos and files). Empty notes are discarded.
- **Files** in any note: **📎 Add files** takes any kind of file. Photos, GIFs (they animate), videos
  and audio show in the note itself (videos and audio play there); everything else (PDFs, documents,
  zips, …) is attached as a chip with its size. Tap a chip, or **⋯** on a picture or video, to
  **Open** it (pictures, videos, audio and text open inside the app; other kinds in the browser's
  viewer), **Export** it (the Share sheet, or a download), switch a picture or video between **Show in
  the note** and **Show as an attachment**, or **Delete** it. Up to 250 MB per file. A picture the
  browser can't show (HEIC outside Safari) appears as an attachment instead.
- **Encrypted Notes**: the first time you open Notes after this update, a card offers to **Set
  password** (or **Not now**; you're asked again the first time you encrypt a note). In any note,
  **🔒 Encrypt** locks it: its text, checklist, photos, memos and files are encrypted on the phone
  (AES-256-GCM, with a key made from your password by PBKDF2-SHA-256; only a salt and a check value
  are kept, never the password or the key), and the list shows its **title only**, nothing else, and
  search looks at its title only. One **🔒 Unlock** button opens every encrypted note until the app is
  reloaded or closed, or **🔓 Lock** is tapped (the key is kept in memory only). Tapping a locked note
  asks for the password too. Five wrong tries in a row: a 30-second wait. **Face ID**: right after you set
  or type the password, Notes offers **Turn on Face ID** (a passkey that keeps the password encrypted with
  its own secret, the same as Socials'; it needs iOS 18 or later with iCloud Keychain). Then **🔒 Unlock**
  asks for Face ID first; if it fails or is cancelled, the password is asked for, with **🙂 Use Face ID**
  to try again. While unlocked, Notes shows **Turn off Face ID** (or **Turn on**, which asks for the
  password once). **🔒 Encrypted** again stops
  encrypting that note (asked first). The password can't be recovered: without it, encrypted notes
  can't be opened.
- **☁️ Backup** (at the bottom of the notes, `notes-backup.js`): **Back up to Saved Files** puts every note, with its
  photos, voice memos and files, in Saved Files' "Notes backup" folder: `notes.ccnotes.json` (the notes as kept, and the
  Notes lock's salt and check value, never the password or key) and one file each photo, memo or file (anything over
  Saved Files' 25 MB is left out, and said). Encrypted notes and their files stay encrypted with your Notes password;
  Saved Files' own encryption, when it's on, encrypts every file in Drive as well. **Restore…** on any device brings
  them in: notes there stay, and a note on both keeps its newer copy. A device with no Notes password takes on the
  backup's (🔒 Unlock with it); one with its own asks for the backup's once and encrypts those notes again with its own.
- **Grocery**: type what you need ("2 lb ground beef", "milk x2", "a loaf of bread"); the quantity is
  split off, the item gets its own icon (🍌 🥛 🧀 🥩 🧻 …) and lands in its store section (Produce,
  Fruit, Bakery, Meat, Dairy & Eggs, … in walking order). Tap the circle to put it in the cart;
  **Clear cart** when you're done. Tap an item to change quantity, section or a note for this trip.
- **Brand photos ("My items")**: on any item, add the **exact product** (brand, size) and a **photo**
  of it. It's remembered: next time you type a few letters, it's suggested with its photo, and the
  thumbnail in the list opens full screen so whoever shops can match the label on the shelf. Items
  you clear from the cart are added to My items, most-bought first as one-tap suggestions.
- **Share** sends the list as text grouped by section, with brands, e.g. to Messages.

- **🎙 Voice memos**: **🎙 Memo** starts a new note recording right away; in any note, **● Record a
  memo** (■ Stop when done, with a running time). Memos play back in the note, show on its card
  (🎙 count and length), go along when the note is shared, and are kept on the phone (IndexedDB), offline.

## Rap

Write lyrics on the phone, offline, with rhymes and suggestions as you go.

- **✍️ Create**: a lyrics view like Apple Music's: the line you're writing big and white, the lines
  before it above, smaller and grayed the further back they are, scrolling along to keep your line in
  focus. **Enter** starts the next line (what's after the cursor goes with it); Backspace at the start
  of a line joins it to the one before; **tap anywhere in a line** to edit it with the cursor right
  there (the rhyme bank follows the word you tapped). Each line shows its syllables, to keep the flow
  even, and its **rhyme letter** (A, B, C…, colored), worked out as you write; the pattern of the last
  lines (AABB, ABAB, AAAA…) shows at the top. **🗒 Notes**: each line has a note button at its end;
  tap it to open the line's note under it (delivery, ad-libs, ideas). A line with a note shows its
  button in color; notes stay with their lines and go along when you share a song.
- **Suggestions** (bottom left) follow the **rhyme scheme** and the **theme** of your lines:
  - The scheme: pairs (AABB: a line answers the one before; once they rhyme, the next starts a new
    pair), alternating (ABAB: it answers the line two back) or one rhyme running on (AAA…).
  - The theme: what your lines are about, from their words, the latest counting most (money, the
    grind, success, struggle, dreams, love, family, the streets, the party, music, the ride, the
    night, time, faith, the fight, nature: `rap-themes.js`), shown as "On theme: 💰 money · 🌙 night".
  - The **next word**, like a phone keyboard's (what follows in the lines it has learned, theme words
    lifted: after "the" in a money verse, "bank", "check"…; near the end of a line that should
    rhyme, its rhymes).
  - **Complete the line**, by **rhyme letter**: the letter the scheme calls for first (marked "fits
    ABAB"), then another recent rhyme, then a new one; each ending rhymes with its letter's line (a
    new rhyme: on the theme, on a sound not used yet) and makes the line about as long as the one it
    answers.
- **Rhymes** (bottom right): a word bank of common words that rhyme with the last word you wrote,
  perfect rhymes first (night: light, fight, tonight) then near ones (ride, side, time), the ones on
  the song's theme first (outlined). **Tap any word**
  in your lines (or type one) to see its rhymes instead; **↺ last word** goes back. Tap a word in the
  bank to add it.
- **💾 Saved Songs**: every song is kept as you write (on this phone), with its title; open, share or
  delete. Your songs also teach the suggestions your own style.
- **🅴**: explicit words in suggestions (off by default; slurs are never suggested).
- How it works (`web/apps/rap/`): `rap-words.txt` is about 32,000 common words with how they sound,
  built by `scripts/build-rap-words.mjs` from the CMU Pronouncing Dictionary (rhymes: the sounds from the
  last stressed vowel on), SCOWL (which words are common) and WordNet (nouns, verbs, adjectives, for
  endings like "watch me ___"); notices in `DATA-LICENSES.md`. Words it doesn't know ("stuntin'") are
  worked out from their stem or ending. Suggestions learn from `rap-corpus.js` (lines written for this
  app) and your songs.

## Socials

**Socials and Private Socials.** **Socials** (Creativity, `#/socials`) is the sports news (below), nothing else.
Your accounts, posts and messages are **Private Socials** (`#/privatesocials`, `web/apps/socials/socials-private.js`),
an app of the **Vault**'s: opened from the Vault, so only once the Vault's open (from Home's 🔐 Admin, say), and
then behind Socials' own password or Face ID as before. Old links (`#/socials/admin`, `/new`, `/inbox`, the home-screen
shortcuts) go there. A switch at its top: **📸 Socials** (your accounts) or **◯ VSCO**, remembered.

**VSCO** (`web/apps/socials/socials-vsco.js`, in Private Socials) is a black-and-white look, with thin lines, quiet
spaced-out type, and a plain background and banner. Type a VSCO username, or paste a vsco.co link: **Open** shows that
profile on VSCO's own site in a new tab, and **＋ Add without opening** only keeps it. Either way it's kept for good as
one of your **accounts**, a list like Socials' own (newest first, each with a round picture and its name). Tap one for its
page: a big picture, its name, @username and your note, **Open on VSCO ↗** and **Edit**. Edit gives it a name and a
note of yours, a picture of yours (cropped round in the photo editor), or **Remove account** (asked first). Nothing
is fetched or downloaded from VSCO; the accounts stay on this device and go in the extras backup.

**Sports news.** Socials is a sports feed (`web/apps/socials/socials-sports.js`, `socials-sports-core.js`):
each NBA, NFL, MLB, NHL and college football game that's on or over is a post from its league's account, a card
in the two teams' colors (a diagonal split, each team's color dark enough for white text on it (its other color,
or darkened, when it's light) under a shade, each team's badge in its colors and record, the score, the loser
dimmed, FINAL, FINAL/OT or ● LIVE with the period and clock, the venue), each team's stat leaders side by side
under its badge (football's lines made short: "341 YDS, 3 TD"), likes and a caption: ESPN's recap headline when it has one, else
written from the result ("Nuggets beat Lakers 118-109, behind N. Jokic's 34 PTS."). Live games first, then
results, newest first; chips filter by league, and **📍 Area** (a menu beside them) shows one city's teams in
every league: each major US city with pro teams and Toronto, its NFL, NBA, NHL and MLB teams by ESPN's abbreviations and
its main college football schools by name (Denver: the Broncos, Nuggets, Avalanche, Rockies, Colorado Buffaloes,
Colorado State and Air Force; `AREAS` in `socials-sports-core.js`). From ESPN's public scoreboards (no key, as the Sports app):
today's and yesterday's games for the daily leagues, the current week for football; it updates itself while
open (every minute while a game is on, else every few minutes) and on ↻, so a live game's post becomes its
final with its leaders; kept for offline (four days). Its ⚙ settings choose the leagues. **Primetime**: a nationally televised NFL or NBA game coming up (on NBC, ESPN, ABC, Prime Video, TNT, NBA TV,
Peacock, Netflix…; CBS and FOX count off a Sunday afternoon, when theirs are regional) is a post before it starts
(📺 PRIMETIME, its network and time; the 📺 Primetime chip shows only those), then its live score and final.
Primetime games are also in the Sports app's games (📺 Primetime · NFL/NBA, whoever plays), but not on the home
screen's Updates card, which lists only your local teams' games (the teams Sports follows and the local college
teams). Every game's post shows where it's on (📺: each TV channel and streaming service ESPN lists, national first,
then the teams' local ones: "ESPN, ESPN+, Altitude"), as the Sports app and the home card do. Each team's stat leaders show by their full names (wrapping, never cut
off). **Player stats**: an NFL, college football or NBA game's post lists each team's players who did enough,
offense only (passing, rushing and receiving yards; points, rebounds, assists, stocks (steals + blocks) and
3-pointers made), from the game's box score (read when its post comes into view; a final kept). How much counts
is set in ⚙: at least 100 passing, 25 rushing and 25 receiving yards; 10 points, 8 rebounds, 5 assists, 3 stocks
or 3 threes, to start. **🚫 OUT**: under each team, who's out (the injury report: listed Out or on injured
reserve, not questionable or doubtful); before a primetime game starts, its post shows that report. Your own
Socials (below) is Private Socials, in the Vault.

**Your Socials.** A photo and video feed laid out the way phone photo apps are (a row of accounts across the top, posts with
the photo or video, ♥ and 💬, likes, caption and comments, a tab bar of Home, Search, New post, Reels and
Profile, ✈ for messages), where everything is made by you in the app.

- **Accounts.** Make as many as you like (a username, a name, a bio, a profile photo) and switch between them
  from the top bar. The first is the **Owner** (yours): marked Owner, and always listed first, on its own,
  when picking the account to use, the others under it. Another account can be made the Owner (Edit profile);
  the Owner can't be deleted until then.
- **Posting.** A photo goes through Socials' photo editor first, built from the Photo Editor's own engine
  (`web/apps/socials/socials-editor.js`): **Fit** (the whole photo with the frame of what's kept over it, the
  rest dimmed: Original, Square, Portrait 4:5, 3:4, Story 9:16, Landscape 1.91:1, 16:9, 4:3 or Custom (your own
  width : height); drag the frame over the photo, drag a corner of it to make it any size, pinch or slide to zoom, ↻ to turn), **Filter** (the Photo Editor's
  filters, previewed on the photo, with a strength) and **Edit** (its adjustments: Brightness, Contrast,
  Saturation, Warmth and the rest). A profile photo is fitted to a circle the same way, and also posted, whole
  as it was picked (not the circle), when the account is saved ("New profile picture 📸"). Nothing of it is kept
  in the Photo Editor (no work in progress or recent edit there): only the finished photo, in Socials. A post's
  ⋯ → Edit changes its caption, tags and collabs, and its photos and videos: add more, take one out (✕),
  reorder them (☰) or edit a photo again (marked "edited"; those it had aren't uploaded again); ⋯ → Delete
  removes it. Every new post tags the Owner account (unless the Owner posts it).
- **Stories.** Any post from the last 24 hours is also that account's story: a ring round its circle in the row
  across the top of Home (bright while one's not seen yet, grey after) and round its picture on its profile.
  Tap it: full screen, each of its posts' photos and videos in turn (a photo five seconds, a video as long as
  it is, its sound with 🔇/🔊), bars across the top; tap the right to go on, the left to go back, ✕ or a swipe
  down to close; then the next account's. What each account has seen is kept on the device.
- **Drafts.** Save as draft instead of Share: the post waits in the ✎ Drafts tab of your profile (only you see
  it), to be opened again, changed and shared, or deleted. **＋ Upload to drafts** (in that tab) takes many photos
  and videos at once and makes each its own draft on that account (photos made ready without the editor, videos with
  their still; progress in the bar at the top), saved to Saved Files like any post, not shared. **Select** them in the
  order they go in, then **Combine into one post** (`combineDrafts`: their photos and videos in that order, 10 at most,
  the first caption, every tag and collaborator, the files' ids kept so nothing is uploaded again; the drafts it was made
  from are gone) opens the new draft in the post editor, or **Delete** the selected. Tap one draft to open it alone.
- **Pinned posts.** ⋯ → Pin to profile keeps up to three of an account's posts first on its profile (📌).
- **Comments on new posts.** When a post is shared, three of the other accounts (picked at random) each leave a
  kind word from a list (with an emoji). The Owner can turn it off in Sync and password.
- **Hashtags.** #words in a caption are links to that hashtag's page (its posts as a grid, how many); Search
  finds hashtags (type # for only those).
- **Download an account.** ⬇ on a profile saves all of that account's photos and videos (each post's, its
  profile photo) in one zip, named by date, with captions.txt listing each post's caption.
- **Recently deleted.** ⋯ → Delete moves a post to Recently deleted (in Sync and password) for 7 days: Restore it,
  or delete it for good; after 7 days it's gone (on your other devices too).
- **Several in one post.** Pick several photos and videos at once (each photo through the editor; Cancel
  keeps it as it is), add more with ＋ Add photos or videos, take one out with its ✕, up to ten. Each is listed
  with how far it's got: Loading (with a bar and %), Preparing, Ready ✓, or Couldn't load with **Try again**;
  Share waits until they're all in. Each file is read in full as soon as it's picked, all of them first, and
  tried again by itself if a read fails or stalls (files from iCloud Drive can fail the first time), with time
  enough for a long video to open (a plain still is used if no frame can be had in time;
  `web/lib/read-file.js`). Drag a file's ☰ (or ↑ ↓ on it) to reorder them. The post shows them as a
  carousel: swipe across, with "2/3" and dots; a video that ends goes on to the next. Its tile shows ❐ and opens
  the post to swipe through (from a profile too, not Reels' single video). While posting, a progress bar shows
  each file being prepared, the post saved to the phone, then each file uploaded to Saved Files, and Posted ✓.
- **Videos and Reels.** A video posts as it is, with its sound (300 MB at most), with a still from it for its
  tile. **✂︎ Frame video** (when posting, or in ⋯ → Edit) frames it for the post, as a photo's Fit does: the whole
  video playing with the frame of what shows over it; pick a shape (the whole video, Square, 4:5, 9:16, 16:9, 4:3),
  drag the frame to choose what it covers, drag a corner to make it any size, pinch or slide to zoom. The video
  itself isn't changed: it's shown through its frame in the feed (tap to play, 🔇/🔊), in Reels and on its tile
  (`web/apps/socials/socials-videofit.js`). **Reels** (the ▶︎ tab) shows only videos (posts that start with one), everyone's, in a shuffled order
  (the same while the app is open; a video just posted comes first); pull down at the top to shuffle again.
  One at a time at full height: swipe up for the next, each plays while it's in view, 🔇/🔊 for sound (on for each reel once turned on), tap to pause, ♥ and
  💬 beside it. A post with several videos plays them one after another in its reel (a bar for each at the top),
  then from the first again. A profile's ▦ / ▶︎ shows its posts or just its reels. In Home, a video plays with its controls.
- **Tags, mentions, sharing.** Tag your other accounts in a post (👤 Tag, a small button when posting or from ⋯ →
  Edit that opens the accounts in alphabetical order; it shows how many are tagged): it shows "with @…" under the post, and the post is in each tagged account's 👤 Tagged grid on its
  profile. An @handle of one of your accounts in a caption is a link to it. ✈ on a post (or beside a reel)
  shares it in a message to another account: it shows in the chat as a card that opens the post.
- **Saved posts.** 🔖 on a post (or beside a reel) saves it to the account in use's own list: the 🔖 Saved tab
  on its profile, which only it sees (a deleted post drops off it).
- **Views.** 👁 under a post (and beside a reel) counts how many times it's been seen, by any account: in a
  feed (most of it on screen for a second), in Reels (playing), or opened (from a profile, a grid, a message);
  each account once per post while the app's open. Each device counts its own and the counts are added up, so
  devices merge them with nothing lost, and a view never overrides a like or an edit synced from elsewhere.
- **What comes up first.** Home and Reels are each a weighted shuffle (once while the app's open; Reels again on
  a pull down): the more views, likes and comments, and the newer, the likelier near the top, not always. A
  post you've just made comes first.
- **Collab.** 🤝 Collab when posting (or ⋯ → Edit; a small button like 👤 Tag, the accounts alphabetical) invites
  up to three of your other accounts, and tags each of them too (tagging alone doesn't invite): each gets a collab
  request in their messages, with Accept and Decline. Once accepted, the same post (the identical photo) is on
  their profile too and in their followers' feeds, its header "you and them"; likes and comments are shared.
  A collaborator can take it off their profile (⋯ → Remove me from this collab). A draft's collaborators are
  asked when it's shared. With several requests waiting, **Accept All** at the top of Messages (or in a chat with
  several from the same account) accepts them all at once, and clears those requests' unread notifications.
- **# Community.** When posting (or editing), # Community opens the hashtags any account has used before, the
  most used first, with how many posts each; a tap adds it to the caption, and a tap again takes it back out.
- **✨ Generate (the Owner account).** A small text predictor, all on the phone (works offline). On an opened
  post, ✨ Generate 1, 3 or 5 has that many other accounts (random ones that haven't commented yet, each
  once, or all as the one picked beside it) comment on it, each different, in words and emoji made for its
  caption: what it's about (a beach, food, a pet, a birthday…), the places and things it names ("Denver looks
  amazing", "Love the bike"), what it counts ("Happy 21st!!", "10 years!!", "5k?! Legend"), a question it asks
  ("Tacos, no question"), its hashtags ("#goldenhour indeed") and the people tagged ("@sam you two!!"; a
  tagged account itself thanks you for the tag), its own emoji mirrored, never repeating a comment already there.
  Comments also put two things together ("The black suit in Denver?!", "You two at golden hour") and now and then
  speak to whoever posted it.
  It also reads the photo itself, on the phone (`web/apps/socials/socials-vision.js`, worked out in
  `socials-scene.js`; nothing sent anywhere, offline once cached):
  - **What's in it**: MediaPipe's image classifier (EfficientNet-Lite0: ImageNet's 1,000 kinds of thing: a dog's
    breed, pizza, mountains, a car, a guitar, a cap and gown, a suit, a swimsuit, a coat, sneakers…).
  - **The people**: how many (faces and body poses), and how the main one stands: arms up (or a whole group's),
    a wave, hands on hips, sitting, head to toe, a close-up.
  - **What they wear**: the people cut out from the background (MediaPipe's multiclass segmenter), their
    clothes' main colour ("that red dress", "all black everything"), how much skin shows (summer clothes, or
    bundled up for winter), and a brand or team name printed on them (the clothes read with Tesseract:
    Nike, Adidas, The North Face, Broncos, Nuggets…).
  - **What's behind them**: the background alone, apart from the people: sky, sand, water, green, snow, a
    sunset's warm sky, a city's greys, night. Each is checked against the rest: a beach only with sand or
    water to be seen (a blue sky alone is "Blue skies and good vibes", not a beach), a sunset only with a
    bright sky lighter than the ground (not a warm room or warm light on food), snow only under a sky, clothes
    only on someone, an animal's face never counted as a person.
  - **When and where**: from the file's EXIF (or an iPhone video's own record): an early start, a night out,
    and the nearest known place ("Boulder looks amazing").

  Each thing found is a fact with how specific it is (a cap and gown, a brand, a dog's breed, the place, the
  food, a named piece of clothing, the season, the scenery, the pose, how many people, the time), and the
  comments come mostly from the most specific ones. Clothes are only talked about when something worn was
  actually seen (no "#ootd" on a plain selfie). In a batch (Generate 3 or 5, and the three left on a new post)
  each comment is about something different, opens differently and uses different emojis. A photo posted
  before is read the first time ✨ Generate is used on it. A video is read from four frames across it, what's
  seen in most of them counting most.
- **✨ Auto-caption and Suggest caption.** When posting, once the first photo or video is read, its caption is
  written in for you (while the caption is empty and you haven't typed), from the most specific thing in it:
  "Cap, gown, done 🎓 #graduation #classof2026", "Repping Nike 🔥 📍 Breckenridge #nike", "Black suit kind of day
  🕴️", "Best pup ever 🐶"; with 📍 the place and a few hashtags from what it's about. Change it any way you
  like; ✨ Suggest caption gives the next one (it replaces the last suggestion, else goes under what you wrote).
- **Replies in messages (the Owner account).** When the Owner messages another account, it answers by itself a
  moment later ("…" typing first; send more first and it answers them all), from the whole conversation
  (`web/apps/socials/socials-chat.js`), in your own words said back and built on: "I got the job!" → "You got the job?!
  Congrats!! Tell me everything about the job", "the weather is so nice" → "Agreed, the weather is so nice!", "I'm so
  tired" → "So tired? Get some rest tonight", "heading to Denver tomorrow" → "Denver tomorrow?! I love Denver. Who are
  you going with?", "I had the best pizza" → "Best pizza ever?! Take me next time" (stock lines only when there's
  nothing of theirs to work with); an answer to its own question ("good!" to its "how are you?" gets "Love
  that!", "not great" gets "Aw no, what happened?"); asked back ("you?", "wyd") it says how it is or what it's
  doing (from what it's into, on its profile); what you've told it is remembered and asked after later ("my dog
  Max" → "How's Max doing?", your sister, where you work or live, what you love: `factsIn`); something you mention that
  it's into gets it excited; replies often add a bit of its own and a question; plans you mentioned are followed up once they're over ("Going to a concert tonight", the next day:
  "How was the concert??"); what the chat's about gets a fitting reaction and a question to keep it going; a
  shared post gets a comment made for its photo; goodbyes get a goodbye; and it never sends the same thing
  twice in a chat (nor opens or asks the same way it did lately). Each account has a **voice** of its own, always
  the same (`web/apps/socials/socials-style.js`): hype ("WAIT you got the job?!! let's gooo 🎉🎉"), chill
  ("you got the job? no way fr"), warm (sweet, a heart), witty ("…(no notes)") or classic; celebrities are hype, warm
  or classic. And it leans toward how **you** text in that chat: all lowercase if you write that way, emojis only if
  you use them (lots if you do), your !!!, short replies if you text short, your "lol" / "fr". It adds something of
  its own now and then ("I've been craving tacos all week"), brings back something from earlier in the chat ("Also
  still thinking about the new taco truck lol"), and sometimes answers in two quick messages, as people do. The
  comments on posts are in their commenters' voices too, with livelier lines ("Not the red dress being this good",
  "Frame this immediately", "Okay whoever took this ate").
  Turn it off in Sync and password (then ✨ Generate reply from @… does it on a tap).
- **🖼 Backgrounds.** A picture of yours behind all of Socials (Sync and password → Background), and one per account
  on its own profile page (Edit profile → Profile background), with a veil of the page's color over it so text
  stays readable. Kept only on this phone (`web/lib/bg-image.js`).
- **🤖 AI replies (on a computer).** Not on an iPhone or iPad: even a 480 MB model took more memory than Safari gives
  a page and closed it, so there they're not offered (leftover files deleted) and the Language slider stops at Adult.
  Sync and password → AI replies: a small language model (Qwen2.5 1.5B Instruct,
  4-bit, about 1.2 GB) that runs on the phone's GPU with WebGPU (iPhone with iOS 26 or later, current Chrome/Edge)
  through Transformers.js (`web/vendor/transformers`, `web/apps/socials/socials-ai.js` and its worker). Downloaded
  once from Hugging Face (with a progress bar), then kept by the browser: it works offline, and nothing you write is
  sent anywhere. With it on, the replies in messages are written by the model from the whole conversation (the
  last dozen messages), in the account's voice, leaning toward how you text, at the language level, meaning roughly
  what the built-in engine would say but in its own, more detailed words. Each is checked before it's sent (one
  message, not too long, about what you said, a friend's words not an assistant's, at the level); one that doesn't
  hold up, or takes over 15 seconds, is replaced by the engine's. Without WebGPU it says so and the engine answers.
  It writes comments and captions too: ✨ Generate's comments, and the automatic comments on a new post (rewritten
  just after it's shared), each in the commenter's voice from what the photo shows (described for it from the
  reading of the photo: who's in it, what they wear, the things, the place, the light) and the caption; ✨ Suggest
  caption and the automatic caption in first person, as the posting account (in its own voice), the engine's hashtags kept. Each is checked (one short line
  about the post, not a description or a title, no hashtags in comments, at the language level); any that doesn't
  hold up stays the engine's. A caption from the AI is kept only when it reads clearly better than the engine's (it
  names what's in the photo, a caption's length, no filler like "vibes", not a description or a title; two tries):
  in a trial over a dozen kinds of photo it was kept for about a quarter, the ones it did best.
- **Each account's voice and interests** (Edit profile → Voice and Into): pick its voice (🔥 Hype, 😌 Chill, 💛 Warm,
  😏 Witty, 🙂 Classic; or its own, from its username, as before) and what it's into ("surfing, dry humor"). Its
  comments, replies, captions and messages take that voice (the built-in engine's too), and the AI writes as it,
  from its bio and interests (letting them show only when they fit).
- **Chats** fill the screen as Messages does: the name at the top, the conversation in between, the box right
  above the keyboard; sized to what's visible (the visual viewport) so typing doesn't shift the page, and the newest
  messages stay in sight when the keyboard opens.
- **🎨 Chat looks.** 🎨 in a chat's header (one-to-one or group): a theme for that chat (Usual, Midnight, Sunset,
  Ocean, Forest, Candy, Love, Mono: its background and both sides' bubbles, `CHAT_THEMES`), kept with the rest and
  synced (`looks` in the state, by `chatKey`: the same chat from either side; the latest change wins, a reset too),
  and a wallpaper picture of your own behind it (kept on this phone, `lib/bg-image.js`).
- **👥 Group chats.** Messages → 👥 New group: pick two or more accounts (and a name, if you like). When the Owner
  says something there, one, two or sometimes three of the others answer, one after another (each "typing" first,
  its name over its message), from the whole group conversation, in its own way and, while chatting, read aloud in
  its own voice. Groups are listed in Messages with their unread count; tap the group's name to rename it, see who's
  in it, or leave it (a group left with fewer than two goes). Kept and synced like the rest (`groups` in the state;
  `createGroup`, `sendGroupMessage`, `groupConversation` in `socials-core.js`).
- **🔊 Read aloud.** Every message, comment and caption has a 🔊 that plays it in its account's speaking voice
  (again to stop). **🔊 Play replies while chatting** (Sync and password, on unless turned off): for two minutes after
  you send a message in a chat (`ACTIVE_CHAT_MS`), replies there play by themselves as they come, one after another
  (a 🔊 tapped, or leaving the chat, stops them); opening a chat never plays anything by itself. Voices made are kept
  on the phone (`voiceStore` in `socials-store.js`: up to 40 MB, the least recently played let go first), encrypted
  with Socials' data key under names that don't give the words away (an HMAC), so a message played again plays at
  once, even after the app was closed, without loading the voices.
  Each account's **Speaking voice**, speed (Slower, Normal, Faster) and pitch (Deeper, Natural, Higher) are in Edit
  profile (▶ Preview); left as "its own", one is picked from its username, quicker and brighter for a hype account,
  slower and lower for a chill one. **Choose…** opens the voice picker: every voice as a card with a few words
  describing it ("warm · polished · soft · transatlantic · woman"), filtered by kind (🗣 Natural, 🧪 Blends, 📱 This
  phone), by tapping those words (deep, British, calm…, all of them that are picked) or by a search, with ▶ to hear
  each and ★ on the best ones (`socials-voicepicker.js`). Two kinds of voice, both
  on the phone and offline (`socials-speech.js`):
  - **This phone's voices** (the browser's speech): nothing to download. On an iPhone, more and better ones
    (Enhanced, Premium) are added free in Settings → Accessibility → Spoken Content → Voices, and show up here.
    Only voices that speak on the device are offered (a computer's browser can list online ones that send the
    text away: those aren't). Each is described too: the common ones by name (Samantha: clear · friendly · woman;
    Moira: soft · lilting · Irish; the iPhone's novelty voices: Zarvox, Bells, Whisper…), any other by its accent or
    language, and "enhanced" or "premium" for the better downloads. An account's own voice (not chosen) is the
    best-sounding of them (premium, then enhanced), never a novelty or old robotic one; the picker lists them
    best first.
  - **🗣 Natural voices** (Sync and password, or right in the voice picker; a one-time download, about 330 MB): a
    small speech model (Kokoro 82M at full 32-bit quality: the 8-bit version sounded metallic and was no faster,
    the 16-bit one went silent on some voices; run by Transformers.js with WebAssembly, so no WebGPU needed; words to sounds by eSpeak NG) with 28
    English voices, American and British, women and men, that sound much more like people, and 15 blends of two
    of them (their styles mixed into a voice of its own: transatlantic, very deep, androgynous…, nothing more to
    download; the vendored kokoro.js takes "a+b" or "a*0.6+b*0.4"). Pitch moves a natural voice by making it at
    speed ÷ pitch and playing it back that much faster or slower
    (`socials-tts-worker.js`, `web/vendor/kokoro`: kokoro-js and phonemizer, Apache-2.0; eSpeak NG inside it is
    GPL-3.0). Its network is fenced in as the AI replies' is: the model's own files once, then nothing remote. It
    speaks sentence by sentence (the next made while one plays), so it starts after the first short phrase is
    made (a few seconds on a phone). When they're off or not ready, this phone's voice speaks instead.
  - **⚡ Fast voices (for phones).** The full natural voices are too slow on a phone's processor (a line can take a
    minute), so on an iPhone or iPad Socials uses 13 fast ones by default (Sync and password → ⚡ Fast / 🎙 Full):
    Piper (`socials-piper-worker.js`, ONNX Runtime Web in `web/vendor/ort/`), one LibriTTS-R model (~80 MB, CC BY 4.0)
    whose speakers were picked for clean recordings and a spread of pitch, brightness and pace, about twenty times
    quicker than the full voices. Each full voice maps to the fast one most like it (`FAST`, `fastFor` in
    `socials-speech.js`); Nova's is the crisp, polished, brisk one, named Nova. Each has a sample in `voices/` too.
  - **On an iPhone** a page may only start sound in the moment of a tap, so each 🔊 (and ▶, and Send while replies
    are read aloud) unlocks an ordinary audio player (a tenth of a second of silence played on it, as a blob: the
    page's rules allow blob: sound, not data:) and the natural voices play through it; it also wakes Web Audio, then speaks once the voice is ready; it plays even with the silent
    switch on (iOS 17's audio session). Anything that can't be heard says why in a short note, and **🔊 Test**
    (by the natural voices' download) plays a line and tells you which voice played, how long it took, or what
    went wrong. **Speed:** the voices run on the phone's graphics chip (WebGPU) where it can (several times faster),
    except on an iPhone or iPad, where it's a switch (⚡ Use the graphics chip, off by default: it can take more memory
    than Safari allows a page, which closes it); a load that never finished (the page was closed) means the next one
    uses the processor. Otherwise on its processor (about two seconds of work per second of speech), and back to the processor if the chip
    fails. Replies are made while they're "typing" and the newest message when a chat opens (when the voices are loaded already: opening a chat never loads them), and lines made are
    kept a while, so their 🔊 plays at once. Trying voices out (the picker's ▶, Edit profile's ▶ Preview) plays a
    sample of each natural voice made ahead and kept with the app (`web/apps/socials/voices/`, ~640 KB): at once,
    and before the voices are downloaded (the picker lists them all). If the audio player says it's playing but its clock doesn't move (silent, as seen on iPhones), the
    voice switches to Web Audio by itself and stays there; a voice that comes out silent, or takes more than 60 s to
    make, falls back to this phone's voice with a note. A 🔊 shows ⏳ while the voice is made and lights up only once
    sound has really started; if nothing started, a note says so.
- **Replies to comments** (Sync and password → Replies to comments, on to start): your other accounts answer
  comments on their own posts, a moment after you comment as another account, and about half of the generated
  and automatic comments: thanks for a compliment, an answer to a question (where: the place in its caption),
  banter back at a tease, something about what they named, the commenter @mentioned now and then; in the
  account's own voice, by the AI when it's on. Replies show under each comment (one level); **Reply** under any
  comment answers it as the account in use. The Owner's own posts are yours to answer (`commentReply` in
  `socials-chat.js`).
  Turn off, or remove the download, in the same place. The engine files (22 MB) are cached only once it's used.
- **Private and offline: no text leaves the app.** Every reply, comment, caption and the reading of photos and faces
  is worked out on the phone, and works offline: the built-in engine (`socials-chat.js`, `socials-predict.js`,
  `socials-style.js`) is part of the app, precached; the photo readers and face recognition are vendored models;
  the AI model is downloaded once and kept by the browser. The AI's worker has its network fenced in
  (`socials-ai-guard.js`): its own files from the app; while the model is being downloaded, plain GETs of that
  model's files from Hugging Face only (no body, no query, no other host or page); once it's on the phone, nothing
  remote at all; XMLHttpRequest goes through the same check, and WebSocket, EventSource and sendBeacon are taken away.
  A browser test watches every request while a post is read and captioned, comments are generated and messages are
  answered, and fails if any leaves the app. (Socials' only other network uses: the Sports front's public scores,
  and your own Saved Files copy, if set up, encrypted with your password on the phone before it's uploaded.)
- **Language: Tame → Adult.** A slider in Sync and password for the words in generated replies, comments and captions (every account is a made-up adult)
  (`socials-style.js`): **Tame** never swears (anything that slips in is cleaned: "holy shit" → "holy cow"),
  **Casual** says damn and hell now and then, **Spicy** swears freely like close friends do, **Adult (18+)** adds
  crude humor and flirty asides (banter, not explicit), and **Explicit (18+)** lets the on-device AI's messages,
  comments and captions be fully uncensored between consenting adults, sexual talk included (the built-in engine's
  words stop at Adult). Accounts marked ⭐ Celebrity are kept at Adult at most (`levelFor`).
- **Faces: who's in a new post.** Sync and password → Recognize faces in new posts (on to start): when a post's first
  photo (or three frames of a video) is read, each face is described by face-api's face recognition model
  (`web/vendor/face`, `web/apps/socials/socials-faces.js`) and compared with each account's profile photo (its face
  described once a photo and kept with the account). Anyone clearly there other than the one posting is added as a
  collaborator and tagged ("🤝 In the photo, added as collaborator: @amy ✕ Not them"), up to three. Clearly there
  (`matchFaces`): a distance under 0.5; not a tiny face in the background (under 4% of the photo's width); not about
  as close to someone else (the next account 0.06 further, unless under 0.36); for an account with several faces,
  near at least two of them when not very close (one stray face can't tag them); not near a face you said isn't them.
  **✕ Not them** takes them off as collaborator and tag and remembers that face as not them; taking one off in
  🤝 Collab does the same when the post is saved, and one kept on is learnt as them. A solo post's face counts as its
  account's only when near a face you've confirmed (its profile photo, ✓ It's them), so a photo of someone else on a
  profile doesn't teach the wrong face. All on the phone.
- **Download post (the Owner account).** ⋯ → Download post on any post saves its photos and videos: one
  straight away; several open a picker (all picked to start: tap to leave some out) with **Download all** and
  **Download selected**. On a phone they go to the share sheet (Save to Photos); elsewhere a download, or a zip.
- **Open in… (the Owner account).** On the Owner account, any photo post's ⋯ → Open in… → 🖼️ Photo Editor,
  🎭 FM or 👕 Fashion (as the base, the person to dress, or as the piece, what to put on) opens a copy of the
  photo there (FM and Fashion behind the Vault's password as always). What's done there stays there.
- **Messages.** ✈ (with how many are unread) lists the account in use's chats; start one with any other
  account (or Message on its profile). "Answer as @…" switches to the other account to reply. The account list
  shows each account's unread count: the Owner first, with **+ Add New** under it (a new account: Friend or
  Celebrity), then **Friends** and **Celebrities**, each listed apart in the same order: those with unread
  messages (the most first, then the latest), then the rest by when each was last switched to on this device,
  the latest first. An account's kind can be changed in Edit profile; older accounts are Friends.
- Home shows the posts of the accounts the one in use follows (and its own), newest first. Like (♥, or
  double-tap the photo) and comment as the account in use; Search finds accounts and shows every post as a
  grid; a profile shows its posts, followers and following.

All of it, photos (at most 1440 px) and videos included, is kept on this phone in IndexedDB and is still
there after a reload (`socials-store.js`): the accounts, posts and messages under one key, each photo and video
under its own as its bytes, written once. Not as Blobs: Safari on iPhone can lose a Blob kept in IndexedDB
after the app is closed and opened again. What was kept as Blobs before 3.06 is moved over when Socials is
opened (each that still reads); a photo whose file can't be read says so on its post instead of showing a
broken picture, and with Saved Files the copy in Drive brings it back at the next sync.

**When the phone cuts the storage connection.** iPhone Safari can cut a web app's database connection under memory
pressure (a big bulk upload with character matching, say), after which every read on it fails until the app is
reopened. The app's store (`web/lib/idb.js`) now opens a fresh connection by itself and tries again, so Socials,
the Saved Files scanner and the other apps carry on, still unlocked, with no reload or signing in. And what can't
be read is never taken for "nothing there": Socials' accounts, its key and the scanner's lists (matches, files
scanned, rejects, unknown people) are read strictly, so a failed read is an error (Socials says it couldn't be
read just now) instead of an empty Socials, a setup screen, or a list written back over the real one.

**Password.** Socials has its own password (separate from the Vault's, kept the same way: only a
salted PBKDF2 hash on the phone), set the first time it's opened and asked each time the app starts; five
wrong tries in a row wait 30 seconds. ☁ (top right) → Sync and password: change it, or 🔒 lock Socials now.
What's kept on the phone is encrypted too (AES-256-GCM, with a random key wrapped by one made from the password,
PBKDF2-SHA-256): the accounts, posts and messages, and each photo and video. The password opens it once a session
(Face ID opens the app; the password is asked for once if the key isn't open yet). Drafts put on accounts from
Saved Files (a scan's ✓ It's them) show above the feed: **📥 N drafts from Saved Files waiting for your OK**, each
to open on its account (then share it, as any draft) or discard.

**Face ID.** Sync and password → Set up Face ID makes a passkey (kept in the phone's passwords) that opens
Socials as well as its password (`web/lib/passkey.js`). Where the passkey can give the app a secret of its own
(WebAuthn's prf: iCloud Keychain on iOS 18 and later, among others), that secret encrypts the Socials password
on the device, so Face ID alone opens Socials and lets it sync; otherwise Face ID opens it and the password is
asked for once (until the app is closed) to sync. Changing the password turns that Face ID off, to set up again.
The Vault offers the same (Set up Face ID once it's open). Turn either off any time; the passwords
always work.

**On your other devices (through your Drive).** With [Saved Files](#saved-files) set up, Socials keeps a copy
in a **Socials** folder of your Saved Files folder, encrypted on the phone first with a key that only your
Socials password (or a recovery key, shown once when the copy is first made) opens: AES-256-GCM, the key
wrapped as Saved Files' own encryption does (`web/lib/vault.js`). In it: `socials-key.json` (the wrapped
key), `socials-data.ccs` (accounts, posts and messages) and one `socials-m-<id>.ccs` per photo or video (sent
once). A video over 24 MB (Saved Files takes 25 MB a file) asks when it's added to a post: keep it on this device only
(it won't play on your others), or save it as split files: equal parts, each encrypted, in its own folder
`socials-m-<id>/` (`part-01-of-03.ccs`…), joined back into the one video on your other devices; a sync cut off part-way
sends the missing parts next time.
**Offline.** Socials works offline like the rest of the app: posting, editing, messages, everything is kept
on the phone, and syncing simply waits (nothing is tried while offline) until the connection's back, then runs
by itself. On the Owner account, Sync and password shows **⏳ N files waiting to be saved to Saved Files**
(each new photo or video Drive doesn't have yet, and the accounts-and-posts file if anything changed), or ✓
when everything's saved; the ☁ at the top shows ⏳ with the count while there are. What's waiting is tracked on
the phone, so refreshing or closing the app before it syncs loses nothing: it's saved the next time Socials is
opened online (with its password). On another
device with Saved Files set up, opening Socials finds the copy and asks for its password, which becomes that
device's Socials password too. It syncs a few seconds after each change, when Socials opens and when back
online; the two copies are merged (each account and post as last changed on either device, deletions kept,
each device keeping the account it's using). Changing the password changes it for the copy in Drive too (it
needs a connection); a device whose password was changed elsewhere is asked for the new one. Forgot the
password: the recovery key opens the copy in Drive and sets a new one. Without Saved Files, nothing leaves the
phone. The rules live in `web/apps/socials/socials-core.js` and `socials-sync.js` (tested in
`test/socials.test.js`), the screens in `socials.js`.

## Saved status and work in progress

Every screen's top bar has the **Saved pill** (`web/lib/progress.js`, shown by `web/lib/progress-ui.js`): **✓ Saved**
once an edit is kept on this phone (it says **Saving…** while it's written), **☁ Syncing…** while something goes to
Saved Files, **☁ Synced** once it's there (after your last edit here), and **! Not synced** when the last send to
Saved Files failed (your edits are still on the phone). Anything in the background with Saved Files (an app checking
in as it opens, a plain upload, a layout sync) shows only on the pill: yellow while it runs (**Checking…**,
**Syncing…**), green once confirmed; no card. Tap it for when this phone last saved, when Saved Files last
got your edits (or why not, or that it isn't set up) and what was done lately. Apps don't have to report their saves:
every `localStorage` write (but the app's own bookkeeping: use counts, routes, caches) counts, and `lib/idb.js` and
`lib/saved-files.js` report theirs.

Anything that takes a while has a card in the **work panel** above the Dock: what it is, a bar (how far, with a
percentage and "6 of 12" when that's known; a moving bar when it isn't) and the time once it's been a few seconds;
then **✓** and what was done (green), or **✕** and what went wrong (red, until dismissed). Quick ones never flash up;
a background read shows only if it's slow. A card with **✕** while it runs can be stopped. An upload or download
while an app's own job runs is shown as that job's detail, not a card of its own. In the app now: Notes backup and
restore, texture pack backup and restore, Auto-Crop, Remove Pills, preparing a photo to save, bulk photo editing,
Video Shorts. (Saved Files' own uploads and downloads never get a card: during one of these jobs they're the step its
card shows; otherwise only the pill.) For an app's own job:
`const t = task('Backing up', { total }); t.step(i, detail); t.done('Backed up 12 notes')` (or `t.fail(error)`), or
`withTask(label, async (t) => …)`.

## Storage

**Storage** (Productivity, 💾; `web/apps/storage/`) shows all of the app's storage in one place, sizes in
KB and MB, and in GB from 1,000 MB (1 GB = 1,024 MB):
- **On this device:** a pie chart of everything the app keeps (Socials, drawings, notes, Characters,
  Fashion's pieces, work in progress, caches, settings, its files for offline use, and the browser's own
  share), each with its size and share; the total in the middle. Against the most this browser allows (a
  bar), and the small-settings store against its own ~5 MB. Whether the phone may clear the app's data, with
  **Protect it**. Each kind opens to its largest items; what can safely go has **Clear** (asked first).
- **📎 Files you added:** everything you uploaded or took in any app, each app its own slice and line:
  Notes' files (and its photos and voice memos), Socials' photos, videos and voices, Reader's books,
  Playlist's songs, Travel's pin photos, Garage and Inventory receipts, Plants and Parking photos, Flash
  Cards pictures and your backgrounds; the total in the middle (and in Settings → Storage). Encrypted
  Notes' files are counted without their names.
- **Google Drive** (with Saved Files set up): the whole Drive's space (a bar), and a pie of what's in it:
  Saved Files' own files, Socials' copy, the encryption keys and Decryption kit (counted folder by folder
  through the Saved Files script), and the rest of the Drive (Gmail, Photos, other files); how much of the
  app's part encryption adds.
- **Uploading to Google Drive: the limits.** 25 MB a file in Saved Files: the app has no server, so each
  file goes through your own Saved Files script (Apps Script) as text (base64, a third bigger), and Google
  takes requests to a script up to about 50 MB (held in memory to turn back into the file); 25 MB (about 33
  MB on the way) stays safely under it, downloads too. Socials copies photos and videos up to 24 MB (a
  bigger video stays on the phone it was posted from, unless you choose to save it split). A bigger file saved in
  Saved Files can be saved as a folder of split files instead. One file at a time, each within Google's 6 minutes a
  script run; everything counts against the Google account's space (15 GB free, shared with Gmail and
  Photos); Google's daily limits (750 GB of uploads a day) are far beyond normal use; nothing uploads
  offline (Socials copies it once back online).
- **How encryption affects storage.** In Drive, almost nothing: each encrypted Saved File is the file plus
  about 430 bytes (its header with the wrapped keys, the encrypted name, type and size, the check tag), each
  Socials file 32 bytes. Encrypted data can't be compressed, but Drive doesn't compress and photos, videos
  and PDFs already are, so they take the same room. The keys file (a few KB) and the Decryption kit (about 15
  KB) are kept in Drive so files can always be opened. Sending a file as text adds a third on the way (and
  counts toward the 25 MB), not in Drive. On this device it makes no difference: the app keeps things as they
  are (Socials too; its copy in Drive is what's encrypted).
- **Limits in the app** (as in Settings → Storage).

## Units

**Units** converts lengths, weights, temperatures, volumes, areas, speeds, times and data sizes, and money:
type an amount, pick From and To (⇅ swaps them); the answer, and the amount in every other unit under it.
Each tab has its icon (📏 Length, ⚖️ Weight, 🌡️ Temperature, 🧪 Volume, 📐 Area, 🚀 Speed, ⏱️ Time, 💾 Data,
💱 Currency, 🌐 Time Zone). Currency by the day's rates (the European Central Bank's, from frankfurter.app, else open.er-api.com),
kept on the phone so it works offline with the last ones loaded. **Time Zone**: a time and date, a place to
start from and a destination (US states, countries and cities, or any time zone by name; ⇅ swaps them, Now
sets the current time there); the time there, its day (the next day / the day before) and the difference,
daylight saving counted for that date, and the same moment in the world clock's places
(`web/lib/places.js`, the browser's own time zone data, offline).

## Clock

**Clock** (Productivity, 🕐; `web/apps/clock/`):
- The three tabs (🌎 World Clock, ⏲️ Timer, ⏱️ Stopwatch) are one card across the width, divided by lines.
- **World Clock:** each place over a picture of it, drawn in the app (`apps/clock/scenes.js`, vector art, offline):
  mountains for Colorado, the Golden Gate Bridge for California, the Statue of Liberty for New York, palms and a
  volcano for Hawaii, Big Ben for London, the Brandenburg Gate for Germany, the Carpathians and Bran Castle for
  Romania, the Eiffel Tower, Mount Fuji, a desert, else a city skyline; its sky follows the time there (day,
  sunrise or sunset, night with stars), and the time is white over a dark shade, clear on any of them. The first
  place large at the top (Colorado to start) with its seconds and date, the others
  in two columns below (California, New York, Hawaii, London, Germany, Romania to start), each with its day
  (Today / Tomorrow / Yesterday) and how far it is from the first. **+ Add New** searches a state, country,
  city or any time zone; **Edit** reorders them (drag ☰; the first is the large one), changes one (tap its
  name) or removes one (✕). Kept on this phone.
- **Timer:** hours, minutes and seconds (fitting the phone's width), or a preset (1 to 60 minutes); a ring counts down; Pause, Resume,
  Cancel; when it's done it rings (a tone, and a buzz where the phone allows) while the app is open (a web
  app can't ring when the phone is locked). It keeps counting if you leave the Clock.
- **Stopwatch:** Start, Stop, Lap (the fastest lap green, the slowest red), Reset; it keeps running if you leave.

## Garage

**Garage** (Productivity, 🚗; `web/apps/garage/`): your vehicles, each with its maintenance schedule, a 3D model with
its parts, and its details. The **2013 Volvo S60 T5** is built in (its specs and Volvo's schedule); **＋ Add vehicle**
takes the year, make, model, trim, VIN (optional) and miles, and the first time looks it up in NHTSA's free vehicle
database (no key): the VIN decoded (body, engine, horsepower, fuel, drive, transmission, where it was built), recalls
for that model year, and the overall crash rating (↻ Look up again; built-in details stay when offline). Set the
**Odometer** at the top.
- **Schedule**: each job (oil, inspection, tire rotation, filters, brake fluid, spark plugs, transmission fluid,
  timing belt, coolant, wipers, battery…), its interval in miles and months, when it was last done and when it's next
  due ("in 9,800 mi · by Dec 2027"), most urgent first, coloured overdue / soon (within 1,000 miles or 30 days) / fine.
  **✓ Done** asks the miles and records it (Service history). The S60's is Volvo's (service every 10,000 miles or 12
  months; timing belt every 120,000 miles or 10 years), with a few jobs owners commonly add marked; other vehicles get
  a general schedule. Confirm against the owner's manual.
- **3D**: the car's shape from its real dimensions (`garage-3d.js`'s `SHAPES`: the 2013 S60's own, from Volvo's
  figures: 4,628 mm long, 1,865 wide, 1,484 high, 2,776 mm wheelbase, 235/45 R17 tires, its fastback roof falling into a
  short trunk; other vehicles a sedan, hatchback, SUV or pickup by NHTSA's body class or the model), its body lofted
  from rounded sections, with glass, grille, headlights, tail lights, mirrors and 5-spoke wheels, see-through so the
  parts inside show as yellow dots: drag to turn it, pinch (or the mouse wheel, or + −) to zoom, tap a dot for its part.
  It's drawn on a studio backdrop that stands out from the car whatever the app's theme (light behind a dark car,
  dark behind a light one). **Find a part** ("oil filter", "battery", "pollen filter"…, by name, other names or system)
  and the view turns to it. A chosen part is drawn in the car as a shape of its own (`partShape`: a box, a cylinder, the
  brake disc and caliper, all four tires, both headlights…) in magenta, at least about 30 px across with a ring around
  it, and the other dots are hidden until it's let go (**Show all parts**, or a tap on the empty space). Each part's card says where it is and gives **three DIY videos on YouTube**: the job for this
  exact vehicle, where the part is and how to reach it, and the same platform's guides (Volvo's P3 cars: S60, V60, XC60,
  S80, XC70 of 2011–2018 share most parts) or common problems; paste a YouTube link to **keep** up to three videos of your
  own for a part; and the parts shops (FCP Euro, RockAuto).
  Locations are approximate (`garage-core.js`'s `PARTS`).
- **Parts**: every part, searchable, each with where it is and Show in 3D.
- **Details**: the specs, NHTSA's recalls and crash rating. The vehicle card at the top shows the odometer and what's
  overdue or due soon; ＋ adds a vehicle.

Kept on this device, and on your others with Saved Files (it's part of your layout: Command Center/Layout.json).

- **Costs**: ⛽ fill-ups (date, odometer, gallons, cost; a full tank or not) and 🧾 expenses (service, parts, repair,
  insurance, registration, tolls and parking, wash, other). Miles per gallon between full tanks (average, best, worst,
  and a chart), the cost per mile over the miles logged, and spending by month for the last year (fuel and the rest,
  stacked; a tooltip on each bar, and the same as a table). **📷 Scan a receipt**: its photo is read on the phone
  (Tesseract, offline): the total (the TOTAL / AMOUNT DUE line, else the biggest amount), the date, gallons, the shop,
  and what kind it is, filled into the form to check; the photo is kept with the expense (on this device).
- **3D** is drawn by the phone's graphics chip (WebGL, `garage-gl.js`): a depth buffer, smooth shading across the
  body's curves, highlights and smoothed edges; the canvas's own drawing where WebGL isn't there.
## Law School

**Law School** (Productivity, ⚖️; `web/apps/lawschool/`) has three sections, picked from **☰** in the top bar (the bar
shows the one you're in; each its own address: `#/lawschool`, `#/lawschool/study`, `#/lawschool/settings`):
**Tracker**, **1L Study** and **Settings**.

### Tracker

- **Dashboard**: decisions in (admitted, waitlisted, denied), still waiting (submitted, complete, under review,
  interview) and admitted; **Coming up**, soonest first: every school's deadlines (seat deposits and others; not a
  denied or withdrawn school's) and your **key dates** (a FAFSA date to start, March 1, 2027, labelled as a typical
  school priority date to check, not the federal deadline; add an LSAT retake or anything else, edit or remove them).
- **Statuses** (nine, each with a colour that white text reads on at 4.5:1 and its own glyph, so status never rests on
  colour alone): Not Submitted ○, Submitted ↗, Complete ✓, Under Review …, Interview ☎, Waitlisted ⏸, Admitted ★,
  Denied ✕, Withdrawn ⊘. Setting a decision (admitted, waitlisted, denied) fills in today as its decision date.
- **The map**: the schools as pins on a map of the US. **＋** adds a school (its name and state); it's looked up on
  Wikipedia (and Wikidata) for its picture (made small and kept here), summary, place on the map and website, else
  pinned in the middle of its state. On the whole map, **tap a pin to set its status**; **tap a state to zoom in** (‹ All
  states to come back). Zoomed in, **tap a pin for the school**: its status; **Decision** (decision date, seat deposit
  deadline, which is its "Seat deposit" deadline, so reminders keep working; scholarship a year; your net cost estimate;
  IP and tech program notes); its picture and summary; its admission numbers, filled in from every ABA-approved school's
  Standard 509 disclosure (2025 entering class: acceptance rate, LSAT and GPA percentiles, applications and offers,
  tuition, scholarships, first-time bar passage) in `aba509.js` (from OpenLawPrep's cleaned dataset of the ABA's files,
  MIT; `scripts/build-aba509.mjs`), matched from its name, Wikipedia title and state ("DU", "CU Boulder", "UCLA"…;
  **ABA school** picks another; anything typed over a number is kept); its deadlines; 🌐 website, 📊 509 disclosure and
  Wikipedia. The states are us-atlas's (public domain, US Census Bureau), drawn in Albers USA in `us-states.js`.
- **Compare**: the admitted schools side by side, the biggest scholarship first: scholarship, your net cost, tuition
  (ABA 509), seat deposit deadline, place, and IP/tech program notes, each editable there. Above them, **Cost of
  attendance (a year)**: tuition (non-resident unless you tick "I'd pay in-state tuition") less your scholarship plus
  12 months of the rent you enter for a typical place near campus (**Rent near campus**, with 🏠 Look on Zillow beside
  it, also in each school's Decision box), and three years of it; the lowest marked, schools missing a number last
  (`costOfAttendance` in `lawschool-core.js`; fields `rent` and `inState`). A table on a wide screen, a card a school
  on a phone.
- **Data**: `cc.lawschool` = `{ schemaVersion: 2, schools, keyDates }`. Data from the first version is upgraded in place
  on load (`migrate` in `lawschool-core.js`: every field kept, `accepted` → admitted, `pending` → submitted, new fields
  empty), with the first version's data kept once, untouched, under `cc.lawschool.v1-backup`. It runs on every load, so
  data synced over from a device still on the old version reads right too. Kept on this device, and on your others with
  Saved Files (part of your layout). The assistant's "I got into Yale" sets Admitted; reminders and the Home badge read
  the deadlines and key dates.

- **🏠 Rentals under $2,000 within 2 mi** (each school's details): Zillow's homes for rent under $2,000 a month in a map
  box 2 miles each way around the school's pin (`zillowRentals` in `lawschool-core.js`; without a pin, its city). It's
  an ordinary https link: on a phone with the Zillow app, tapping it opens the app (Zillow's universal link); on a
  computer, Zillow's website in a new tab.

### 1L Study

A daily study game for first year (`study/`): content in `content.js` (read-only), rules in `study-core.js`, progress
kept apart from the tracker under `cc.lawschool.study` (versioned; migrated in place), so content updates never touch it.

- **Home**: rank and XP (Pre-Law → 0L → Summer Associate → 1L → Law Review → Clerk → Partner, a bar to the next) and the
  daily streak with freezes (❄: one for every 7 days studied in a row, 2 banked at most; a missed day uses one;
  America/Denver days); **Daily Docket**, three quests a day, seeded by the date so they're the same all day, drawn with
  the phase in mind (review flashcards, brief a case, score 80%+ on a subject's quiz, a drill, readiness items…), with a
  bonus for clearing all three; flashcards due; the countdown to orientation (Aug 15, 2027
  to start; editable in Settings) and this **phase** with its modules: Dec–Feb orientation (and LSAT retake prep),
  Mar–May the core subjects and case briefing, Jun–Jul writing and exam technique, Aug readiness and rest.
- **Continue** (at the top of Home): **▶ Resume** a quiz or a flashcard session left part way (on this device, for 14
  days; `cc.lawschool.study.resume`), at the question or card where you stopped; and the course's next module (the last
  one opened if it isn't complete, else the first that isn't), with its next step and a bar of its steps.
- **The course, at a glance**: each section (How law school works, 1L core subjects, Skills) shows "n of m complete" (✓
  Section complete when all are) and a bar; each module in it ✓ Complete, ◐ In progress (its steps done of all, and
  what's next) or ○ Not started (🏅 when mastered).
- **A module's steps** (`moduleSteps` in `study-core.js`), checked off as they're done, with a button for each: read
  the overview and concepts, study all its flashcards once, pass its quiz (80%+, once), and each **practice task** (a
  checkbox, +5 XP the first time; kept in `tasks`, merged across devices). All done: **✓ Complete**, and **Next module:
  … ›** takes you on (before that it's there too, as "Skip ahead to", for when you want to).
- **Your progress** (a legend beside the coursework, shown at first): the course (modules complete, steps done), the
  module you're in (its steps), your rank and XP, the streak, today's XP, the docket, cards learned, briefs and the quiz
  average. On a phone it's a small strip that stays under the top bar (the course, the module, three numbers); on a
  wide screen, a column on the right with every step. **Hide** folds it to **📊 Show progress** (remembered).
- **Modules** (each an overview, key concepts, flashcards, a quiz with explanations, practice tasks): How Law School
  Works (case method, Socratic method, finals and the curve, why 1L grades matter, outlining, IRAC, 2L/3L), The IP Path
  (patent, copyright, trademark, trade secrets, licensing; the patent bar for prosecution only), Contracts, Torts,
  Property, Civil Procedure, Criminal Law, Constitutional Law, Legal Research & Writing, Case Briefing and Plain-English
  Writing: introductory overviews of general, majority rules, not exhaustive doctrine or legal advice.
- **Flashcards**: Leitner boxes (Flash Cards' `review`): a card you know comes back later and later, one you miss now.
  **Quizzes**: one question at a time with why; a module is mastered at a 90%+ average over its last 3 quizzes.
- **Briefs**: a guided template (Facts, Procedural History, Issue, Holding, Reasoning, Rule, Notes), saved and searched
  across every field. **Cases to brief**: Alice Corp. v. CLS Bank (2014), Andy Warhol Foundation v. Goldsmith (2023),
  eBay v. MercExchange (2006), then Diamond v. Chakrabarty, Feist v. Rural, KSR v. Teleflex, Campbell v. Acuff-Rose,
  Marbury v. Madison, Erie v. Tompkins and International Shoe (marked VERIFY in the code): a short summary each and
  free links to Justia, Cornell LII and Oyez, not the opinions themselves.
- **Writing drills**: wordy sentences (written for the app) to rewrite at or under a target word count, a live count,
  a hint each. **Prep books**: Getting to Maybe (Fischl and Paul), 1L of a Ride (McClurg), Legal Writing in Plain
  English (Garner), with chapters you add as you read, checkboxes and notes. **Readiness**: checklists for money, deciding,
  work and moving, the school (orientation, academic support, counseling…), and rest.
- **XP** (one config, `XP` in `study-core.js`): a flashcard session 5, a quiz 10–20 by score, a brief 40, a drill 25, a
  readiness item or a book chapter 10, a module read 5, the docket 30. **Badges**: first brief, ten briefs, 7/30/100-day
  streaks, a module mastered, all core subjects mastered, every prep book finished, a docket cleared, 100 cards learned,
  5 drills, every readiness item. **Stats**: XP each day for 30 days (an inline chart), quiz accuracy by subject, and a
  12-week streak calendar.
- **Sync**: part of your layout with Saved Files; two devices' progress is merged, not overwritten (`mergeStudy`: each
  day's counts the higher, cards by their latest review, briefs by their latest edit, ticks and badges from both; a reset
  on either wins over what came before it).

### Settings

**Appearance**: System, Light, Dark or Custom (any background colour), for all of Command Center (`theme.js`; text,
muted text and cards worked out from the background so text reads at 4.5:1 on the background and on cards, rounded
colours checked, for every colour). In Law School no text sits on the tint (`--idle-bg`), and nothing unavailable is
faded: a dashed border, muted text and ⊘ instead. **Backup and restore**: Export everything, the tracker only or study
only as one JSON file (`command-center-lawschool`); Import checks the file, says what's in it, and keeps what was there
aside (`cc.lawschool.before-import`) before replacing it. **1L Study**: the orientation date and a daily reminder at an
hour you pick, only on days you haven't studied (with Command Center's reminders on). **Reset study progress** (type
RESET): clears study progress only, never the tracker.

## Travel and World Trivia

World is two apps now: **Travel** (Productivity, ✈️; `world.js`: the map, your pins with notes and photos, the places'
bios; it keeps World's id and `#/world`, so your pins, photos and home spot stay; old `#/travel` links open it) and
**World Trivia** (Games, 🏆; `trivia.js`, `#/worldtrivia`: every Trivia game, its own app; the assistant's "start world
countries trivia" opens it). Below, the Map tab is Travel and the Trivia tab is World Trivia.

**Travel** (`web/apps/world/`): the whole world on a map with its country borders. **Drag** to scroll
it (it wraps round, east to west), **pinch, double-tap or scroll** to zoom (＋ / − too; ⤢ back to the whole map); zoomed far out it turns into a
**globe** you spin. Zoomed in on the US, its states show, and closer still its counties (`lazy/us-counties.json`,
downloaded the first time and kept). Elsewhere, the 10 biggest cities of each of the 20 most populous countries show as
you zoom in. **Map tab**: tap a country (any; the 50 most populous show their population rank) or a city for its
picture and a short bio from Wikipedia, kept on this device after the first look (the country card lists its biggest
cities). **📍 Add pin**, then tap the map: a pin named for the place, with notes, photos (made at most 1600 px and kept
on this device, in IndexedDB) and a date: the day it was added, unless you give it one. Your places are listed below,
newest first. **🧳 Trips** (`trips-core.js`): ＋ New trip gives it a name and its dates ("In 12 days · 7 days", "Day 3
of 7", "Ended …"). Stops are added by tapping the map (named for the city, region or country) or from your places, each
with a day, moved ↑ ↓ or removed. The open trip's stops show on the map numbered and joined by a dashed route, with
the distance between them. A packing list: add items, ＋ The basics, tick them off (a bar), Uncheck all. Notes too.
Trips are listed with what's going on now first, then coming up, then past. They're part of your layout like pins,
merged across devices (each trip's newer copy wins, and one removed on either goes). **Trivia tab**: Countries of the world (197), US state capitals (50), and the capitals of Europe, Asia,
Africa, North America, South America and Oceania. Start: 15 minutes, a text box and an empty map; each one you name
fills in (a small green burst) and the count goes up. Names are matched whatever the case, accents or punctuation, with
"St"/"Saint", "Rep of", "&"/"and", "The …" and the other names countries go by (UK, UAE, USA, DRC, Ivory Coast, Czech
Republic, Burma, Holland…); a name is taken the moment it's typed and the box cleared ("Niger" at once; keep typing past a found one for
"Nigeria"). The Trivia maps zoom in (they stay flat, never a globe); ⤢ Whole map puts the view back. Give up (or time's up) and the missed ones show in red, listed below; the ten best results of each game (most
found, then fastest) are kept. Pins (without their photos) and high scores are part of your layout, so they're on your
other devices with Saved Files. Map data: world-atlas (Natural Earth, public domain) and us-atlas (US Census Bureau),
simplified by `scripts/build-world-data.mjs`, which also writes `world-data.js` (names and capitals from
world-countries, ODbL; cities from GeoNames, CC BY 4.0); drawn with d3-geo and topojson-client (ISC, in `web/vendor/`).

Zoomed in on any other country, its **states or provinces** show (Natural Earth's admin-1, public domain, one small
file per country in `lazy/admin1/`, made by `scripts/build-world-admin1.mjs`, fetched the first time you zoom in
there); tap one for its card. More **Trivia**: Flags of the world (every flag; type its country to name it), Find the
country (tap the one named; three wrong and it's shown), US states, and Landmarks (76 famous places: tap the country
each is in). **Photos on all your devices**: with Saved Files encryption on and unlocked, each pin photo is kept in
Saved Files → World photos, encrypted (never sent unencrypted); one added on another device comes down when you open
its pin, one removed goes from everywhere (`world-photos.js`). Pins from two devices are merged (both kept; the newer
copy's notes; the photos of both).
## Assistant

**🎙️ Assistant** (at the top of every screen, or ⌘/Ctrl + K; `web/lib/assistant.js`): say or type an app and/or what to
do, and it's done. It works out what you mean (`assistant-core.js`, tested on its own) from everything in Command
Center: your apps (and what people call them), your Law School schools, World's Trivia games and countries, Settings'
cards. Actions:
- open any app, Socials' new post or messages, a Settings card, Home;
- start a World Trivia game, show a country on the World map;
- set a Law School school's status ("I got into Yale", "mark CU Boulder as waitlisted", "withdrew from …"), add a school;
- start or cancel a timer, start or stop the stopwatch;
- work out a sum ("18 percent of 64", "12 times 4 plus 3"; a small parser, no eval);
- add a note or grocery items, log a Garage fill-up, turn reminders on or off.

Several at once with "then". Words a phone mishears are matched loosely (a letter or two off). When it's sure, it does
it (and says so, in the device's own voice, unless that's off); when it isn't, it shows the likely choices to tap, or
asks you to say it another way. A Vault app asks for the Vault's password (or Face ID) in the panel first. Speech:
on this device by Whisper tiny (English, about 40 MB, downloaded once when first used, after asking; run by
Transformers.js in `assistant-asr-worker.js`, its network fenced like Socials' AI: nothing you say leaves the device),
or, if chosen under ⚙ Listening, the browser's own recognition (quicker; the browser may send the sound to Apple or
Google). Typing always works. Apps take what it asks of them when they open (`lib/intents.js`).

**🎙️ Voice** (Settings → Voice; `lib/voice-profile.js`, `lib/voice-features.js`): needed once before the assistant
listens. You say ten short command phrases, kept on this device only, encrypted with AES-GCM and a key the browser
keeps and won't export. From them it computes:
- **Your voiceprint** (MFCCs over your speech). With **Answer only my voice** on, a command that doesn't sound like you
  is ignored.
- **Each phrase's pattern.** A command that sounds like one of them (dynamic time warping) is recognized even when the
  speech model isn't sure.
- **The words the speech model mishears for you,** put right in later commands.

"Delete my voice data" removes it all, the key included.

## On a computer

**Wide and narrow windows** (`web/lib/wide.js`, the end of `styles.css`). From 960 px wide, short of the desk below (an
iPad, a laptop's smaller window, a touch screen): the home screen is two columns, your cards (Search, widgets,
reminders, Updates) at the left and kept in sight, the apps at the right, more across. In an app, a stack of three or
more cards (Settings' sections, Garage's jobs, Budget, Storage, Focus, Meal Planner, Bills, Video Shorts…) is two
across, in reading order and as wide as the window allows; a card that opens makes only its own row taller, and
anything in the stack that isn't a card (tabs, a heading) runs across both. Apps with a layout of their own are left
alone, and an app opts out with `data-cc-single` (Law School's tracker does). Under 380 px (an app beside another in
split view) the padding and home tiles are smaller, so nothing is cut off.

In a wide window with a mouse (1400 px or more; `web/lib/desk.js`): a simulated desk, all on one screen.
- **Three monitors** on the desk: Productivity, Creativity and Games (as the home screen groups apps, your moves
  included), each with its own app open at once, each app on one monitor. The monitors touch, side by side. What's
  open is kept after a reload, and Home (the Dock's middle button) clears them. Apps that are pages of their own
  (Games, Trade Desk…) open inside their monitor.
  - **◀ ▶** beside a monitor's name change its category (Productivity, Creativity, Games…), showing that category's
    apps; an app opens on a monitor showing its category (switched onto the last one used, if none is).
  - **Merging:** the small box at a monitor's top right. Tick one, then another: the two (and any between) merge into
    one, showing the first one's app. Untick it to separate them. With two merged, the third still changes category
    with ◀ ▶, and can be ticked and then the merged one to merge all three.
  - **Wide apps across two by themselves:** an app that needs more than one monitor's width (its `NEED` in
    `desk.js`: Files, Draw, Calendar, Sports, GTA and others, depending on your screen) opens merged with a neighbour
    showing no app (the right one first), so it isn't cut off. It separates again when the app closes or a narrower
    one takes its place. Monitors merged by hand are left as they are; with both neighbours busy it stays on one
    (⛶ full screen stands out).
  - **‹ Apps** is big while the app fits its monitor; when it doesn't, **⛶** (full screen) is picked out. **Full screen**
    puts the app over the whole desk, a page of its own; **‹ Desk** (or Escape) goes back.
  - Nothing about how the monitors are used is kept (an earlier version's notes are erased).
- **A window behind the monitors** (`desk-sky.js`): the sky as it is now where you are, from your Weather place.
  - Its colour follows the sun's height (NOAA's approximations): night with stars, dawn, day, dusk. The sun crosses
    the window and the moon shows at night.
  - The weather is what Weather last loaded: drifting clouds, rain, snow, fog and a storm's flashes, with the
    temperature and conditions on a label. Over the sky is the rest of Weather's news: today's high and low, the chance
    of rain, any alert, and the next few forecast periods. Tapping the window opens Weather. Fog shows whenever the
    forecast has it, even beside "Sunny" or when only the period's forecast opens with it ("Patchy Fog then Sunny"):
    a pale veil over the window with drifting banks, the sun dimmed behind it, and "patchy fog" on the label.
- **On the wall:** car keys on a hook at the top left. Tap them and choose **Garage** or **Parking** (Parking isn't
  on a monitor's apps on the desk; on the phone it's in Productivity).
- **On the desk** (each opens its app on the monitor nearest it, and none of them is on a monitor's apps):
  - A clock: the time; tap it for **Clock** (world clock, timer, stopwatch).
  - A calculator lying flat on the desk, between the middle and right-hand monitors' stands: **Calculator**.
  - A desk calendar (bottom right): today, and below the date the next few events from Calendar (none shown when
    nothing's coming up); tap it to open Calendar.
  - A phone on a stand, behind the clock and above it: Sports. Today's games of your teams (live ones first, with the
    score and the TV channel), or else the next or latest game; tap a game to open it.
- No Updates card on the monitors: its weather, calendar and sports are on the window (Weather, the middle monitor),
  the calendar (Calendar, the right) and the phone (Sports, the left).
- **🔐 Admin** (at the top, on the phone's home screen too): asks only for the Vault's password (or **🔓 Use Face ID**,
  when it's set up for the Vault), nothing else said; right, the Vault opens (already open in this tab: straight in;
  no password yet: the Vault sets one up). Private Socials is in the Vault, behind Socials' own password.
- The Dock and every app work as on the phone, and phones keep the phone layout.

## Home folders

**Folders** (`web/lib/home-folders.js`, wired in `app.js`), like the iPhone's. While editing the home screen (a long
press), an app dragged and held over the middle of another app's icon for about half a second makes it grow; let go
and the two become a folder (named after their category, first the one held over), or the app goes into the folder
held over. Near an icon's edges apps still move aside as before. A folder sits where its first app is in your order,
in that app's category, and shows its first four apps as a 2×2 icon; a tap opens it over a blur, four apps a page
(swipe for more, with page dots); tap its name to rename it; hold an app to take it out (it goes back beside the
folder); a folder left with one app is that app again. Stored as `cc.home.folders` ({ id: { name, apps } }, synced with
your layout); Settings → Edit Home Screen → Reset to default order clears them. (The computer desk's monitors list
apps without folders.)

## iPhone touches

`web/lib/badges.js`, `quick-actions.js`, `spotlight.js` (+ `spotlight-core.js`) and `live.js` (+ `live-core.js`),
wired in `app.js`.
- **Badges**: a red count on an app's icon (folders show their apps' total) for bills late or due today (not
  autopay), plants due, Garage service overdue, warranties ending, Law School deadlines within 7 days and unread
  Mail (from the cached inbox). Worked out on the phone from each app's own data; off with Settings → Edit Home
  Screen → Badges on app icons (`cc.home.badges.off`, synced with your layout).
- **Quick actions**: a long press (½ s) opens the app's shortcut menu (New note, New event, Add a bill, Timer…, passed to the app as an intent), plus Edit Home Screen and Hide from Home. Holding on, or moving with the
  menu open, closes it and starts editing as before.
- **Search** (Spotlight): the Search pill on Home, a pull down at the top of Home, or `/`. Searches apps, Settings
  pages, notes, events, bills, Inventory, recipes, checklists and more, and works out sums (a safe calculator, no
  `eval`). Everything is read on the phone.
- **Live strip**: a running or paused timer, the stopwatch, a parking meter and live games of your teams show in a
  black pill above the Dock, updated each second and hidden inside the app it's from; with more than one, a tap
  lists them.

## Focus

`web/apps/focus/` (rules in `focus-core.js`). A focus timer: sessions (25 min by default) and breaks (5 min, or 15
after every fourth; all set in Timer settings), each session tied to a task of yours, and a task to an app (Law
School, Language…) with Open › to go there. Pause and resume, Finish now (what ran counts, at least a minute), or Stop
(not counted). Today's minutes and sessions, the last 7 days as bars, the day streak, minutes by task. A phase that
ends with the app closed is counted when it's next opened. Records `focus:min` and `focus:session` for Game of Life;
the Live strip shows a running session (`lib/live-core.js`); reminders (Settings → 🔔, with the Clock timer) tell you
when it ends. Kept as `cc.focus` on this phone (not synced: a running timer is the phone's own).

## Meal Planner

`web/apps/meals/` (rules in `meals-core.js`). The week from Monday (‹ › for others), each day's breakfast, lunch and
dinner: a recipe from Recipes (for the servings you choose), anything typed, or a leftover. ✓ Cooked records
`meals:cook` (and `recipes:cook`); made for more servings than People, the rest becomes a leftover good for 3 days
(Leftovers tab: Tonight, or Gone). Grocery list: the planned recipes from today to the end of the week, scaled and the
same ingredient put together (by Recipes' `itemName`), added to Notes' grocery list (`grocery.v1`) in a tap. With
prices in Recipes, the week's cost. Kept as `cc.meals`, synced with your layout.

**Recipe prices** (`recipes-core.js`): each ingredient line's price for the amount written (`costs`), a recipe's
cost and a serving's; remembered by ingredient in `cc.prices` (synced) and suggested in other recipes. After ✓
Finished in Cook, Log $… to Budget adds an entry under Groceries. 📅 Plan it opens the Meal Planner with the recipe.

## Connected apps

- **Garage → Costs**: ⛽ *What a drive costs*: miles (or a Travel trip's, straight between stops), round trip, miles
  per gallon (from full-tank fill-ups, or your own, `v.mpg`) and price a gallon (the last paid, or `v.gasPrice`);
  `tripFuel` in `garage-core.js`. 🧾 *Owning it*: a year all in (fuel and expenses of the last 12 months plus bills
  with this vehicle chosen in Bills, `b.vehicle`), a month, and the car's value (`v.value`), counted in Inventory's
  total and listed there under Vehicles.
- **Travel trips → Bring it together** (`trips-core.js`): 📅 into Calendar as an all-day event every day of the trip
  (updated in place after), ✅ its packing list as a checklist (ticks from either kept), 💰 a Budget category for it,
  🎟️ Events in its first stop's city on its dates (live search with your keys), and its fuel cost with your car.
- **Notes links** (`lib/links-core.js`): `[[Title]]` links a note (a title with no note offers ＋ to make it); notes
  linking to this one show as Linked from; bills, trips, things you own, recipes, checklists, plants, vehicles and
  Focus tasks named in a note (whole words) show as Mentions that open them; 🔗 Link a note inserts one.
- **Search actions**: Spotlight asks the assistant's understanding (`lib/assistant-core.js`) and, when it's sure,
  shows *Do it* first (Return runs it): timers, the stopwatch, notes, the grocery list, fill-ups, and new ones: a bill
  (`add bill Netflix 15.99 monthly`), a focus session (`focus 25 minutes on torts`), a meal (`plan tacos for dinner
  tomorrow`).
- **Home widgets** (`lib/widgets-core.js`, drawn in `app.js` after the home screen): bills due this week or late,
  plants to water, the next meal today, focus today, the month's spending, car service due; each only when it has
  something to say, two to a row; Settings → Edit Home Screen → Widgets switches each off (`cc.home.widgets`, synced).

## Playlist

`web/apps/playlist/`: `playlist-core.js` (reading songs, keys, the hand-offs and the order), `playlist-dsp.js` (the
listening), `playlist-net.js` (the lookups). Songs come in typed or pasted (`Song – Artist`, `Song by Artist`,
`album: Name – Artist` for a whole album; numbering and times dropped), as Apple Music / iTunes song and album links
(looked up by id), from a screenshot (read on the phone with the same reader as Rap and Garage, then checked before
adding), from a Library.xml (Music / iTunes → File → Library → Export Library), or as audio files (named `Artist -
Title`, kept in IndexedDB on this phone, and a song can get its file later). Spotify links and Apple Music playlists
can't be read by a web app: the app says to screenshot or paste them.

**Listen & order:** a file is decoded and resampled to 11 kHz mono on the phone and its first and last 20 seconds are
heard. A song without one is looked up on iTunes Search (free, no key; it retries by artist when the full name finds
nothing), and Apple's 30-second preview (from the middle of the song) is heard as a stand-in for both ends. With a
GetSongBPM key (Sources; kept on this phone, never synced), its tempo, key, danceability and acousticness fill in
what wasn't heard; their terms ask for the link back shown under the list. Only song names and artists are sent (to
Apple and GetSongBPM), only on Listen & order, and Sources can switch that off.

**Listening** (`analyze`): tempo from spectral flux with a comb over 1-4 beats (within about 1.5 BPM on test tones;
double or half time counts as a match); key from spectral peaks 80-1000 Hz in a chromagram against Temperley's
profiles (on 12 real previews, 6 exact and 5 more on the relative major/minor or a fifth away, which are neighbours
on the Camelot wheel); loudness (RMS dB); fade in/out (the first or last 3 seconds against the rest); brightness
(spectral centroid). Vocals (`vocalOf`) are estimated from the main pitch (100-800 Hz) gliding between frames as
voices do, against holding steady as keys and plucked strings do: on real previews 6 of 8 singers and 6 of 7
instrumentals came out right (a synth with pitch sweeps reads as a voice). An estimate, not a separation.

**Ordering** (`transition`, `orderSongs`): the cost of one song's ending into the next one's beginning, made of the
tempo gap (half and double time allowed), Camelot steps, the energy change (a big jump up costs more), vocals
straight into vocals, tone, and the genre family and themes in the titles (love, night, summer, party…), plus a
nudge to keep one artist's songs apart. The order is the cheapest path through all the songs, tried from every song
as the opener (an energetic opener costs a little) and improved by reversing stretches (2-opt). Each pairing gets a
line from what made it work, and what to know ("The same tempo (100→101 BPM), neighbouring keys (8A→8B), both pop.").
Kept as `cc.playlist` (synced with your layout; the audio files stay on the phone they were added on).

## Fun Facts

`web/apps/funfacts/`: 2,057 cards, one short fact each, in 19 categories (`funfacts-core.js` builds the deck, gives each
card a stable id from its words so favourites survive new cards, and keeps the view: categories or favourites, in
order or shuffled by a seed kept until you shuffle again, and the card you were on). The cards in `data/`: hand-written
facts (`facts-a.js` … `facts-e.js`, one a line; well-established facts only, each batch checked for accuracy and
common myths, which are only ever mentioned as myths) and generated country cards (`countries.js`, from
world-countries, ODbL, by `node scripts/build-funfacts.mjs <world-countries package>`: landlocked and doubly landlocked
countries, single neighbours, island nations, the most neighbours, what people are called, each country's name in its
own language, several capitals, official languages or currencies, the largest and smallest by area), plus the 50
states' nicknames and statehood order from a table. Swipe (pointer drag past a third of the card, or a quick flick),
the arrow buttons, or ← → and F on a keyboard; ♥ or a double tap for Favorites (newest first, with a list); Copy.
Kept as `cc.funfacts` (synced with your layout).

## Video Shorts

`web/apps/shorts/`: a 10-second MP4 or GIF from photos. `shorts-anim.js` draws any moment (`drawFrame`) for the eight
presets (Ken Burns, Slide, Beat Zoom, Flash Cuts, Spin In, Polaroids, Carousel, Dreamy; each photo an equal share of
the time, beat-driven ones from the music's beat times) with an optional caption; the same drawing makes the preview,
the MP4 and the GIF. Shapes 9:16 (720×1280), 1:1 (1080²), 16:9 (1280×720). `shorts-audio.js`: seven original tracks
synthesised on the phone with an OfflineAudioContext (drums from swept sines and noise, detuned-oscillator chords,
plucks, bass; their own chord progressions and tempos), so nothing is licensed or downloaded and every one is free to
use; or your own audio, trimmed to the 10 seconds you pick, faded out. `shorts-make.js`: the MP4 frame by frame through
Mediabunny's CanvasSource and AudioBufferSource (H.264 + AAC, the same set-up as Video Editor; faster than real time),
or the GIF with gifenc (400 px wide, 12 fps, a palette a frame). Photos stay in memory; settings in `cc.shorts`.

## Sell

**Sell** (Productivity, 🏷️; `web/apps/sell/`) writes a listing for **eBay**, **Amazon**, **Facebook Marketplace** or
**Etsy**, all on the phone: a built-in catalog and sentence patterns, no account, no API key, no AI service.
1. **Item**: type what it is ("Airpods", "ps5 slim", "jordan 1", "iphne 13 mini" works too). The catalog (about 530
   products and versions: iPhone, iPad, Mac, Apple Watch, AirPods, Galaxy, Pixel, Kindle, Sony, Bose, Beats, Sonos, JBL,
   cameras, drones, PlayStation, Xbox, Switch, Steam Deck, Quest, controllers, KitchenAid, Vitamix, Instant Pot, Dyson,
   robot vacuums, office chairs, IKEA, Peloton, DeWalt, Milwaukee, strollers, car seats, Jordan, Nike, adidas, New
   Balance, lululemon, Patagonia, The North Face, Levi's, Louis Vuitton, luxury and everyday watches, Pokémon and sports
   cards, LEGO, guitars and more) narrows it: **Which AirPods?** Pro 3, Pro 2 (USB-C), Pro 2 (Lightning), Pro 1, 4 ANC,
   4…, with how to tell them apart; what you typed that already says which goes straight to it. Not in the catalog:
   pick what kind of thing it is (31 kinds, from phones to handmade).
2. **Details**: what the catalog knows is filled in for you (model, connector, chip, release year); you're asked the
   rest, with the choices that version comes in (an iPhone 15 Pro's storage and its four titanium colours): condition,
   carrier, battery health, signed out and reset, what's included, flaws. Required ones are marked.
3. **Site**: the four, each in its own colour, the best fit for that kind marked. Etsy is only for handmade, vintage
   (20+ years) and craft supplies, and Amazon takes nothing for parts: each says so.
4. **Listing**: the **title** within the site's limit (eBay 80, Etsy 140…: name first, then what buyers search:
   storage, carrier, size, colourway, style code, grade), the site's **condition** word, the **description** in
   **Professional**, **Friendly** or **Brief** (✨ Rewrite for other wording; Amazon gets a short condition note,
   Facebook a casual one with pickup, Etsy a story first), **item specifics** / attributes, Etsy **tags** (13 at most,
   20 characters each), and the **disclosures** a buyer should see (signed out and Activation Lock off, IMEI clean,
   battery health, earbuds cleaned, lithium battery shipping, for parts as is, authenticity, measurements, car seat
   expiry and recalls, graded or raw…). Each has **Copy**; everything stays editable. **Check sold prices** opens the
   site's own search. Then that site's **step by step** guide, each step ticked off as you go, with its tips.
Drafts are kept (**Drafts**), on this phone and your other devices with your layout (`cc.sell`); **Guides** has each
site's steps on their own. `sell-core.js`: search, fields, writing; `markets.js`: the sites; `data/`: the kinds
(`categories.js`, with their fields and disclosures) and the catalog.

## Flash Cards

`web/apps/flashcards/`: decks of cards (front, back, an optional picture on either side kept in IndexedDB).
`flashcards-core.js` reads study material: tab-separated (Quizlet and Anki exports), CSV (quotes handled, a
front/back or term/definition header skipped), lines split at " - ", ": " or "=", or alternating term and definition
lines (for text read off a photo of notes with the on-phone reader); a deck file (JSON) or CSV goes back out. Study:
due cards first, then new ones; tap to flip; Got it moves a card up a box (back in 1, 2, 4, 8, 16, 32 days), Again
sends it back to the first and to the end of this session. Quiz: four choices from the deck's other answers. Either side
first. Records `flashcards:review` for Game of Life. Kept as `cc.flashcards` (synced with your layout).

## Each app's look

Every app has its own icon and colour (`web/lib/app-look.js`), the same everywhere: its tile on Home, the Dock, the
desk's monitors, Settings and the Vault. The icons are clean line icons (Lucide, ISC License; only
the ones used are bundled, in `web/lib/icons.js`, made by `npm run ui-icons` from `lucide-static`), drawn in white on
the app's colour (`lib/icon.js`: `icon(name)`, `appIcon(app)`; colours via a CSS custom property, so the strict CSP
holds). One palette: deep, even-toned colours that white reads clearly on (at least 3:1, checked by a test), kept
apart within each category. The top bar's buttons and the Updates card use the same icons. (The emojis inside the
apps are next.)

Inside an app, the top bar is all there is above it (`web/lib/app-bar.js`), so the app has the screen: **‹ Home** (or
‹ Files, ‹ Vault… for an app inside another) always at the left, so leaving is never hard to find; the app's name with the section you're in under it; the assistant; and **☰**, its menu. An app's sections (its
main tab row, marked `data-sections`: Notes/Grocery, Law School's Tracker/1L Study/Settings, Clock, Units, Workouts,
Meal Planner, Garage, Language, Rap, Events, Fun Facts, Fortnite, Updates, Downloads, Private Socials) are in ☰ instead of
across the top (☰ is outlined when it has them), with Back to Home, Settings, and What's new with the version. The
tab row stays in the app, out of sight, and the menu clicks it, so nothing about the app changes.

Every app also has its own look (`web/lib/scenes.js`, `scenes.css`; since 4.42): a **palette of its own**, two
coordinated colours (`--ac`, its accent, and `--ac2`, the colour it pairs with) plus a lighter shade for text on a dark
page (`--ac-hi`): Workouts crimson and orange, Budget emerald and teal, Notes amber, Sell teal and sapphire, Calendar red,
Clock indigo, Law School burgundy, Plants green, Focus violet, Garage burnt orange, Settings slate, and so on for all 53.
- **The app's bar** is a deep gradient of its two colours, with white text and frosted-white buttons (‹ Home, the Saved
  pill, the assistant, ☰).
- **The page** is a soft wash of the same colours fading down behind the cards (stronger in dark mode), with the
  app's **art** over it (`lib/scene-art.js`, since 4.43): a sparse pattern of a few line icons that say what the app is
  about (Workouts dumbbells, timers, flames and heartbeats; Sell tags, boxes and price badges; Plants sprouts, leaves,
  drops and suns…), each a little turned, and a large watermark of the app's own icon tilted in the bottom corner, all
  in the app's colours and faint enough to read over. Drawn as SVG on the phone; none over a background photo of your own.
- **Its accent is the app's primary colour**: primary buttons (a gradient of the two, with a soft glow), links, the
  focus ring on fields, the chosen chip, checkboxes and sliders, progress.
- Readable everywhere: white text on every accent and every light shade on a dark card are 4.5:1 or better (a test checks
  all 53).
On a computer the same shows inside the monitors. Home has Command Center's own blue and indigo.

**The design** (the end of `styles.css`, for every app): frosted cards with a hairline edge and soft layered shadows and
larger, rounder corners; buttons with fine edges that lift a little on hover and press in when tapped; quiet fields that
take a soft ring in the app's colour when used; segmented switches with the chosen one raised; a glass top bar, menu and
Dock; the system font (SF Pro on iPhone) tightened for headings.

Socials keeps its own look. The **Vault** is a steel safe: its round door shut over the password while it's locked,
swung open once it's unlocked, and its apps (Downloads, Links, the Editor (Faces, Fashion, Reverse Fill, Blemish, Text Removal), Saved Files, Private Socials, Reader: Magic is
gone, and its links open the Vault) as cases on lit steel shelves, with recent edits under them.

**Inside the apps** (`lib/emoji-icons.js`, map in `lib/emoji-map.js`): a button, tab, heading, menu item, badge or
message whose text starts with a mapped emoji (about 200: ✓ ＋ 📅 🔒 💾 ✂️ 📍 …), or a decorative emoji on its own
(an `aria-hidden` span), shows the Lucide icon for it in the text's colour. The emoji stays in the text, in a zero-size
span, so the element's words (screen readers, searches, tests) don't change; a MutationObserver swaps new ones in
before they paint, and again when a button's text is set anew. Left alone: fields, Socials (`.so`), anything inside
`[data-keep-emoji]`, unmapped emojis (flags, faces). Settings → Edit Home Screen → *Line icons instead of emojis*
(`cc.ui.emoji`, synced) switches it off. `npm run ui-icons` bundles every icon the map names.

## Email and Mail

Off until you set it up; only what you choose leaves the phone, and only to your own address. Both go through your
Saved Files script (`apps-script/saved-files.gs`, version 6), so there's no other server and no other sign-in.

- **Email reminders.** Each Calendar event has *Email me a reminder* (when it starts, 15 minutes, 1 hour, 1 day or 1
  week before; all-day events at 8 am). Settings → **Email** also emails the kinds of app reminders you tick (Bills,
  warranties, Garage, Law School, Plants, Parking, the Clock timer). The phone sends the next 30 days' reminders (a
  title, when and where; an event's notes stay on the phone) to the script when they change (and once a day), and
  the script emails each to the address of the Google account it runs as, at its time, from a 5-minute timer it sets
  up itself, so they arrive with the phone off. It never takes an address from the phone. They're listed in the
  spreadsheet's "Email reminders" sheet. *Send a test email* checks it all (`lib/mail-core.js`, `lib/mail.js`).
- **Mail** (Productivity; `web/apps/mail/`): your Gmail, read-only: Inbox, Unread, Starred, Sent and All mail,
  Gmail's own search (from:, subject:, has:attachment…), and each conversation as plain text (links open in a new
  tab; quoted replies folded; pictures and trackers never loaded; attachments named, opened in Gmail). Nothing is
  sent, changed, marked read or deleted. Other inboxes show if Gmail collects them (Gmail → Settings → Accounts →
  Check mail from other accounts). The last inbox loaded is kept on the phone to look at offline.
- **Setting up the script (once):** paste the new `saved-files.gs` over the old; in Project Settings tick "Show
  appsscript.json manifest file in editor" and replace `appsscript.json` with `apps-script/appsscript.json` (keep your
  own `timeZone` line), which turns on Gmail with read-only access and lists exactly what the script may do (your
  Drive folder, its spreadsheet, send email as you, run on a timer, read Gmail, know your address); run `setup` once
  and allow it; then Deploy → Manage deployments → ✎ → New version. The URL and access key stay the same.

## Reminders

**Reminders** (Settings → 🔔 Reminders; `web/lib/reminders.js`), from the apps themselves, nothing sent anywhere:
Garage maintenance coming due or overdue (one per vehicle), deadlines you add to a school in Law School (a set number
of days ahead, and on the day), and the Clock timer when it's done. Shown as notifications when allowed (else listed
on the home screen, ✓ to dismiss): checked when the app opens or comes back, right on time while it's open, and on
Android with the app installed now and then in the background (Periodic Background Sync: `sw.js` reads the list the
app leaves in IndexedDB). A tap opens the app it's from.

## Styles and loading

`web/styles.css` holds what's shared; each app's own styles are in a file beside it (`apps/socials/socials.css`…),
added the first time it opens (`css()` in `lib/dom.js`; `app.js` waits for them, so nothing shows unstyled). New
app-only styles go in the app's file. The home screen loads only `version-now.js` (written by `npm run precache`); the
version history and the Jobs page load when opened.

On a phone the desk (`lib/desk.js`, `desk-sky.js`, `desk.css`) is never loaded, and layout sync (with Saved Files and
its encryption) loads only when it runs, a moment after start: the home screen is about 245 KB on a phone, down from
about 290 KB. Notes and Updates (Calendar, Weather, Sports) bring their own styles (`notes.css`,
`updates.css`); the home card's game lines stay shared. When two page changes come close together, only the last one
mounts its app. While the phone is offline a small note under the top bar says so (everything kept on the phone still
works); Weather says plainly when it can't reach the forecast, with ⟳ Try again.

## Calculator

**Calculator** (Productivity, 🧮; `web/apps/calculator/`): a standard calculator laid out as a phone's: C /
AC, ±, %, ÷ × − +, =, with the sum so far shown small above the number and ⌫ to take back a digit. × and ÷
before + and − (2 + 3 × 4 = 14); % of the number before it when adding or taking away (50 + 10% = 55); = again
repeats the last step; results rounded to 12 significant digits (0.1 + 0.2 = 0.3); ÷ 0 shows Error. The
keyboard works too (digits, + - * /, Enter, Backspace, Esc).

## Suggest Improvements

Settings → **Suggest Improvements** keeps ideas for future updates: written any time (offline too), kept on
the phone, and copied to your Google Drive when Saved Files is connected, as one plain file,
`Command Center/Suggested improvements.md` (not encrypted, so it can be read when the app is next worked
on; `CLAUDE.md` says to read it at the start of each session and to ask before acting on it).

## Parking

**Parking** (Productivity, 🅿️; `web/apps/parking/`; on the desk, from the car keys): type a place or a business (a
restaurant, a stadium, a theatre, an address), pick the right match, or tap **📍 Near me**.
- **🚗 Where I parked** (`parking-spot.js`), at the top: **📍 I parked here** keeps the car's spot (from the phone's
  location, with how close it is), a note (level, row, space) and a photo of the spot. **⏱ Meter**: 30 min, 1 h, 2 h,
  3 h or any minutes; it counts down (amber in the last 10 minutes, red once out), and with reminders on (Settings →
  🔔, 🅿️ Parking meter) you're told 10 minutes before it runs out and when it does. **🧭 Walk back** gives walking
  directions to the car. **I've left** forgets it. All on the phone, offline too.
- **The five nearest** parking places open to the public (private lots left out), nearest first: a garage, lot or
  street parking, the walk to the place, who may park (customers only, permit holders), the hours and spaces when
  known, and **the advertised rate** when it's posted on the map ("$4/hour", Free, or "Paid (rate not listed)").
  Each has Directions (Google Maps, Apple Maps). Within about half a mile, widened to a mile if fewer than five.
- **Live rates and booking:** SpotHero, ParkWhiz and a Google Maps parking search for the place.
- **Finding the place:** business names as people type them. "Hapa Sushi Grill & Sake Bar - Pearl St" is tried as
  typed, then without words like Grill and Bar ("Hapa Pearl St"), then by its first word. The street or area after a
  dash, comma, "on" or "near" picks the branch, and "Street" alone doesn't count. A business named next to a
  landmark ("Snooze Union Station") ranks the one within a few hundred metres of it first. Matches are ranked by name,
  then the street or area, then nearness to your Weather place, and a place listed twice shows once.
- Where it looks: OpenStreetMap's free place searches (Photon first, which forgives names; Nominatim if Photon can't be
  reached) and its map data (Overpass), with no account or key.
  Rates are what people have added to the map, so many lots show none; the rate sites have today's prices.
  `parking-core.js` reads the map's tags (tested in `test/parking.test.js`).
- Recent places, and the last results (there offline too), stay on this device.

## Recipes

**Recipes** (Productivity, 🍲; `web/apps/recipes/`): your recipes, each with its servings, ingredients, steps, notes
and tags. **− +** beside the servings scales every quantity ("1 1/2 cups" for 2 → "3 cups" for 4; ranges and
fractions like ½ too, said as a cook would). Tick ingredients off as you go. **👩‍🍳 Cook** shows one step at a time in
big type, with the screen kept on, and the scaled ingredients a tap away. **📋 Paste a recipe** reads one from text
(its title, "Serves 4", the Ingredients and Method headings) for you to check. **🛒 Where to buy** opens Shopping
with the ingredients' plain names filled in ("2 cloves garlic, minced" → garlic). Search by name, ingredient or tag.
`recipes-core.js` has the rules (tested in `test/new-apps.test.js`).

## Budget

**Budget** (Productivity, 💰; `web/apps/budget/`): what you spend each month by category (Groceries, Eating out,
Transport, Bills, Fun, Shopping, Health, Other), against a monthly limit for each (**Limits** to change them). Add a
spend: the amount, a category chip, what for, and the day. The month's total against all the limits; each
category's bar, red when it's over; the spends by day (✕ removes one); the last six months as a chart; ‹ › for the
months before. **Garage's fill-ups and expenses** count under Transport (marked Garage; off in Limits).

## Workouts

**Workouts** (Productivity, 🏋️; `web/apps/workouts/`): **💪 Today**: pick an exercise (or ＋ a new one), reps and a
weight, **Add set**; **🏆** when one beats your best (heaviest, or the best estimated one-rep max, weight × (1 +
reps/30); for sets without weight, the most reps). Today's sets by exercise with the weight lifted. **⏱ Rest**:
1:00, 1:30, 2:00 or 3:00, with a buzz and a beep when it's up. **📈 Progress**: each exercise's best estimate
workout by workout as a chart, and your bests. **🗓 History**: past workouts; weights in lb or kg.

## Plants

**Plants** (Productivity, 🪴; `web/apps/plants/`): each plant with how often it needs water (every N days), where it
is, notes, a photo (kept on this phone) and its care log (💧 watered, 🧪 fed, 🪴 repotted, ✂️ pruned, 🌫 misted). The
list shows the ones that need water first ("2 days overdue", "Water today", "In 3 days"), with 💧 to water in a tap.
With reminders on (Settings → 🔔, 🪴 Plants to water), you're told the morning one's due.

## Checklists

**Checklists** (Productivity, ✅; `web/apps/checklists/`): lists you use again and again. Tick things off (a bar
fills; ✓ All done), then **↺ Start over** unticks them all. Start one of your own, or a ready-made one (🏋️ Gym bag,
🚪 Leaving the house, ✈️ Travel day, 🌙 Before bed). **Edit**: rename it, change its icon, move items ↑ ↓, remove
them, or delete the list.

**🧳 Packing** lists are for trips: ✈️ Flight trip, 🧳 Weekend away, 🏖️ Beach, ⛷️ Ski trip, 💼 Work trip and 🏕️ Camping.
- **Dates and numbers:** give the trip's dates and how many of each to pack follows its length (Socks ×6 for 5 days:
  one a day and a spare; pants one every three days; a swimsuit 2).
- **Countdown:** the list says how long the trip is and how soon ("5 days · in 3 days", "day 2 of 5").
- **Editing:** − and + set a number by hand, and an item of your own can carry its rule (`Contact lenses | 1/day`).
  Any list can have numbers.
- **📅 Add to Calendar** opens a new all-day event, filled in: the trip's name, its first day, repeating daily until
  its last. Calendar now takes a pre-filled event from another app.

Recipes, Budget, Workouts, Plants and Checklists are part of your layout, so they're on your other devices too
(through Saved Files, when it's set up).

## Game of Life

**Game of Life** (Productivity, 🌱; `web/apps/gameoflife/`) is **Habit Ledger**: habits with streaks and points,
today's entries, a calendar, and its settings. It was copied into Command Center from its own repository
(`gameoflife`) on 2026-12-07, its page unchanged but for a **‹ Home** link (`cc-frame.css`). **From then on it's kept
and changed only here.** Its habits stay under its own key (`habitLedger`). That key is in the same place as on
its old site (both are served from popfox00-bot.github.io), so habits kept there show here.

**🔗 Goals from other apps**: under Add a habit, *Add a goal from another app* picks an app, a goal and how many each
day ("Earn 50 XP in Language", "Log 10 workout sets", "Water 1 plant", "Spend 20 minutes in Socials"), with its points.
The habit fills in by itself from what you do in that app: a progress bar, points for the part done, ✓ and a streak day
once the target is reached (Admin's Edit History can still tick a day by hand), and *Open <app> ›*. ✎ changes the
target. Goals of their own: Language (XP, daily goal, practices, translations), Workouts (sets, new bests), Recipes
(cook), Budget (spending), Plants (water, other care), Checklists (items, a whole list), Notes (grocery list),
Calendar (events), Daily Grid and Word Ladder (today's puzzle), Quick Tap (games), Garage (fill-ups and expenses) and
Travel (places). Every app also has *Open it* and *Spend time in it* (from the home screen's use counting, so only
real use). What's counted is `web/lib/activity.js` (`cc.activity`: day → kind → amount, 400 days, this phone only); apps
call `record(kind)` from `lib/activity-mod.js`.

**Admin** (Settings → Admin Login) opens Edit History, to correct past days by hand. Its password isn't in the app:
the first Admin Login asks you to set one, on this phone, and only a salted hash of it is kept (`cc.gol.admin`,
`web/lib/hidden-lock.js`, as the Vault's). Then it's asked for at each Admin Login (five wrong tries in a row: a
30-second wait). **Face ID** (a passkey: `web/lib/passkey.js`): offered after the password is set, and again after
each sign-in with the password until it's on or you tap Not now (`cc.gol.faceid.later`); Admin Controls turn it on or
off any time. With it on, tapping **Admin Login** asks for Face ID straight away and signs in; if it fails or is
cancelled, the password is there, with **🔓 Use Face ID** to try again.

## Bills

**Bills** (Productivity, 🧾; `web/apps/bills/`): your bills and subscriptions. Each has an amount, how often it repeats
(weekly, every 2 weeks, monthly, every 3 or 6 months, yearly, or once), its next due date (months keep their day: the
31st falls on the 30th or 28th in shorter months, then goes back), a kind (bill or subscription), a Budget category,
🔄 autopay, a reminder (1, 3 or 7 days ahead), an optional free-trial end date and a note. Start from your own or from
a list (Rent, Electric, Internet, Phone, Car insurance, Netflix, Spotify, iCloud, Prime, Gym…; amounts are yours).

- The top: what they come to a month and a year, the next 30 days, and bills vs subscriptions (a month and a year).
- **Coming up**: the next 30 days, repeats included, late ones first, with ✓ Paid (the amount can differ: change it on
  the bill's page) or 🔄 Auto. Autopay ones are marked paid by themselves on their due dates, even while the app was
  closed. Free trials ending are listed.
- **All**, by Bills, Subscriptions or Stopped; a month by category. A bill's page: a month, a year and what was paid in
  the last 12 months; its payments; ✎ Edit, Skip this one, ⏹ Stop (or Cancelled it) and ▶ Start again, Delete.
- **Budget** counts each payment under the bill's category (Budget's *Count Bills' payments* switch, on by default;
  read-only there: `budget-core.js`'s `billsEntries`). **Reminders** (Settings → 🔔 → Bills): ahead and on the day (not
  for autopay), and 2 days before a free trial ends. Game of Life goal: *Pay N bills*. Stored as `cc.bills`, synced with
  your layout.

## Inventory

**Inventory** (Productivity, 📦; `web/apps/inventory/`): what you own, room by room. Each thing has a room (your own or
a list), a kind (electronics, appliances, furniture, jewelry…), a value and how many, brand, model, serial number, when
and where it was bought, warranty end (or 1, 2 or 3 years from purchase), a note, a photo and the receipt's photo. 🧾
Scan receipt reads its price, date and store on this phone (as Garage does) to fill those in.

- The top: what it's all worth, how many things, how many under warranty; warranties ending within 30 days.
- Find anything by any word (name, brand, model, serial, room, kind, store, note), or by room; grouped by room with
  each room's worth; worth by kind.
- A thing's page: its photo, the warranty, its details, 🧾 Receipt, ✎ Edit, Remove.
- 📄 Report: a list by room with totals to print or save as PDF; ⬇ CSV for a spreadsheet or an insurer.
- **Reminders** (Settings → 🔔 → Warranties): a month and a week before a warranty ends. Game of Life goal: *Add N
  things*. The list is `cc.inventory`, synced with your layout; photos stay on this phone (IndexedDB).

## Language

**Language** (Productivity, 🗣️; `web/apps/language/`): English, Spanish and Romanian, on the phone. Two tabs:

- **🔁 Translate**: pick From and To (⇅ swaps). Each direction uses an Opus-MT model (Helsinki-NLP), run in the
  browser by Transformers.js (`vendor/transformers`) in `translate-worker.js`. A model is about 113 MB, downloaded once
  from Hugging Face only after you tap ⬇ Download, then kept in the browser's cache: from then on that direction
  works offline and nothing you type leaves the phone. Romanian → English uses the Romance-languages model; Spanish ↔
  Romanian goes through English (both its models needed). The worker's network is fenced like Socials' AI
  (`socials-ai-guard.js`): only the model's own files, and only while it downloads. Text is split into sentences
  (each model translates one at a time). 🔊 Hear it (when the phone has a voice for the language), 📋 Copy, ⭐ Save to
  learn (short phrases), the last 20 translations under Recent (this phone only, `cc.language.history`), and ⬇ Offline
  languages to download or remove each model.
- **📚 Learn**: choose I speak and I'm learning (any of the three either way). Eleven topics (greetings, getting by,
  numbers, days and time, food, travel, family, shopping and colours, verbs, questions, feelings; 182 words and
  phrases, `language-course.js`). ▶ Practise asks ten at a time: what a word means, how to say it (choices from the
  same topic), type it (with buttons for á ñ ¿ or ă ș ț; case, punctuation, a leading article and the alternatives
  are forgiven, and a missing accent counts as right with a note), and, when the phone has a voice, hear it. Spaced
  review (Leitner boxes: right moves a word up a box, due after 1, 2, 4, 8 then 16 days; wrong sends it back): 🔁 Review
  shows what's due. A word is learned at box 3. Also the day streak, ⭐ My words (saved from the translator, tap to
  flip), and 📖 notes on each language's basics. Progress is `cc.language`, synced with your layout. All of it works
  offline.
- **Points and the daily tracker**: XP for each right answer (choosing 10, listening 12, typing 15, 12 with a missing
  accent), +2 for each answer in a row right (up to +10), multiplied on a day streak (3+ days ×1.1, 7+ ×1.25, 30+ ×1.5);
  a flawless practice +20, nine in ten +10, a review +5. Levels (each takes 50 XP more than the last). A daily goal
  (Casual 20, Regular 50, Serious 100, Intense 200) with a ring on Learn, and a goal streak; each 7 days in a row of it
  earns a 🧊 streak freeze (up to 2) that covers missed days. 📅 Daily tracker: six weeks of days shaded by XP (tap one
  for its XP, practices and answers right), the last 7 days as a chart, totals (XP, best day, goals met, % right), the
  goal choice and 12 🏅 badges. XP, practices, the goal and translations are recorded for Game of Life's linked goals.

## Daily Grid, Word Ladder and Quick Tap

Three original games in Games:
- **Daily Grid** (🧩; `web/apps/dailygrid/`): a picture puzzle, a new one each day in 5×5, 8×8 and 10×10, the same for
  everyone (seeded by the date). The numbers beside each row and above each column are its runs of filled
  squares, in order. Tap to fill; with ✕ picked, tap to cross out. A line glows when it matches; solved when they
  all do (any picture that does counts). The time, your streak and best; it remembers a puzzle half done. 🎲 Practice
  gives a random one.
- **Word Ladder** (🪜; `web/apps/wordladder/`): from one four-letter word to another, a letter at a time, each step a
  real word. A new ladder each day (two common words 4 or 5 steps apart), with the fewest steps it takes. 💡 Hint
  gives the next word on a shortest way from where you are; ↩ takes back a step; Give up shows a way. The words
  (`words4.txt`) come from the Rap app's list (SCOWL, CMU; profanity left out).
- **Quick Tap** (⚡; `web/apps/quicktap/`): your reaction time. Tap to start; tap the moment it turns green (1.2–3.6
  seconds); too soon and that round starts again. Five rounds, then your average, how it rates, your best and your
  last few.

## Shopping

**Shopping** (Creativity, 🛒; `web/apps/shopping/`): type what you're after: things to buy, food or anything else
(eggs, paper towels, superglue, AA batteries…), or a meal (pad thai, tacos).
- **Things to buy:** each one under the part of the store it's usually in (produce, dairy & eggs, paper & cleaning,
  hardware & tools, electronics, health & beauty, pet…; worked out on the phone, offline, `shopping-core.js`), with
  where to buy it nearby: Google Maps or Apple Maps searches for the right kind of store (a grocery store for food, a
  hardware store for tools and glue, any store otherwise) and a web search for who has it in stock. A list gets
  **Stores near me for all of it** too.
- **A meal:** where to eat it nearby (Google Maps, Apple Maps, a web search, Yelp), then where to buy it to cook.
- **Either**, **🛒 Buy** or **🍽️ Eat out** picks which (Either reads a list, or something a store sells, as things to
  buy). "Nearby" is your Weather place, or where you are (📍 Use where I am; kept on this phone).
- Nothing you type is sent anywhere until you tap a search (it opens in a new tab). Recent searches are kept on the
  phone (Clear recent).

## Events

**Events** (Creativity, 🎟️; `web/apps/events/`): tickets for concerts, games, shows and comedy, and the best deal.

- **Search** by artist, team or event, a city, and a kind (Concerts, Sports, Theater, Comedy, Family). Live results
  need your own free keys, kept on the phone (`cc.events.keys`: not in the code, not synced): a **Ticketmaster**
  Discovery API key and a **SeatGeek** client ID (links to get each in the app). Both are searched at once and the
  same event from both is put together (same day, alike name or same venue), each site's lowest listed price shown,
  the cheapest first. Without keys, it links each site's own search for what you typed.
- **An event**: its date, venue and on-sale time; ★ Save; Add to Calendar. **Best deal** compares every site
  (Ticketmaster, SeatGeek, StubHub, Vivid Seats, TickPick, Gametime) all-in for the number of tickets: the sites' own
  "from" prices plus an estimated fee (0–35%, 25% by default) where a site adds fees at checkout (TickPick and
  Gametime show all-in prices), and the prices you check on each site (Open event / Check price) and type in, with
  "incl. fees" when what you saw was all-in. The cheapest is marked, with how much less than the next.
- **Saved** events keep the prices you checked (`cc.events`, synced with your layout). **Your teams' next games**
  (from what Sports last loaded) are a tap away from their tickets.
- The page allows images from `s1.ticketm.net` and `seatgeek.com` (its CSP) for event pictures.

## Laundry Timer and Inkling

**Laundry Timer** (washer and dryer timers with an alarm) and **Inkling** (sketch and describe what you're
looking for, and it searches the web; the browser version, with your own Anthropic API key in its ⚙
settings) open as their own pages with a **‹ Home** link. `web/apps/laundrytimer/` and `web/apps/inkling/` are
copies of the `laundrytimer` and `inkling` repositories' pages, with the Home link (`cc-frame.css`) added and
their own manifests and service workers left out (Command Center's keeps them offline). Inkling's folder also
has `api/status` answering `{"configured":false}`: there's no Inkling server here, so it goes straight to its
browser mode. To bring in newer versions, copy their pages again and make the same changes. Games played
in the app go into Fox Games; Minecraft is its own app.

## Minecraft

**Minecraft** (⛏️ on Home, under Games) holds six apps, each with a **‹ Minecraft** link back:
**WorldAtlas** (the map), **Farms** (farm designs with 3D views), **Design** (a photo made into block art),
**Resource Packs**, **Behavior Packs** (requests for a behavior pack) and **Map Art Builder** (block art made into a
Bedrock add-on that builds it in your world).

### Resource Packs

**Resource Packs** (`web/apps/minecraft/packs.js`, rules in `packs-core.js`), for **Java** or **Bedrock**:

- **Build a pack**, on the phone, from Mojang's own vanilla textures (their public `bedrock-samples`, fetched the first
  time and kept in Cache Storage for building offline; nothing of Mojang's or anyone else's is stored in the app):
  **Coloured netherite** (block, ingot, scrap, tools, armour (worn too) and ancient debris, its outline in the same colour: blue, purple, red, green, gold, pink or teal,
  its shades kept), **Vivid ores** (every ore's specks brighter and more saturated, deepslate and Nether ores too),
  **Ore outlines** (a border in each ore's colour), **Lush nature colours** (richer grass and foliage colour maps),
  **Clear glass** (frame kept, streaks gone; stained glass keeps one even tint), **Clear pumpkin view**, and on
  Bedrock **No Nether fog** (Mojang's own client biomes for the five Nether biomes with only their fog pointed at a fog
  that starts at the edge of the render distance, plus `biomes_client.json` for older versions). ★ **Favourites**
  builds the key ones in one pack. Alone or all in one pack; a Java `.zip` (`pack.mcmeta` declared for 1.21 → 26.3 as
  current Modrinth packs do; armour written to both the old and the 1.21.2+ paths) or a Bedrock `.mcpack` (fresh ids;
  **Open in Minecraft** where the phone can share it).
- **Brightness and Java fog**: a resource pack can only do these by replacing the game's shaders, which change from
  version to version (Java 1.21.5 moved brightness into `lightmap.fsh`), and Bedrock has no lightmap texture at all.
  So on Java they come from their makers on Modrinth for your version (Fullbright UB, No Fog, and Low Fire), offered
  beside a built pack; on Bedrock the app says to use Settings → Video → Brightness, with Vivid ores and outlines.
- **Popular packs** (Java): Faithful, Bare Bones, Fresh Animations, Better Leaves, Default Dark Mode, Visible Ores,
  Clear Glass and more, live from Modrinth's API (downloads, descriptions, icons), each with its download for the
  chosen game version (Modrinth's own release list) straight from Modrinth, "Not for <version>" when there isn't one,
  and any mod it needs; plus Modrinth search. Bedrock: links to Faithful for Bedrock, CurseForge and the Marketplace
  (Modrinth is Java only). The page allows images from `cdn.modrinth.com` (its CSP) for the packs' icons.
- **Make your own** (`maker.js`, rules in `maker-core.js`): your photos as textures. Pick one of 42 blocks, 37 items
  or 26 paintings (Mojang's own picture beside each; paintings cut from Bedrock's atlas), choose a photo, and it opens
  in the photo editor (Socials' `editPhoto`) already in the target's shape (square, or the painting's 1×1 … 4×4) with
  all its tools: drag, pinch, corner resize, turn, filters and adjustments. Then **Pixelize** (Off, Soft or Full; Full
  at first): a little more contrast and colour, then just a handful of colours (k-means: 6 for Full, 12 for Soft,
  `pixelize` in `maker-core.js`, the same result every time) at the game's 16 pixels a block, so a photo looks like it
  belongs in Minecraft; Off keeps it photo-like at 16, 32, 64 or 128 pixels per block. **Mojang's colours** uses only the
  colours of the vanilla texture being replaced (up to 16, `paletteOf`), the photo's lightness stretched onto them and
  each pixel the nearest (`toPalette`), so it blends in with the blocks around it; offline the first time, Full instead. For items, the vanilla item's
  outline as the mask. A preview as an isometric 3D block, the item, or the painting in its frame.
- **Texture packs**, named: what you make goes into the pack chosen at the top (**Texture pack**: pick another, **New
  pack**, **Rename**, **Delete**, asked first), as many as you like, each kept on the phone (IndexedDB
  `cc.mctex.packs`; the single pack from before became "My textures"). Open a pack again to change any texture in it
  (tap it); **Use it in "…"** says which pack it goes into. **Back up to Saved Files** puts the pack in Saved Files'
  "Texture packs" folder as one file (`<name>.ccpack.json`, its textures inside; encrypted there when Saved Files'
  encryption is on); **Restore…** lists those backups on any device and brings one back (a pack of the same name is
  replaced, asked first). Its build is named after it: Java writes each texture
  (`painting/<name>.png` for paintings); Bedrock pastes paintings into Mojang's `painting/kz.png` atlas, scaled up to
  the finest one made.
- **Build from scratch** (`pixel-editor.js`, rules in `pixel-core.js`), the other way to make one (beside **Choose a
  photo**): a grid with a cell for each pixel, the size of the real texture (16 × 16 for a block or item, as the game's
  own, or 32 × 32; a painting 16 a block, so Skeleton is 64 × 48). The photo editor's markup tools made for pixels:
  Pen, **Gradient** (a pen whose colour slowly shades from the one chosen toward a second, a darker shade unless you pick
  one, and back again as you draw, at a Slow, Medium or Fast speed, with a slight speckle (**Texture**) like the game's
  own textures; it carries on from stroke to stroke, `gradientInk` in `pixel-core.js`), Line, Box, Oval (outlined, or
  **Filled shapes**), Fill (a joined area of one colour), Eraser (see-through) and
  Pick colour, Minecraft's sixteen dye colours plus earthy ones, the colours already in the drawing and any colour;
  **Mirror** (left ↔ right), Undo and Redo (Ctrl/⌘ Z too), Clear, and **Start from Mojang's** (the vanilla texture onto
  the grid to change). A block shows tiled 3 × 3 beside the grid. Done gives a PNG kept with the rest (`drawn: true`:
  drawn sharp, its own size, no photo options); **Edit the drawing** opens it again.

### Wiki

**📖 Wiki** (Minecraft → Wiki, `#/mcwiki`) holds the Minecraft Wiki's most useful pages in short. The facts are as
the wiki (minecraft.fandom.com, CC BY-NC-SA) gives them, written for this app (`web/apps/minecraft/wiki-pages.js`).
The game's pictures are Mojang's, so they're drawn here instead: color charts, an ore height chart, the brewing flow
and armor bars. Each page links to its wiki page for the rest, and Java / Bedrock differences are marked.

- **Pages:** Formatting codes, Commands, Game rules, Controls, Enchantments, Status effects, Brewing, Food, Tools &
  armor, Experience, Ores, Dimensions, Day & night, Structures, Mobs, Villagers, Redstone, Farming.
- **Search** across every page by words in any order (one- and two-letter words like "y" as whole words). It lists
  the matching table row and goes to that section.

**Formatting codes first: a name maker.** Choose 🪨 Bedrock or ☕ Java and type a name. Style it whole, word by word
or letter by letter (tap the parts to pick them). Tap a color (Java's 16; Bedrock adds §g and its material colors, and
its gray is lighter) and formatting (bold, italic, obfuscated, plus underline and strikethrough in Java). There are
quick looks too, letter by letter: 🌈 Rainbow, 🔥 Fire, 🌊 Ocean…

The preview shows it as the game does, in a pixel font (Pixelify Sans, OFL, `vendor/pixelify`), with the game's drop
shadow and obfuscated letters scrambling. Then copy (`wiki-format.js`):

- **Bedrock:** the § codes to paste into an anvil, a sign or a book, with a count against the anvil's 30 characters
  (codes count). Also a /tellraw.
- **Java:** its anvil takes no §, so it gives a **/give** command that names the item, italics off. You choose the
  item and the version: 1.21.5+ uses SNBT text components, 1.20.5–1.21.4 a JSON string. Also a /tellraw, the §
  codes and a server MOTD line (\u00A7).
- **& codes**, for server plugins.

The codes are written as short as they can be and right for each edition. A color comes before formatting; in Java,
formatting is given again after a color, since a color ends it there. §r is added where formatting stops, and spaces
carry on the style.

Tests: `test/mc-format.test.js` (the codes, outputs, pages and search) and the Wiki browser test in
`test/browser/mc-packs.e2e.js`.

### Commands

**⌨️ Commands** (Minecraft → Commands, `#/mccommands`) builds commands by tapping, to copy into the chat or a command
block. Choose the version first: **Java 1.21.11 and newer (26.x)**, **Java 1.21.5–1.21.10**, **Java 1.20.5–1.21.4**,
or **Bedrock**. Each writes its own form (SNBT components, JSON strings, or Bedrock's syntax). The rules are in
`commands-core.js`; the screen is `commands.js`.

- **🎁 Give:** any item (quick picks, or search all of them).
  - **Name:** a custom name with one of the 16 colors, bold and italic, previewed.
  - **Lore:** lines under the name.
  - **Enchantments:** only those that fit the item, each with its level. **⬆ All at max** picks the usual best of
    each clashing set (Sharpness over Smite, Protection, Fortune, Mending…). Java can go beyond the normal highest
    levels, up to 255. Enchantments that can't normally go together get a warning.
  - **Unbreakable** (Java).
  - **Bedrock:** `/give`, then one `/enchant` per enchantment (hold the item first). It also offers keep on death
    and locking the item, and says that names come from an anvil.
- **🐾 Summon:** any mob, with a name (colored in Java, always shown), baby (`IsBaby` or `Age:-24000`; Bedrock
  `entity_born`), no AI, invulnerable, never despawns, silent, glowing, a position, and how many. Bedrock's
  limits are explained.
- **🧪 Effect:** any effect, level, seconds or forever, and particles hidden; or clear them all.
- **🧭 Teleport:** to coordinates (`~` for "here"), to a player, or into another dimension (`/execute in … run tp`).
- **⚙️ Game rules:** the rules people change most, each with its switch or number and its command.
  - Java 1.21.11 renamed every rule to snake_case (`keepInventory` became `keep_inventory`, `doDaylightCycle`
    became `advance_time`). The names come from the game's own command tree, and each rule says its other name.
  - Rules a version doesn't have are greyed out.
- **⭐ Saved:** commands kept with a name, to copy again.
- The command shows its length and warns past chat's 256 characters.

### Crafting

**🔨 Crafting** (Minecraft → Crafting, `#/mccraft`) shows what it takes to make things. The rules are in
`crafting-core.js`; the screen is `crafting.js`.

- **🔨 Crafting:** add items and how many (search every craftable item).
  - **⛏️ Gather:** the raw materials, in stacks of 64.
  - **🔥 Smelting:** what to smelt, with the coal it takes (8 items each).
  - **📋 Steps, in order:** parts first. Each step says how many times to craft, what it makes, what's left over
    and what it uses, with its **recipe grid**. Tick steps off as you go.
  - **I have these** stops something being broken down further (planks rather than logs).
  - **Ingots from ore too** smelts ingots from raw ore and ancient debris.
  - Storage blocks aren't taken back apart (iron comes as ingots, not nuggets), and dyes and wool count as gathered.
- **⚗️ Brewing:** pick a potion, normal or ⏱ longer or ⬆ stronger (only where the game allows), to drink, 💥 splash
  or ☁️ linger, and how many bottles.
  - It shows each step at the brewing stand, from water bottles through Awkward Potion (Weakness skips it) to the
    potion, including corrupting with a fermented spider eye.
  - It lists everything it takes, with blaze powder for fuel (20 brews each).

**The game's data:** items, enchantments (levels, what each fits, clashes), effects, mobs and crafting recipes come
from Minecraft Java 26.1. They're generated by `scripts/build-mc-data.mjs` from PrismarineJS minecraft-data (MIT
License) into `mc-game-data.js` and `mc-recipes.js`. Where there's a choice of wood or fuel, the recipe uses oak
and coal.

Tests: `test/mc-commands.test.js` (each command in each version, game rule names, enchantments that fit, the crafting
plan and brewing) and the Commands and Crafting browser test in `test/browser/mc-packs.e2e.js`.

### Behavior Packs

**Behavior Packs** (`web/apps/minecraft/behavior.js`, list in `behavior-core.js`) is a text box for what a behavior
pack should add or change (mobs, items, recipes, commands, game rules). Each request is saved on the phone
(`cc.mcbehavior`, offline too), newest first, deleted with ✕, and copied like Suggest Improvements (the same
`notebook()` in `lib/suggestions.js`) to Drive with Saved Files as one plain file,
**`Command Center/Minecraft behavior pack requests.md`** (`- [ ] date (id): request` a line, the whole file replaced each
time), so they're read and built the next time the app is worked on (CLAUDE.md).


**Ready to download** (`web/apps/minecraft/addons.js`): add-ons built from requests, each zipped in the app into one
`.mcaddon` (a behavior pack and its resource pack: open it and Minecraft imports both).

- **Mining Plus** (2.0.0; was the Ore Finder & Spawner Locator; Bedrock 1.26.50+, world experiment **Beta APIs** on, which
  the Ore Finder's see-through outlines need, and then the whole pack's scripts). Files in
  `web/apps/minecraft/addons/ore-finder/` (the folder keeps its name; every id is `miningplus:`), built from
  `BP/scripts/data.js` and `BP/scripts/metals.js` by `node scripts/build-ore-finder.mjs` (with
  `scripts/mining-plus-metals.mjs` for the metals: blocks, ore features, items, recipes, art, worn armor).
  - **Metals** (`metals.js`; the script is `metals-main.js`): Enderite (moved from Superheroes in Superheroes 4.2.0: the
    End's ore, nuggets; Diamond tier; boots give slow falling when falling fast; the sword blinks its target away 1 in 4;
    an armored elytra; a beacon on an Enderite pyramid doubles its effect), Emerald (Diamond tier from emeralds; tools
    enchant themselves with Fortune III, the sword Looting III; a full suit: Luck and Hero of the Village; emerald ore
    also generates in every overworld biome), Platinum (Sperrylite + Cooperite ingots; Diamond tier, 30% more
    durability, enchantability 22, always glinting; a full suit: Regeneration), Tungsten (2 Wolframite + 2 Scheelite
    ingots; above Netherite; the pickaxe cuts obsidian fast; a full suit: Fire Resistance) and Titanium (2 Rutile + 2
    Ilmenite ingots; the strongest; tools Efficiency V, the sword Sharpness V, armor Protection IV, put on by the script;
    a full suit: Speed; an armored elytra). Wolframite, Scheelite and Sperrylite in overworld stone and deepslate
    (each with a deepslate twin); Rutile and Ilmenite in the Nether as Ancient Debris (as rare, y 8-24 and 8-119,
    netherrack/basalt/blackstone, diamond pickaxe, no Fortune); Cooperite in netherrack. The six make no gear of their
    own; Sperrylite and Cooperite make decorative Tiles. Ores show the game's own stone under a flecks layer and drop by
    script (pickaxe strength, Fortune, Silk Touch); `cc:mined` from Vanilla Plus's vein miner, hammers and charges
    drops them too. Custom armor has no toughness, so each tier's `guard` cuts damage by its share (an armored elytra
    also adds a chestplate's 8 points).
  - **2.1.0:** bows (custom `minecraft:shooter` items; the script adds each tier's arrow damage and speed, `RANGED` in
    `metals.js`) and shields (held in either hand while sneaking, they block blows and arrows from in front, wearing by
    the damage) for copper, iron, gold, diamond, netherite and each metal; Tungsten and Titanium hammers and excavators
    (3 × 3); smithing upgrade templates (`TEMPLATES`; crafting outright still works); raw ore blocks; the Tungsten
    pickaxe smelts its drops (`smeltOf`); Platinum boots (magnet) and helmet (light), the Tungsten pickaxe's smelting
    switched by sneak + use (`SWITCHES`); geode twins of Sperrylite, Cooperite, Rutile and Ilmenite in amethyst geodes;
    the depth chart (`depthTable()`). Tungsten and Titanium ingots from 1 + 1; Platinum's Regeneration at or below half
    health; every Titanium item Unbreaking III (`POWERS.titanium.all`); Tungsten sword Fire Aspect II, bow Flame.
    Guide books past 50 pages come as volumes (`volumes` in the shared guide runtime).
  - **2.2.0:** the Bow Upgrade template (`BOW_TEMPLATE`): smithing recipes from a vanilla bow or any metal's to any
    metal's (bows are tagged `minecraft:transformable_items`); and, since the smithing table may refuse a vanilla bow
    or vanilla materials, an in-hand upgrade: a bow held, 4 of the metal in the off hand, sneak + use (enchantments and
    name carried over by the script). Geode ores are placed by the script (`seedGeodes`): each geode (its budding
    amethyst) within 24 blocks of a player is rolled once (`geodeRoll`: 1 in 2 gets 3-6), recorded in `miningplus:geodes`.
    Fortune works on every Mining Plus ore.
  - **2.3.0:** crafted metal shields become real `minecraft:shield`s (`realShield`), named for the metal, carrying the
    rest of its durability as plating (`miningplus:plating`) that mends the shield as it wears, so they raise and block
    as Minecraft's own (custom items can't). The guide book is its own (`bookPages()`, the card's `book`, used by the
    shared runtime in place of the generated text): one subject a page, a bold title then short lines led by the items'
    pictures from a font page (`RP/font/glyph_E3.png`, `GLYPH_ICONS`: U+E300 on; the Minimap's page is E1).
  - **2.4.0:** hammers and excavators for every metal (`BIG_TIERS`, `bigBlockOf`: Emerald's from emerald blocks, with
    Fortune III). Recipes: Machines, Vanilla Plus, Tycoon and Structures wrote format-1.20.10 crafting recipes without
    `unlock`, which Minecraft drops (every one of Mojang's at that format has one); their builders now add
    `{ context: 'AlwaysUnlocked' }`, and a test checks every pack's recipes.
  - **2.5.0:** crafted bows, like shields, become Minecraft's own (`realRanged`): the real draw animation (a custom
    shooter has none without an attachable copying the game's own, which can't be checked here); the tier in a name
    coloured by `TIER_COLOR` and a lore line, the rest of its durability as plating; arrows keep their tier's damage
    and speed (`miningplus:bow` on the bow).
  - **Tiers compared:** `tierTables()` in `metals.js` (Diamond, Netherite, then each tier: armor, tools, special features) is the card's `tables` (drawn as tables under Tiers and stats), a section of the guide book (`cc-guide.js`: any card's `tables`) and a page in the Machines library.
  - **Ore Finders:** 8 of an ore's drop around a compass (coal, raw iron/copper/gold, gold nuggets, redstone,
    lapis, diamonds, emeralds, quartz, ancient debris). Swinging it (Button 1) or using it outlines each matching
    ore block within a 32-block sphere for 30 seconds, for that player only: a box round it (debug boxes are hidden
    behind blocks) and a marker in the ore's color at its middle drawn without the depth test (`DebugText`,
    `depthTest: false`), which shows through walls. 10 uses as the item's durability (a tool's bar; finders from
    before carry their count over); a search that finds nothing spends none.
  - **Search Beacon:** a nether star, four diamonds beside it and four blaze rods in the corners. With a compass: the
    **Spawner Locator (unassigned)**. Hit or use it on a monster spawner (not a Trial Chamber's) and it becomes
    that mob's locator. The mob is worked out from where the spawner is: a Nether fortress means Blaze, a bastion
    Magma Cube, a mineshaft Cave Spider. At a dungeon, it's what spawns there (zombie, skeleton or spider); if
    nothing has spawned after a minute, it asks.
  - **Zombie, Skeleton, Spider, Cave Spider, Blaze and Magma Cube Spawner Locators** (unlimited, each in its mob's
    colors): held, they point to the nearest known spawner of their kind with a marker on the locator bar, an arrow
    aimed at the block, and the distance and height. Spawners are learned within 48 blocks as you go and kept with
    the world. A dungeon's spawner is known once you've seen what it spawns (a spawner only spawns with a player
    within 16 blocks); a nearer one not yet identified is mentioned.
  - Tested in Node against a stand-in for the script API (`test/helpers/fake-minecraft.js`,
    `test/ore-finder-pack.test.js`); not yet run inside Minecraft.
- **Machines** (pack 1.4.1, no experiments; `web/apps/minecraft/addons/machines/`, `node scripts/build-machines.mjs`): the
  3D Printer takes Raw Material Filament (16 from a coal block in eight string) and an original (one of the item, kept
  whole in a hidden one-slot container high above the printer, so copies are exact), and with a Generator (iron and
  redstone blocks round a nether star, as TNT is laid out) against one of its six faces prints copies for filament by
  rarity (`filamentFor`: 1 for common building blocks to 576 for a netherite block). 1.1.0: a Generator powers the machines against it or
  along Power Cables (`generatorsFor`, up to 128 cables) only while a Battery against it has charge (`draw`; 20,000 at
  most), charged with fuel (`fuelOf`) or by Solar Panels in daylight under open sky; and the Auto-Smelter (`smeltOf`, into
  a hopper or chest under it), Quarry (its chunk from under it down, `nextDig`/`digOf`, into a chest against it) and Mob
  Farm Collector (monsters, optionally farm animals; drops into a chest, experience kept). 1.2.0: Power Cables are thin
  wires (a node and six arms shown by block states the script sets, `cableSides`) and link batteries to generators too
  (`batteriesBy`); a Solar Panel charges only the battery it sits on. 1.3.0, the office: a Desk, a Chair (ridden through an invisible
  `machines:seat` entity) and a Computer (a `minecraft:placement_filter` keeps it on desks; the chair and computer face
  their placer through `minecraft:placement_direction`; the screen face is its own material instance) powered like the
  machines. Its desktop (`computer.js`, the game's own forms with headers, labels and icon buttons; 16 app icons drawn in
  code) holds a Wiki (every add-on's guide taken from these cards and the app's Minecraft Wiki pages, written into
  `library.js` by the builder, with search), a Recipe Book (the game's 887 crafting recipes), eight games (`games.js`:
  2048, Tic-Tac-Toe with a minimax opponent, Minesweeper, Blackjack, Hangman, Trivia, Higher or Lower, Rock Paper
  Scissors; scores kept), Mail between the world's players, Notes, To-Do, a Calculator (its own parser, no eval),
  Waypoints (distance, direction, a sparkle trail, Nether coordinates), a Machine Manager (start or stop quarries),
  Music, Clock & World, a Timer, a Terminal and Settings (name, colour, a PIN lock; the first user owns it). 1.4.0: the
  Phone (an item) opens the same desktop (`openPhone`; the apps are shared, the device's power swapped for the phone's
  own charge, a dynamic property on the item shown in its lore, charged from a Battery) with a Camera (a photo is the
  spot, dimension, biome, facing, block and mobs in view, and the time), Photos shared with the computer (player data;
  sent by Mail and saved by the recipient) and teleporting to waypoints and photos (`teleportCost`: 20 + 1 per 10
  blocks up to 200, 250 to another dimension; a 5-second cooldown). Never printed (`cantPrint`): gear
  (anything with durability, by kind or component), enchanted things, nether stars, enchanted golden apples,
  enchanted books, beacons, the dragon egg, elytra, shulker boxes and bundles. Tested in `test/machines-pack.test.js`.
- **Your own files** (`web/apps/minecraft/uploads.js`, the first card on Behavior Packs): upload a `.mcaddon` (or
  `.mcpack`, `.mcworld`, `.zip`: checked to be a zip, 50 MB at most) and choose what it's for: the mix, one of the packs,
  or on its own. It's kept on the phone (IndexedDB, `mcupload:<target>`), and from then on that card's Download gives
  your file (a line on the card says so, with "Download the built-in one" and "Remove my file"), so an updated pack sent
  as a file needs no update of the app. Tested in `test/browser/addons.e2e.js`.
- **One pack from several** (`web/apps/minecraft/addon-mix.js`, the first card on Behavior Packs): tick any of the
  add-ons and download them as one behavior pack and one resource pack, made in the browser at download time
  (`mixPacks`): each pack's scripts in `scripts/<dir>/` started by a generated `main.js`; other files where they were
  (a clash stops it); `item_texture.json`, `terrain_texture.json`, `blocks.json` and `en_US.lang` merged; new manifests
  whose UUIDs come from the choice (SHA-256), so the same choice updates the same pack, and whose version adds up the
  packs' versions. The choice is remembered (`cc.mcbehavior.mix`). Tested in `test/addons-together.test.js` (its
  scripts started together in a child process) and `addons.e2e.js`.
- **Superheroes 3.0.0, hero lairs** (`scripts/enderite-lairs.mjs`, `BP/scripts/lairs.js`): 13 lairs (`LAIRS`), each a
  13 × 18 × 13 `.mcstructure` written by the builder in one of four shapes (keep, temple, lab, outpost) from four blocks of
  its own (bricks, plating, a lamp, and a core (a plain block: `wakeNear` in `lairs.js` wakes a lair when a player comes within 20 blocks of its core, recorded from `BP/scripts/lair-cores.js`, which the builder writes)),
  placed by a `structure_template_feature` and a `surface_pass` feature rule in its biomes at 1 in 1,100 chunks (about
  a village's rarity). The core wakes the boss (`superhero:hero_boss`, a variant per hero with a boss bar) and goons
  (`superhero:goon`) once a player is within 20 blocks, then turns into a lamp; skins are drawn from each suit's armor art
  (`heroSkin`). Bosses use a power every 2 seconds and drop the whole suit (`suitDrop`). Thanos: the Titan tier, six
  Infinity Stones from his Sanctuary's vault chests, and the Infinity Gauntlet (teleport where you look, 30 s of Creative
  once a Minecraft day via `setGameMode`, rewind 10 s). Lair Maps come from Cartographers (sneak-use; a menu, not a
  replaced trade table) and build a lair at their target once a player is near (`structureManager.place`). Tested in
  `test/superheroes-3.test.js` (the structures read back as NBT).
- **Superheroes 3.1.0**: the lairs rebuilt at three scales (`scripts/enderite-buildings.mjs`: houses, towers, walls,
  plazas, temples, craters and ruins composed per hero, `PLANS` and `VANILLA` palettes), Iron Man's an Avengers Tower;
  each Infinity Stone a power of its own (`STONE_POWERS`), the whole Gauntlet able to use any.
- **Structures 1.2.0**: placements, Litematica's way (`BP/scripts/placements.js`): a design laid out as a ghost (particles: green where blocks go, red where they're wrong; add-ons can't draw see-through blocks), one layer at a time; move, turn (`placedAt`) and mirror it; the material list against your inventory; the verifier (`verify`: right, missing, wrong); build a layer from your inventory.
- **Menus** (every pack): the shared Command Center style (`scripts/cc-form-ui.mjs`, written into each pack's `RP/ui/server_form.json` byte for byte): an ActionForm whose title starts with `UI.tiles` is drawn as tiles four across, with `UI.cards` as cards two across, each with its icon (`iconOf` in the shared `cc-guide.js` maps items to Minecraft's own texture files). It *replaces* the game's `wrapping_panel`, so any number of packs carrying it draw it once; the combiner keeps identical UI once.
- **Superheroes 4.0.0**: every id moved from `superhero:` to `superhero:` (`NS` in `BP/scripts/data.js`: items, blocks, creatures, models, animations, structures, `/superhero:lair`, script events, saved data; the pack folder stays `addons/enderite`). Bedrock can't alias ids, so Superheroes items and blocks from before 4.0.0 are gone from existing worlds.
- **Superheroes 3.8.0**: `/lair [hero]` (`lairCommand` in `lairs.js`, also `/scriptevent superhero:lair <hero>`): known lairs nearest first, or the nearest of one hero, marking a new one (built as you come near) when none is known; vanilla `/locate` can't find add-on structures without the jigsaw experiment.
- **Superheroes 3.7.0**: every armor icon (helmet, chestplate, leggings, boots) drawn from each hero's own suit layers (`heroIcon` in `scripts/enderite-art.mjs`; open-faced helmets over the hero's face), and a face, hair and clothes under every boss's suit (`underSkin`).
- **Superheroes 3.6.1**: lairs found in the world are placed by the script as you explore (`exploreFor` in `lairs.js`, chunk choice from `lairFor` / `biomeTags` in `logic.js`), not by world-generation features, which showed their custom blocks as unknown blocks: a chunk first met 4+ chunks away, on natural ground, 300+ blocks from another lair. **Tycoon 1.4.0**: a pocket world: `/tycoon` (or the Starter) to your own sky plot (`plotOf`, built by `buildPlot`), the Exit block or `/tycoon` back; income and the sidebar only there; rebirths keep the house.
- **Superheroes 3.6.0**: every hero's controls (`BP/scripts/powers.js`): with the full suit and their thing in hand (eight new: `POWER_ITEMS`; the rest their own, `HERO_HAND`; bare hands for the Hulk and Venom), Use, Attack, Sneak + Use (often a menu) and Sneak + Attack each do their own power (`CONTROLS`), stronger and quicker at higher levels. Tested in `test/superheroes-controls.test.js`.
- **Structure files** (`writeStructure` in `scripts/enderite-lairs.mjs`, used by Superheroes and Tycoon): every vanilla block in a palette carries all its states (defaults from `scripts/vanilla-block-states.json`, made from Mojang's block metadata), or Bedrock shows an unknown block; empty cells are index -1 (left alone), never structure-void blocks. **The pack combiner** moves a file two packs both have (differently) into the later pack's own folder and rewrites that pack's mentions of it (`clashMoves`), so every pack can be combined at once.
- **Superheroes 3.5.0**: the Bifrost and Asgard (`BP/scripts/asgard.js`): a level-5 Mjölnir's menu of places (lairs, marks, other packs' `cc:place`s, spawn), a basic map and coordinates; Asgard, a floating island at x 100000, z 100000 in the overworld sky (add-ons can't add dimensions), its shape from `asgardColumn` / `asgardRock` in `logic.js`, built a chunk at a time round players there with Odin's hall, traders' houses and the rainbow bridge; Odin's and the Asgardians' trades; a fall sends you home. Loki's level-5 Scepter steps to any block in sight. Tested in `test/superheroes-asgard.test.js`.
- **Superheroes 3.4.0**: vehicles (`BP/scripts/vehicles.js`): the Hellcycle and the Quinjet, rideable entities with no AI of their own, moved each tick by the script from the rider's input and view (`rideStep` / `easeSpeed` in `logic.js`), set down from and picked up into their items (level kept). Tested in `test/superheroes-vehicles.test.js`.
- **Superheroes 3.3.0**: the villains Loki, Red Skull, Ultron and Venom (armor tiers `loki`, `hydra`, `ultron`, `symbiote`; lairs, bosses with powers `illusion`, `tesseract`, `drones`, `tendrils`; skins and suits drawn in `enderite-art.mjs`, lairs in `enderite-buildings.mjs`), Loki's Scepter, the Tesseract and Ultron's Core. Tested in `test/superheroes-villains.test.js`.
- **Superheroes 3.2.0**: hero levels (an item dynamic property `superhero:level` and a ★ lore line; 1 to 5) forged two-into-one at the Hero Forge (`forgeMenu` / `forge`); a suit's level is its lowest piece's (`suitLevel`), its powers from `levelPowers`, strikes scaled by `levelScale`. Tested in `test/superheroes-levels.test.js`.
- **Tycoon 1.3.0**: elevators (`tycoon:elevator`): stand on one and jump to reach the next straight above (within 40, with room to stand), sneak to go down (`rideElevators` / `nextElevator`); each floor puts one in its corner in place of the ladder.
- **Tycoon 1.2.0**: floors on the house (`tycoon:floor`, a 15 × 9 × 15 structure set seven blocks up per floor, with an
  elevator in the floor below and a ready Iron Dropper line; each +25% to all income, kept in the perks so they
  outlast rebirths), Droppers (iron, gold, diamond) that drop ore items in front of them every 2 s, Conveyors (a quarter
  block high, turned as placed) that carry them, Ore Upgraders that raise each ore one tier once, and the Cash Collector
  that sells them for its owner (`dropAll` / `moveOres` in `main.js`, the worths in `logic.js`).
- **Machines 1.5.0**: item pipes (`machines:item_pipe`, a node with arms by block state, facing set on placing;
  `pipeChain` in `logic.js` follows each pipe's facing, up too, to the container at the end, carrying only within 16
  pipes of one touching a Generator with a charged battery), IT Chests (a block plus a hidden 27-slot container
  entity, merged into a 54-slot one beside another IT Chest only; a serial number by sneaking on it; registered in the
  world property `machines:it_chests`), the computer's and phone's Network Storage app (IT Chests by serial, their
  contents, search), the Modem (WiFi within 100 blocks while it's powered; Mail, Network Storage and the Machine Manager
  need it), and the Windmill (charges the battery under it, 1–8 by height).
- **Minimap** (pack 1.0.0, no experiments; `web/apps/minecraft/addons/minimap/`, `node scripts/build-minimap.mjs`): a
  17 × 17 map in the upper left drawn with the pack's font page of glyphs (`font/glyph_E1.png`: a square tinted by
  colour codes, eight arrows, place icons), sent each second through the HUD's subtitle line, which the pack's
  `ui/hud_screen.json` shows as the map when it starts with the marker (and hides as a subtitle); the title line is left
  to other packs. Explored chunks kept one character each (regions of 32 × 32 chunks in world properties) for the full
  map; places of your own (an atlas with Nether coordinates and measuring), deaths, and the other packs' places
  (`cc:place` / `cc:place_remove` script events; it asks with `cc:places_request`): Superheroes' lairs, Vanilla Plus's
  gravestones and waystones, Machines' waypoints and photos, Tycoon houses. Navigation shows a guide arrow relative to
  your facing and the distance. A compass or map, or `/minimap`, opens its menu. The pack combiner merges two packs'
  `ui` files. Tested in `test/minimap-pack.test.js`.
- **Chat commands** (`/instructions`, `/tycoon`, `/minimap`, `/lair`) all use the namespace `cc:` (Minecraft refuses an add-on's command in a namespace other than its first registered one: `NamespaceMismatch`), and are registered with `cheatsRequired: false`: Bedrock's custom commands otherwise need cheats and show as unknown in survival worlds (tested in `test/addons-together.test.js`).
- **Guides in every add-on** (`scripts/cc-guide-runtime.js`, copied into each pack as `cc-guide.js` with its
  `guide.js` written from its card by `node scripts/build-guides.mjs`, run before the packs' builders): a book of the
  pack's guide the first time one of its items is in a player's inventory, and `/instructions <pack>` (a custom
  command registered by whichever pack starts first; the others answer through a script event, so any mix of packs,
  or one combined pack, works). Vanilla Plus 1.6.0's gravestone (items and all your experience, owner-only) replaces
  the death chest. Tested in `test/guides.test.js` and `test/vanilla-plus-pack.test.js`.
- **Item art, vanilla style** (`finish` and `VANILLA_SHAPES` in `scripts/enderite-art.mjs`): every add-on's item icons go
  through one finish: outlines a deep shade of the colour they outline (never black), lit on the top and left. The
  off-style icons are redrawn in vanilla forms (faceted gems for the Infinity Stones, the diagonal ingot, parchment
  maps, a shaded house, an angled banknote, a bevelled handset). Held by `test/item-art.test.js`.
- **Tycoon** (pack 1.1.0; 1.1.0 adds Combo Streak, Double Break, Golden Touch with the Golden Money Block, Gem Finder,
  Experience and Bank Interest, and the Rebirth Shop: `PERKS` bought with Rebirth Tokens, kept through rebirths, incl.
  Idle Earnings paid on return; no experiments; `web/apps/minecraft/addons/tycoon/`, `node scripts/build-tycoon.mjs`): the
  Money Block pays (`breakPay`) and grows back; the Upgrade Station (`UPGRADES`, `priceOf`), Cash Generators
  (`genPerSecond`), the Auto Miner, a daily bonus and rebirths (`multiplier`); the Shop Terminal and $100 bills; money
  per player in a dynamic property and on a scoreboard sidebar; the Tycoon Starter places the starter house
  (`.mcstructure`). Tested in `test/tycoon-pack.test.js`.
- **Structures** (pack 1.1.1, no experiments; `web/apps/minecraft/addons/structures/`, `node scripts/build-structures.mjs`):
  the Builder's Wand selects a box by two corners (traced in particles while held, 64 each way at most) and saves it as
  a design with the structure API (`createFromWorld`, kept in the world). Sneak-use it on a block to build a design
  there, turned any quarter, with `StructureAnimationMode.Layers` (it builds up from the bottom, half a second a
  layer). Creative places the design exactly; Survival needs every block in the inventory (`needs()`: doors and beds
  once, liquids from buckets, unobtainables left out), a clear spot, and builds from a copy made with `createEmpty` +
  `setBlockPermutation` so containers come empty and signs blank (no duplication). Redstone settings are block states
  and are kept. 1.1.0: mirroring (`StructureMirrorAxis`) and a green outline while you decide; Survival also takes blocks
  from chests and barrels within 5 blocks; undo (the spot saved with `createFromWorld` before each build, put back,
  and in Survival the blocks still standing returned); Blueprint papers carrying a design (an item dynamic property);
  and a library of ready-made designs (`LIBRARY`, made with `createEmpty` the first time). Tested in
  `test/structures-pack.test.js` against the stand-in API.
- **Vanilla Plus** (1.9.0: `/grave` (`cc:grave`, `tellGraves`) lists your gravestones in chat and puts the locator star back; `veinKind` takes an ore and its deepslate twin (and Mining Plus's geode twins) as one vein; a pickaxe used on a block, not sneaking, places a torch from your inventory, skipping blocks with a use of their own) (pack 1.7.0; 1.7.0 draws the backpack and pouch menus as a 4-column grid of rounded item tiles: `RP/ui/server_form.json` restyles only menus whose title starts with the `GRID` marker; no experiments; `web/apps/minecraft/addons/vanilla-plus/`, built by
  `node scripts/build-vanilla-plus.mjs` with art from `scripts/enderite-art.mjs`): a vein miner (sneak: a whole ore
  vein or tree, up to 64, each a tool use), auto-replant from the crop's own seeds and right-click harvest, tool swap
  when a tool breaks, the Building Wand (3 × 3 / 5 × 5 on a face, from your inventory), hammers and excavators (iron,
  diamond, netherite: 3 × 3), the Magnet Ring, a death chest with a locator-bar marker, Backpacks (27) and Large Backpacks
  (54) opened from the hand as a menu (take out, put in, everything but the hotbar): the contents are a hidden
  container entity loaded at the top of the player's column while open and saved as a structure, so items stay whole
  (add-ons can't open the chest screen from an item), named
  Waystones (a menu, 1–5 levels), Elevator blocks (jump up, sneak down), a coordinates line while holding a compass
  (and the time with a clock), armor swap with an armor stand (sneak, empty hand), the Animal Feeder (breeds two adults
  that eat what it holds, up to 16), and the Mob Net (the whole creature kept in a structure); full-bright with the Full-Bright Lens (a remembered
  toggle; night vision kept above 15 s so it never flickers).
  1.3.0: quick stack (sneak-use a chest or barrel), the Experience Bank (a per-player account in points on the game's
  curve; fills glass bottles, 10 points each), the Chunk Loader (a `/tickingarea` per chunk, 10 at most; its border
  traced in particles for 5 s), the Sickle (5 × 5 ripe crops), and the Spider King (summoned by a 5 × 5 rune of
  diamond blocks, redstone and string woken by a cobweb; the game's spider model and cave spider coat at 2.6×, a boss
  bar, poison, broods, webs) who drops the Spawner Pickaxe (a spawner lifted whole through the structure API).
  1.4.0: the Repellent Lantern (natural monster spawns within 32 blocks removed on `entitySpawn`), the Grappling Hook
  (a pull toward the block aimed at; no fall damage for 3 s), Mining Charges (a 3 × 3 tunnel 8 deep after a 1 s fuse;
  ores dropped, containers spared), the Seed Planter (a 5 × 5 sown from carried seeds), Sprinklers (9 × 9 / golden 13 ×
  13; each crop may grow a stage every 5 s through `permutation.withState`), the Trash Can (undo the last), and the
  Ender Pouch (the ender chest's container in the backpack menu). 1.5.0: the magnet ring toggles like the lens, and
  both work only while carried; backpack and pouch buttons show item icons (`icons.js`: the game's own texture paths,
  written from Mojang's bedrock-samples by `scripts/build-item-icons.mjs`, no art copied). Tested in
  `test/vanilla-plus-pack.test.js` against the stand-in API.
- **Superheroes** (pack 3.1.1, built on Enderite, Doom & Vibranium; same pack ids, so it replaces it and items carry
  over). Fan-made hero suits, each drawn in `scripts/enderite-art.mjs` (a design per hero: which part of the costume
  each armor pixel is; masks cover the face, sleeves the arm). A full suit makes the hero (`heroOf` in `logic.js`), its
  powers kept up by the script:
  - **Doctor Doom** (Doom): steel mask in a green hood, green tunic, steel gauntlets. Resistance, Fire Resistance; sneak
    and swing an empty hand: a Doom Bolt (a beam that strikes and burns).
  - **Black Panther** (Vibranium, now dark: black metal, violet glow, dark ore flecks): invincible; Speed II, Strength
    II, Jump Boost II, night vision; hits it absorbs charge kinetic energy released on the next strike. Boots alone: no
    fall damage; helmet: night vision.
  - **Wolverine** (Adamantium: new ore, rare in deepslate below y −8, diamond pickaxe or better, smelts in a furnace;
    armor only, wears half as fast): yellow mask with black fins and the jaw bare, blue and yellow suit. Healing factor
    (Regeneration, stronger below half health), poison and wither cleared, claws on bare-handed hits.
  - **Iron Man** (Hyperforged Steel: a block from 5 iron and 4 netherite ingots in TNT's layout, 9 ingots each): red and
    gold, glowing eyes, arc reactor and repulsors. Flight (double-tap jump), repulsor beams (empty hand while flying or
    sneaking). Helmet alone: night vision.
  - **Captain America**: leather armor dyed red, white and blue (all four, both red and blue) plus **Captain America's
    Shield** (Vibranium in a shield's shape, an iron ingot on top; off hand allowed): Strength II, Resistance II,
    Speed; the shield thrown (use) ricochets to up to three foes; sneaking with it blocks from the front (anyone).
  - **Second wave (2.1.0):** **Thor** (Uru: a Nether ore, blast furnace; Mjölnir: flight in hand, sneak-swing
    lightning, thrown; immune to lightning), **Spider-Man** (Spider Silk: wall climbing, web-swing, web traps,
    spider-sense, no fall damage), **Hulk** (Gamma Trousers: a full green body by its own model,
    `RP/models/entity/hulk.geo.json`; rage strength, SMASH shockwave), **Ant-Man** (Pym Particles: three sizes shown
    by animations scaling the player's `root` bone, `RP/animations/superheroes.animation.json`; the hitbox can't
    change), **Doctor Strange** (Mystic Cloth; the Cloak of Levitation flies, Sling Ring portals, the Eye of Agamotto
    rewinds 5 s), **Ghost Rider** (Hellfire Chain: fireproof, chain lash, Penance Stare, fire trail), **Aquaman**
    (Atlantean Scale: water powers, calls dolphins and axolotls).
  - Tested in `test/superheroes.test.js` and `test/superheroes-2.test.js` against the stand-in API.
- **Enderite, Doom & Vibranium** (the base of Superheroes; Bedrock 1.26.50+, no experiments). Files in `web/apps/minecraft/addons/enderite/`,
  built from `BP/scripts/data.js` by `node scripts/build-enderite.mjs` (blocks, ore features, items, recipes, armor
  attachables and textures, icons, the HUD layer, `files.json`).
  - **Ores:** (Enderite and its ore moved to Mining Plus in 4.2.0.) Vibranium ore (glowing) only in place of amethyst
    blocks inside geodes; Raw Vibranium only for a Netherite-or-better pickaxe (Doom, Vibranium, and Mining Plus's
    Tungsten and Titanium; one, more with Fortune as diamonds), smelted only in a blast furnace.
  - **Gear:** all five tools and four armor pieces per tier. Each tier is computed from Netherite (Doom ×1.4375,
    Vibranium ×1.5 on that) in durability, mining speed, attack damage and enchantability. Armor
    resistance is done in script on top of Netherite-strength armor (vanilla armor tops out at 20 points), and the
    armor bar shows each tier's points in its color: a HUD layer (`RP/ui/hud_screen.json`) reads a hidden title the
    script sends.
  - **Enderite** (its boots, Armored Elytra and beacon) is Mining Plus's since 4.2.0.
  - **Latverian Metal** (an ender pearl + Netherite ingot + Netherite Upgrade template; crafting table, since the smithing
    table only upgrades armor and tools) → **Doom** gear (tools with blaze rods): night-vision helmet, +50%-speed
    leggings, no-fall-damage boots; 3 × 3 pickaxe, tree-felling axe, a shovel that digs stone at a diamond pickaxe's
    speed, a sword that poisons (II on a critical hit) and burns; the **Doom Bow** (a real bow with Infinity and Flame,
    its arrows poison); **Doom's Cape** (Doom Chestplate + Elytra): flight.
  - **Vibranium:** a full suit is invincible (all but the void) and flies; held or worn it lights the way (a light
    block at your head, level 15). A beacon on a 3 × 3 of Vibranium blocks gives Haste II, Strength II, Resistance II,
    Jump Boost II, Regeneration and Speed II at 50 blocks, by itself.
  - **Flight** is steered by script (Bedrock add-ons can't grant creative flight): double-tap jump, steer as you walk,
    jump rises, sneak lowers, sneak on the ground lands; letting go holds the height (pulled back either way).
  - **Looks** (`scripts/enderite-art.mjs`): six-tone color ramps per material; icons from silhouettes with selective
    outlines and light from the top left (inlays: teal Enderite, gold Doom, violet Vibranium); worn armor painted face by
    face on vanilla's armor coverage (open face; bevels, seams, rivets, trim). While this armor is worn the game's armor
    row is hidden and the HUD layer draws the whole row from the game's `armor_empty`/`armor_full` icons (tinted per
    tier, white for other armor), in Mojang's armor-row panels. Each pack's name carries its version, and its details
    list what changed in each; the ores are two layers (`RP/models/blocks/ore.geo.json`): the game's own end
    stone or amethyst texture and the flecks just over it. No Mojang art is copied into the pack.
  - Ore features use Mojang's `replace_rules` layout, and blocks are written as Mojang's own (pickaxe blocks by the
    `minecraft:is_pickaxe_item_destructible` tag): nothing that needs an experiment, or the game drops the file.
  - Tested in Node against the stand-in script API (`test/enderite-pack.test.js`); first tried in game in 4.70 (ore generation fixed).
- **Both together:** the two add-ons work in the same world. They have their own namespaces and pack ids, no shared
  items, blocks, recipes or texture keys, only one changes the HUD, and both scripts run side by side
  (`test/addons-together.test.js`). With both, turn on Beta APIs (the Ore Finder needs it).
  In **One pack from several**, a pack needing a beta script module (`needsBeta` in `addon-mix.js`: only the Ore Finder) is put in the download as a pack of its own beside the mix, so the mix's manifest has stable modules only and the other packs work with Beta APIs off.
### WorldAtlas

**WorldAtlas** opens the Minecraft Bedrock world map (Overworld biomes from the seed, your own markers,
measuring, the Nether and End (without terrain there: the generator's Nether and End don't match Bedrock),
experimental structure suggestions learnt from your finds (Overworld villages, outposts, monuments, mansions and
temples, checked against the biomes; Nether bastions and fortresses; End Cities), Bedrock slime chunks, a portal
planner; optional sync through its own Apps Script) as its own page, with a **‹ Minecraft**
link at the bottom left. In a narrow or split-screen window (beside the game on the same screen) it adapts: the side
panel takes at most 42% of the width below 1,100px; below 760px it's a half-height sheet from the bottom (⤢ taller,
⤡ back); a tap on the map or Esc closes it, and the readout and zoom stay in sight above it. The Overworld, Nether
and End tabs each keep their own colour (green, red, purple) whichever is shown. One **Search** button holds both
searches (a Biomes / Structures switch at the top of its panel). Every tab, panel title and section heading has an
icon, and buttons are solid and rimmed so they stand out from the panel. **Measure** (the ruler) is a menu of Measure between two
points and Convert (Overworld ⇄ Nether); a measurement can be saved or deleted, kept only in that browser tab for 3
hours at most, never in the world's data, so never in its Saved Files backup. **Tools** (the wrench) has the portal
planner and slime chunks. A **Spawner**'s type (Overworld mobs or trial spawner; in the Nether Blaze, chosen at first,
or Magma Cube) and an **End City**'s houses and End ship are part of a marker, and its name is made from them ("Blaze
Spawner", "End City · 2 Houses · with Ship"; a repeat gets " (1)") until you type your own. `web/apps/worldatlas/` is the build of the `minecraft` repository (`npm ci && npm run
build`, its `dist/`), with the Home link and a phone layout (`cc-frame.css`: bigger buttons, the tools in one row,
every text box at 16px so iPhone Safari doesn't zoom in; the viewport's `maximum-scale=1`; the readout (the
coordinates) above ‹ Minecraft, on a computer too) and Command Center's icon added; Command Center's
service worker keeps it offline. Its markers and settings are kept in the browser under this site, so they're
the same as the standalone WorldAtlas on the same site. To bring in a newer WorldAtlas, build that repository
again, replace the folder's `index.html` and `assets/`, and make the same additions (the link goes to
`../../index.html#/minecraft`).

**🌍 Worlds**, at the top of WorldAtlas's ⚙ Settings (Command Center's own `cc-worlds.js`, so a newer WorldAtlas build
keeps it: add its `<script>` before WorldAtlas's again): several named worlds, each with its own seed, Bedrock version,
markers (saved coordinates), categories and settings, none shared. It lists them (name, seed, how many markers), opens
one, renames, deletes (not the first, nor the one open) and adds one (a name, its seed as Minecraft shows it or 🎲 a
random one, and its Bedrock version). It works by pointing WorldAtlas at a database of the world's own (the first
world keeps WorldAtlas's `worldatlas`, so nothing moves; a new world's database is made with its seed and version and
no markers before WorldAtlas opens it). Settings' version list shows the Bedrock versions each generator matches
(WorldAtlas names them by Java's: the Overworld is generated the same in both since 1.18). WorldAtlas's own sync stays
with the first world: its Apps Script keeps one document, so another world syncing there would mix the two.
**☁️ Backups (Saved Files)**, in the same place: **Back up all worlds** puts each world's markers, categories and
settings in Saved Files/WorldAtlas worlds as `<name>.worldatlas.json` (WorldAtlas's own export format, so its Import
takes it too; replaced each time); **Restore…** lists them and puts one back: into the world of that name (asked
first), or as a new world. The world list follows Command Center's layout sync, so a world made on your phone shows on
your computer too, starting on its seed until its backup is restored there.

**Suggested structures** (WorldAtlas's 🏰): each suggestion has **Not found** (looked, didn't find it: unsure) and
**Not here** (certain there's none) beside **+ Marker**. Either takes the spot off the list into **Checked** (greyed,
filtered by kind and by result, each with Undo); Not here on a village, monument, mansion, temple or Nether spot also
rules out the seed formulas that put one there. Once one kind's finds settle the seed formula, every other kind uses it. **Current location** (📍 Pick on map: tap,
then Confirm; or X and Z per dimension, or the map centre) sorts the list by nearest to you. The End suggests nothing inside the 1,000-block square
round the main island (−1,000 to 1,000 on both axes).
Markers of a structure category have a **Variant** (End City or End City with ship, a bastion's layout, a village's
biome, the kind of temple, shipwreck, ruined portal, ocean ruins or mineshaft…); statuses are Planned, **Fresh
(untouched)**, Found, **Looted** and Built; Shipwreck, Ruined Portal, Ocean Ruins, Trail Ruins, Mineshaft and Buried
Treasure are categories. Hovering a marker shows its variant and a colour-coded status tag. WorldAtlas's accent follows
the dimension: green (Overworld), red (Nether), purple (End).
The category lists (marker form, list filter, legend) show only what can be in the dimension; your own categories show
in all three.

### Farms

**Farms** (🌾 in Minecraft; `web/apps/worldatlas/tutorials/`, Command Center's own, so a newer WorldAtlas build
keeps it) keeps farm designs and other builds on this device:
- Each design has its **video links** and written guides, **photos**, a **supply list** (every block and how many,
  in stacks of 64; the plants shown grown listed apart; water and lava as source blocks; and what isn't a block,
  such as villagers or a zombie, as extras; Copy puts it on the clipboard), the **space it takes** in blocks
  (wide × deep × tall, of what's built) and a **3D view** of it (drag or ⟲ ⟳ to turn it, + − to zoom), with
  **Build up** to show it layer by layer.
- **Layers**: one layer at a time from above; tap or drag to place the chosen block (the Common palette, the
  recent ones, or any of the ~700 blocks by search) or ⬚ Air to clear; Fill layer, Copy layer below, Clear
  layer; ‹ › between layers, + Layer above, Delete layer; the 3D view below shows it built up to that layer.
  Edit sets its name, category, notes, size (W × D × layers), links, photos and extras; Duplicate, Delete.
- It starts with popular farms (`designs.js`): a 9×9 wheat farm, a pumpkin and melon farm, an automatic sugar
  cane farm, a simplified villager iron farm, a cobblestone generator and an egg farm, each with a YouTube search
  for its videos and a written guide; the automatic ones are laid out for their shape and materials (which way
  the observers and pistons face is in their notes). Change or delete any; one deleted isn't added back. Designs
  and photos are kept in IndexedDB (photos as their bytes), offline like the rest of the app.

### Design

**Design** (🎨 in Minecraft; `web/apps/minecraft/design.js`, its work in `design-core.js`) turns a photo into
Minecraft block art, all on this device:
- **🖼 Choose a photo**: it's cut into a grid of squares; each square's colour is the average of the pixels in
  it, and each is matched to the nearest block colour (by how different colours look to the eye: CIELAB).
- Two designs at once: **Standard** (easier: 32, 48, 64 or 80 blocks across) and **Large** (more detail: 96,
  128, 160 or 192 across); the height follows the photo's shape.
- **Blocks to use**: Concrete, Wool, Terracotta, Stone, wood & sand (on to start) and Metal & gem blocks (off).
  **Building it as** a wall (rows counted from the bottom, the way you build up) or a floor (rows from the top);
  **Smoother shading** scatters blocks to blend colours (dithering). The choices are remembered.
- Each design shows its size, how many blocks and kinds, and shulker boxes (or stacks) needed; the block picture
  beside the photo; the **Materials** list (each block with a letter code, how many, in stacks of 64, the total);
  the **Placement map** in 16 × 16 sections (named like A3: columns A, B… from the left, rows 1, 2… from where you
  start; tap one on the overview) with each block's code by column and row; and **Row by row**, each row of the
  section as runs ("5 Clay, 11 White Concrete"), left to right.
- **Save the picture** (PNG), **Save the placement map** (the whole map with its codes and a legend, PNG) and
  **Save the materials list** (CSV).
- The block colours are each block's typical colour, so a block can look a little different in the game.
- **🧊 3D model** (below the save buttons; `design-3d.js`) saves the design as a block model for the Map Art
  Builder: `<photo>-<size>.mapart3d.json` (`application/json`): `{"format":"mapart-3d","version":1,"size":[W,H,D],
  "palette":[…],"blocks":[[x,y,z,i],…]}`. It lies flat, so from above it's the 2D design: x is east (the picture's
  left → right), y is up, z is south (the picture's top row is north, z 0); the lowest corner is 0, 0, 0 and size is
  one more than the highest x, y, z. Each column's height comes from how light that pixel is (lightest highest, or
  **Dark parts high**), spread over **Tallest** (4–64 blocks) in a few **Steps** or every level, with **Smooth
  bumps** (each pixel's brightness averaged with its neighbours) or not. Two **Shapes**:
  - **Coloured top on a filler base**: only the top block of each column is the design's; under it the **Filler**
    (stone, cobblestone, dirt or deepslate) goes just deep enough to close the sides where the height changes, and
    down to the ground around the edges (sand always has a block under it).
  - **Solid colour columns**: each column is the design's block from the ground up.
  The size and block count show before saving. Palette entries are Bedrock ids (terracotta is
  `minecraft:hardened_clay`, a snow block `minecraft:snow`, bricks `minecraft:brick_block`, nether bricks
  `minecraft:nether_brick`; entries may also be `{"name","states"}`), each once; there's no air; blocks are listed by
  y, then z, then x, so the same photo and settings always give the same bytes. Every export is checked first
  (whole numbers ≥ 0 inside the size, no two blocks in one place, real palette entries, no air, at most 2048 wide,
  2048 deep, 384 high and 9,000,000 blocks), with a clear message if it's over. A 128 × 128 design takes well under
  a second.
- **🧱 Add-on (flat)** and **🧱 Add-on (3D)** send the design, or its 3D model, straight to Map Art Builder.

### Map Art Builder

**Map Art Builder** (🧱 in Minecraft; `web/apps/minecraft/mapart.js`) gets block art into Minecraft Bedrock, all on
this device. The art comes from **🖼 Upload a photo** (the big button at the top; matched to concrete, wool and terracotta at a width you choose; 128
fills one map), **📂 File** or **📋 Paste** (a block map: JSON grids, `{x, y, block}` lists, CSV; or a 3D model:
Design's `.mapart3d.json`, `x, y, z` lists), **🎨 Design** (Design's 🧱 Add-on buttons send the design or its 3D
model straight here), or **Try a sample**. The preview shows it (a 3D model from the top, front or side) with its
size, blocks and kinds. Then two ways in:

**🔑 Code** (the first tab): install the permanent **Map Art (codes)** add-on once (⬇️ Get the Map Art (codes)
add-on; `mapart-perm.js`: fixed ids, so getting it again updates it), then each picture is a short code to paste
into the game's chat: `/mapart:build CODE`, with 📋 Copy. No new file for each picture. Flat pictures and walls.
- **Placement** (flat on the ground, centred where you stand, with a stone layer under it or not; or a wall 4 blocks
  north), **Size** (1–4 blocks a pixel), **Kinds of block** (all, or at most 32…4: the least used merged into the
  nearest colour) and **Clean-up** (off, light, strong: lone stray pixels made like their neighbours). The preview
  shows the picture as the code will build it, and the code's length updates as you change them.
- How it's short (`mapcode.js`, the same file in Command Center and in the add-on's script): a fixed numbered list
  of blocks both sides know (append only), each code listing only the ones it uses; each pixel predicted from its
  neighbours (same as the left? above?) and only the rest spelled out, through an adaptive binary range coder; then
  14 bits a character as Chinese characters (**Compact**), or 6 as letters, digits, `-` and `_` (**Plain**, under
  Code options). A CRC-16 check catches a damaged or half-pasted code. The 32 × 32 sample is 59 characters.
- A long code is split into numbered pieces (`1.3.k7qz.…`), each its own command (Code options: Piece length
  450, 250 or 120 characters): paste each, in any order, and it builds when the last is in. `/mapart:status` says
  which are in, `/mapart:clear` starts again; pieces are kept in the world. Up to 256 × 256 blocks.
- **💾 Save Recent** (above the Copy buttons) keeps all of a code's commands at once, and its status says where it is:
  not saved yet; saved on this device (Saved Files not connected); saving to Saved Files; ✅ saved on all your devices
  with Command Center and Saved Files; or saved here, not in Saved Files yet (and why). Copying a code saves it too.
- **🕘 Recent codes** (`mapcode-saved.js`): each code you save or copy is remembered: the picture's name, the date it was
  uploaded and its commands (never the picture), newest first, each with 📋 Copy again and 🗑 Delete. With Saved
  Files connected, each is also a small text file in Saved Files/**Map Art codes** (`<name> <date> <time>.txt`:
  a few lines about it, then each command on its own line; encrypted there when Saved Files is), and codes saved
  on your other devices are brought in when Map Art Builder opens (or ↻ Check Saved Files). Deleting one deletes
  its file too. Offline or locked, they wait here and go next time.
- The add-on's script builds it where you stand, a block at a time without freezing the game, with ticking areas
  so far parts load (removed after), and says when it's done.

**📦 Add-on file**: an add-on for this picture (`MapArt_<name>.mcaddon`; `mapart-core.js`, from the Bedrock Map Art
Builder page), for anything, 3D models and big art too: the art in 64 × 64 structure tiles (`.mcstructure`,
little-endian NBT), functions that load them (big art in parts of up to four 128 × 128 sections with ticking areas,
then `…/done`), the manifest and an icon. **Art name**, **Placement**, **Size** (1–8), and under More options the
stone layer and **Anchor coordinates** (so every part lands in the same place); checks against the world's height
and the limits (2048 × 2048 across, 384 high, 9,000,000 blocks). It lists the commands to run.

On iPhone each add-on goes to the share sheet (Minecraft, or Save to Files). In the game: open the `.mcaddon` with
Minecraft, activate its pack on the world with cheats on. **How to use it in Minecraft** on the page has the steps.
- **/manual**: every add-on, either kind, carries the same instruction book (`mapart-manual.js`): type `/manual` (a
  custom command from the pack's script, `@minecraft/server` 2.0.0) or `/function manual`, and a written book, *Map
  Art Manual*, drops at your feet with every command (codes and pieces, building, parts, done, where it builds,
  ticking areas, loading a tile by hand). It's an item in a one-block structure (`mystructure:mapart_manual`) loaded
  where you stand; with several Map Art packs on one world, the first registers `/manual` and they share the book.

## Wiki (the Offline Library)

**📚 Wiki** (Productivity, `#/offwiki`, `web/apps/offwiki/`; not the Minecraft Wiki) is Command Center's home for the
Offline Knowledge Drive: an SSD that reads Wikipedia and other references with no internet, through Kiwix's ZIM files.
Command Center holds the guide, the kit and the live reader. The libraries themselves (up to ~120 GB each) are
downloaded from Kiwix onto the drive by the kit, never stored here.

- **🌐 Read** (`offwiki-read.js`), with internet:
  - Search Wikipedia as you type, with full-text results (matches marked); its public REST API needs no key.
  - The reader has text size, back, and links between articles. Recent reads are kept.
  - ★ **Keep offline** saves an article's text on this phone, and offline the search and list show those.
  - **Article HTML is untrusted.** It's parsed into an inert `<template>` (`on…=` attributes stripped first), then
    rebuilt from an allowlist of tags and attributes: no scripts, styles, frames or handlers. Links to other articles
    stay in the app; others open outside. Images only come from Wikimedia, and the CSP's `img-src` now allows
    `upload.wikimedia.org` and `wikimedia.org`.
- **💾 My drive:** opens the drive's library from a phone on the same Wi-Fi (the computer running SHARE). It adds
  `http://` and port 8400 if left out, and remembers the address. It opens in its own tab, because an https page
  can't load an http address on the local network inside itself.
- **🧰 Set up:** six steps, each ticked off as you go:
  1. **Get a drive:** an SSD formatted exFAT. The user formats it; the kit never does.
  2. **Choose libraries:** 23 real Kiwix files in five groups, with exact sizes and dates from Kiwix's catalog
    (`offwiki-data.js`, read 2026-12-22). A meter shows what fits on 256 GB, 512 GB, 1 TB or 2 TB (about 93% usable).
  3. **Download the Drive Kit.**
  4. **Fill the drive (PREPARE),** with the download time worked out for your internet speed.
  5. **Try it** with the internet off, including the first-run SmartScreen and Gatekeeper steps.
  6. **Keep it fresh:** UPDATE and VERIFY.
- **The Drive Kit** (`offwiki-kit.js`) is a zip built on the phone with `lib/zip.js`, which now keeps Unix modes so
  `.command` and `.sh` files run after unzipping:
  - `START-Windows.bat`, `START-Mac.command`, `START-Linux.sh`: run kiwix-serve from the drive on `127.0.0.1` with
    `--blockexternal` (and `--attachToProcess` on Mac and Linux, so closing the window leaves nothing running). They
    use the first free port from 8400, skip macOS `._*` files, open the browser, and say plainly what's wrong if
    something is missing.
  - `SHARE-*`: the same, on every address, showing the computer's Wi-Fi address for phones.
  - `PREPARE-*` (`tools/prepare.sh`, `tools/prepare.ps1`): fetch kiwix-serve for Windows, both Macs and Linux, the
    fallback Kiwix apps and the chosen libraries. They check free space first, ask before large downloads, resume,
    check each file against Kiwix's SHA-256 before naming it `.zim`, and write `manifest.json`. They run only where
    `OFFLINE-DRIVE.txt` is, and write only to the drive's own folders.
  - `UPDATE-*`: download and check a newer version before removing the old one.
  - `VERIFY-*`: recheck every file against the manifest.
  - `READ ME FIRST.txt`: one plain page.
- **🩺 On this phone** (`offwiki-phone.js`, `offwiki-dl-worker.js`, `lib/zim.js`; the streaming `lib/sha256.js` that Downloads uses too): the medical
  guides, downloaded from Kiwix straight onto the phone and read with no internet.
  - **⬇ First-aid essentials** (about 320 MB) picks four at once: NHS Medicines, military medicine, the first-aid
    manuals and WikiMed intros. Any medical guide can also be downloaded alone.
  - **Downloading:** a worker writes into the browser's private storage (OPFS) as the file arrives, never holding it
    whole. It resumes with HTTP Range after a stop, and puts every byte through a streaming SHA-256 checked against
    Kiwix's own `.sha256`; a damaged download is removed. It asks the browser to keep the files (`storage.persist`).
  - **➕ Add a .zim from Files** brings in one saved by the browser, for when a mirror won't let the app download
    directly (each guide's link is listed for that).
  - **The reader** is Command Center's own ZIM reader (`lib/zim.js`). It reads only the pieces needed straight from
    storage, finds entries by path or by title (the front-articles title list), and unpacks Zstandard clusters with
    `vendor/fzstd` (MIT). The older xz compression is refused with a clear message. It has the guide's home page,
    title search, a random page, links within the guide and back.
  - **Pages:** pictures load from the guide as blob URLs, PDFs open full-screen, and outside links leave the app.
    Every page is cleaned by the same allowlist as Wikipedia articles.
  - Under it: the sizes table, and whether each could live in this repo (GitHub: 100 MB a file, about 1 GB a site).
    Only the four smallest could, and every version would stay in the repo's history forever, so they're kept on
    the phone or the drive instead.

**Tried here** (Linux, kiwix-serve 3.5.0 from Ubuntu, a test ZIM made with zimwriterfs):
- Search, autocomplete and articles through kiwix-serve.
- PREPARE against a stand-in mirror: download, checksum, manifest, and builds the mirror lacks skipped.
- VERIFY catching a damaged file.
- START moving to the next port when 8400 was taken, ignoring `._` files, and leaving no process after stopping.
- UPDATE replacing a library only after the new one checked out.

**Not yet tried:**
- The kit on real Windows or Mac hardware.
- Kiwix's Mac and Windows builds, and the fallback apps' download names. Kiwix's listing sits behind a host this
  environment can't reach.
- The live reader against real Wikipedia (stood in for in tests).

The drive's own Go app from the project plan (Essentials, favorites, notes, status, Quit) is the next phase. Until
then the kit uses Kiwix's own reader page.

Tests: `test/offwiki.test.js` (the catalog data, the kit's files, modes and safety, zip modes, the reader's helpers,
the ZIM reader on `test/fixtures/web/medical-test.zim` (made with zimwriterfs: articles, a picture, a PDF), streaming
SHA-256) and `test/browser/offwiki.e2e.js` (search, read, nothing in an article running, keep and read offline,
full-text results; the drive address; what fits; the kit's contents; a guide downloaded and checked, a damaged one
caught, read offline with its search, links, picture and PDF, one added from Files, all kept after a reload).

## RoomVision

**🛋️ RoomVision** (Creativity, `#/roomvision`, `web/apps/roomvision/`) furnishes an apartment on its floorplan. The
rules are in `roomvision-core.js`; how each piece looks from above is in `roomvision-draw.js`.

- **A floorplan:** a photo, a screenshot or a PDF (its first page, read by pdf.js). There can be several plans, each
  with a name.
- **📏 Scale,** set once: draw a line along a wall or dimension you know and type its length. Lengths can be typed as
  12' 6", 12'6, 12 ft 6 in, 150", 3.8 m, 380 cm, or a bare number in the plan's unit (ft or m). Setting the scale
  again keeps every piece's real size.
- **＋ Add** from a catalog of standard sizes, with a drawing of each:
  - **Living:** sofa, loveseat, L sectional, armchair, coffee and side tables, TV stand, bookshelf and more.
  - **Bedroom:** king, queen, full, twin and twin XL beds, nightstand, dresser, wardrobe, crib.
  - **Dining:** tables for 4, 6 and 8, a round table, chairs, stools, a buffet. Tables show their chairs pulled out,
    faintly: the room they need.
  - **Kitchen:** counters (25" deep, any length), a corner counter, an island, sink, range, fridge, dishwasher,
    pantry.
  - **Bath:** tub, shower, toilet, single and double vanities.
  - **Office**, **laundry** (washer, dryer, water heater), rugs, plants, a piano, a door swing and a custom box.
- **Placing pieces:**
  - New pieces go in the middle of the view, or the nearest clear spot.
  - **Drag** to move. Edges line up with nearby pieces, with a pink guide.
  - **Turn** with the round handle (snapped near every 15°) or ⟲ ⟳ 90°.
  - **Width and depth** can be typed (⇄ swaps them), and each piece can be renamed, copied, recolored or removed.
- **What fits:** pieces in each other's way turn **red** and say so (rugs and door swings don't count). The status
  line shows how many pieces there are and their floor area.
- **📐 Measure** anything. Pan with a finger, pinch or scroll to zoom, ⤢ to fit.
- **Layouts:** ＋ Layout copies the current one, to try another arrangement without losing it. Tap the current layout
  to rename or delete it.
- **💾 Save a picture:** a PNG of the plan with its furniture (shared, or downloaded).
- Kept on the phone (IndexedDB: the plans and their pictures). On screen, the look comes from the stylesheet, since
  the app's CSP allows no inline styles; a saved picture carries its style inside.

Tests: `test/roomvision.test.js` (lengths, scale, corners, overlaps, clashes, snapping, free spots, the catalog drawn)
and `test/browser/roomvision.e2e.js` (a plan, its scale, a bed at its real size turned and resized, a clash, a second
layout, a measurement, kept, a picture saved, nothing blocked by the CSP).

## Trade Desk

**Trade Desk** opens the LHS Fantasy Football trade analyzer (position-adjusted trade values, suggested
trades, rosters, free agents, power rankings; its data from Sleeper) as its own page, with a **‹ Home** link
back. Its code is in `web/apps/tradedesk/`, copied from the `tradedesk` repository (`index.html` and its
icons): the only changes are the Home link (`cc-frame.css`), its own manifest and service worker left
out (Command Center's keeps it offline), and two lines the secret scanners mistook for keys (a storage
key's name, a counter) marked as fine. To bring in a newer Trade Desk, copy its `index.html` again and
make the same changes.

## Fortnite

**Fortnite** (Games, 🪂; `web/apps/fortnite/`): an unofficial companion for this season's Battle Royale (Chapter 7,
**Fortnite Infinite**, v44.00, Dec 5 2026), in a dark look with rarity colours. Six tabs:
- **🗺️ Map**: the island, with every place on it as a marker: **📍 named locations**, **🏷️ landmarks**, **🏛️ Infinite
  Ruins** and **♾️ Infinity Vaults** (live from fortnite-api.com, so next season's places come by themselves; kept for
  offline, with this season's list built in), the season's **👑 bosses**, **🦸 Marvel item** spots and **🔨 Mjolnir**'s
  sealed crater, and markers of your own (**🧰 chest spots, 🐟 fishing, 🚗 vehicles, 🏪 vending and services, ⭐ notes**:
  pick one, tap the map, name it). Each kind on or off, with counts; search by name or what's there ("dmr" finds Wall
  Warden Peely). Drag, pinch, scroll or ＋ − to zoom (labels for everything close in), ⤢ the whole island; tap a marker
  for its card (what's there, the named place it's near). The world positions go onto the map picture by a fit made
  against the labelled map (`fortnite-pois.js`; when a new chapter changes the island, it may need fitting again).
- **🔫 Weapons**: every gun and Marvel item in the pool (NEW and BACK marked), by class, searchable, sorted by DPS,
  damage or name. Each one: what it does (from Epic's update notes), when to use it, its stats at launch (Uncommon:
  damage, DPS, magazine, reload, how often it's in chests), at Legendary and ♾️ Infinite (from the game files), its
  Infinite effect where one's confirmed, and how to get it (the boss that drops it, where it turns up).
- **🎒 Items**: mobility, healing, shields, throwables, defense and gizmos, with what each does and when to use it
  (Small Shield Potions and Bandages now fill to 100).
- **👑 Bosses**: Wall Warden Peely, Wall Warden Brite Bomber and Joey Caliente: where, what they drop, how to fight them,
  and Show on the map.
- **🧰 Loadouts**: pick a style (Aggressive, Balanced, Long range, Squad support, Mobile) for the season's suggested five
  slots and why; tick what you've picked up (or like to carry) for the best five from it (a shotgun, a rifle, close
  backup, a way to move, heals; a second heal for a slot you've nothing for), each with its reason. Save loadouts.
- **ℹ️ Season**: Infinite rarity and Runs, Mjolnir, the healing changes, Sprites, what's vaulted, and the sources.
Data (`fortnite-data.js`): Epic's v44.00 update notes as reported by Aprasi (Dec 6 2026) and fndb.gg's read of the
game files (2026-12-06); numbers not published are left out, not guessed, and hotfixes change them. The map picture is
Epic's, served by fortnite-api.com and kept on the device (not in this repository). Not made or endorsed by Epic Games.

## GTA

**GTA** (Games, 🌴; `web/apps/gta/`): a map of **Leonida**, GTA VI's state, the way WorldAtlas is a map of a Minecraft
world. Its land, sea and shallows, beaches, parks, built-up areas, roads (highways in orange), railways and, close in,
buildings are drawn in the app from vector shapes, with the districts named (Vice City, Vice Beach, Port Gellhorn,
Ambrosia…). Every place the community has found so far (about 8,200) is a marker in its kind's colour, with its icon
close in: **places you go into** (shops and services, food, bars and clubs, hotels, safehouses, police, hospitals and
government, banks, stores to stick up, arcades, leisure) and **things to do or pick up** (collectibles such as cards,
flamingos, hidden packages and meteorites; activities such as stunt jumps, races and random events; crimes such as
safes, towable ATMs and gang operations).
- **Search** by name, type, area or kind ("tattoo", "safehouse", "Vice Beach hotel"): tap a result for its card and the
  map zooms to it. Drag to move, scroll, pinch or double-tap to zoom (＋ / −, ⤢ the whole map; arrow keys too).
- **Show on the map**: Everything, 🚪 Go inside or ✋ Do or pick up; each kind on or off (All, None, or a group's name
  for only that group), with how many there are; Hide done.
- **Story mode / Free roam**: each has its own ✓ done list (Mark done on a place's card; counts show done/total) and its
  own 📍 markers (Add marker, tap the map, name it, add a note). Kept on this device (`cc.gta`). The data doesn't say
  which places are open in which mode, so both modes show every place.
- The map data (`lazy/map.json`, `lazy/places.json`, about 750 KB to download, gzipped) downloads the first time GTA opens and is
  kept, so it works offline after that. It is built by `scripts/build-gta.mjs` from
  [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (fbritoferreira), **CC BY 4.0**: shapes simplified,
  coordinates rounded, its locations and places merged; its map tiles and screenshots are not used (`lazy/CREDITS.txt`).
  A fan-made map, not affiliated with Rockstar Games.

## Games

Each Fox Games game is also an app of its own in Games: **Basketball Draft**, **Best Move**, **Checkers**, **That One
Ad**, **Spelling Bee**, **Daily Word**, **Solitaire**, **Tile Match** and **Blackjack**. Each opens Fox Games' page straight
into that game (`index.html#play=<id>`), without Fox Games' tabs; its ← Back goes to Command Center's home (inside a desk
monitor, back to the game's start). Basketball Draft lives only there now: it's left out of Fox Games' own lists
(`CC_ONLY` in `fox.js`). Scores, favorites and settings are Fox Games' own, shared.

**Games** opens **Fox Games** (eight games in its lists, favorites, statistics and settings) as its
own page inside the app, with a **‹ Home** link back. Its code lives in `web/apps/games/fox/`
(`fox.js` and `fox.css` are the original script and styles, with only the `#play=` deep link and `CC_ONLY` added to `fox.js`). The only changes from
the original single file: the script and styles moved into those files so the page can use the same
strict Content Security Policy as the rest of the app, its own manifest and service worker were
dropped (Command Center's cover it, so the games work offline), and the Home link and icon were
added. Scores and settings are saved in this app's storage under `foxGames`; progress from the old
standalone Fox Games site doesn't carry over (browsers keep each site's storage separate).

## Calendar

**Calendar** on the home screen: your own events, in a **week** view by default with **today**
highlighted, or **Day** and **Month** (tap a day to open it). **+ Event** (or the **+** on a day)
adds one: title, date, all day or start and end times, repeat (every day, week, month or year,
optionally until a date), location, notes and a color. Tap an event to change or delete it (a
repeating event changes or goes for all its repeats). Events are kept on the phone (IndexedDB) and
work offline; nothing is uploaded.

**Reminders by email (not built; how it could work).** A web app on an iPhone can't send email or
wake itself up at a set time, so reminders have to come from something that's always running:

- **Apps Script (the simplest fit):** the Saved Files spreadsheet's script can also send mail from
  your own Gmail (`MailApp`, about 100 emails a day on a free account) on a time-driven trigger (every
  15 minutes, say). The phone would copy your events to the spreadsheet (a "Calendar" sheet) through
  the same web app and access key; the script would email each reminder once. Free, no new accounts
  or secrets in this repository; the cost is that event titles and times would then live in your
  spreadsheet too, not only on the phone.
- **The existing jobs (GitHub Actions + Worker):** possible, but they'd need the events stored in D1
  and an email service (and its secret) added; more moving parts for the same result, and their
  pushes already go by ntfy.
- **Without email:** an event exported as an `.ics` file into the iPhone's own Calendar gets the
  iPhone's normal alerts, with nothing running anywhere.

## Settings

**Saved Files (Google Drive)**: the web app URL and access key for Files → Saved Files are entered
here (and **Disconnect this phone**).

**Storage** shows bars against each limit: **On this device** (everything the app keeps, against the most this
browser lets it keep, which depends on the phone's free space; each kind of data its own shade, listed below
with its size and Clear where it can go), **Protect it** (asks the browser not to clear the app's data when
the phone's low on space), **Google Drive (Saved Files)** (your whole Drive's used and total space: needs the
Saved Files script at version 5, which adds a `quota` action), and the app's own **limits** (25 MB a file to
Saved Files, Socials' video and post limits, Farms' design size, and so on).

**Diagnostics** shows what's loaded on the phone (the face mesh, the face-part maps, face-api, the
upscaler) and how long each took, how long the last face swap took step by step (finding the faces, the
face-part maps, upscaling, fitting, each blend step), and any problem where the app carried on without
something (a model that didn't load, the fit worker missing): the last 20 kept on the phone, with **Copy
report** to share them and **Clear problems** (`web/lib/diag.js`).

**📊 Most used first** (Settings → Edit Home Screen; on by default, `web/lib/usage.js`): each category on Home (and on
the computer desk's monitors) puts the apps you open most, and spend the most time in, first: opens and time count the
same (each against your most-used app's), and apps not used yet keep their order after them. Only real use counts:
an open needs 5 seconds in the app (a quick look in and out counts for nothing), and time counts only while the app's
on screen and you're using it (a touch, click, key or scroll in the last 90 seconds; idle time, the app in the
background and the phone asleep don't count). Apps with a page of their own (Fox Games, Laundry Timer, Game of Life…)
count their opens from Home. Kept on this phone only. Settings shows what's been counted (opens and time) with
**Reset**; **✋ My order** turns it off, and dragging an app into place switches to your own order.

**Edit Home Screen** puts the apps in the order you like (↑ ↓ next to each; **Reset to default order**:
Calendar, Weather, Sports, Notes, Files, FM, Draw, QR, Rap, Games, Settings). **Jobs** (background runs, push
notifications and their setup) opens from here too, and its **‹ Settings** leads back.

**Settings** also sets the **background color** for the whole app: System (follows
the phone's light or dark mode), ten presets (Midnight, Charcoal, Navy, Forest, Plum, Slate, Sand,
Mint, Blush, White) or any custom color. Text, cards, borders and muted text follow it so everything
stays readable (at least 7:1 contrast on the presets, 4.5:1 on any color): light text on dark
backgrounds, dark text on light ones. It's saved on the phone only (`localStorage`) and applied by
`web/theme.js` before the page draws, so there's no flash of the old color. **Reset to default** goes
back to System. Fox Games keeps its own colors.

## Repository layout

```
config/jobs.yaml            All job config (validated; invalid config fails loudly)
src/cli.js                  CLI: validate, list, due, run, scheduled, capture, notify-test, items, runs
src/core/                   Framework: config, registry, runner, retries/timeouts, schedule (cron),
                            polite HTTP + robots.txt, Playwright, notifications, logging + redaction
src/jobs/                   One module per job (files starting with "_" are templates)
  heartbeat.js              No-network self-test job
  weather-alerts.js         Weather Service alerts, freezes, wind, air quality -> push
  sports.js                 Final scores and game-day reminders -> push
  _template.js              Copy this to add a job
src/store/                  local (SQLite file) / remote (Worker) / d1-shim (node:sqlite as D1)
src/exporters/sheets.js     Optional Google Sheets exporter
shared/                     Code shared by runner and Worker: SQL store, HMAC signing
worker/                     Cloudflare Worker (API, ingest, cron) + D1 migrations
web/                        PWA (no build step): app.js shell (home screen, apps/index.js lists the
                            apps), jobs.js dashboard, tools/ (Files' tabs, Draw, QR, Saved Files),
                            apps/calendar/, apps/updates/ (weather + sports; *-core.js shared with
                            the jobs), apps/notes/, apps/games/fox/ (Fox Games), lib/, vendor/
apps-script/saved-files.gs  Google Apps Script for Saved Files (pasted into your spreadsheet)
index.html                  Redirects the GitHub Pages root to web/
test/                       node:test suites; test/browser/ = Playwright tests for the tools
.github/workflows/          cc-scheduled, cc-dispatch, cc-ci (tests + secret scan; the browser tests in 4 parts side by side; on PRs and main, once per push, an older run cancelled by a newer), cc-pages,
                            cc-try (dry-run jobs against the live sources, no secrets)
scripts/                    secret scan, git hook installer, icon renderer, failure alert
```

## Quick start (local, no cloud)

Requires Node 22.13+.

```bash
npm install
npx playwright install chromium         # only for jobs that render pages (needsBrowser)
npm run hooks:install                   # pre-commit secret scan

npm run validate                        # check config/jobs.yaml
npm test                                # framework + Worker tests

# Run a job: nothing persisted, notifications print to the console
npm run job -- heartbeat --dry-run

# Run it for real (state in .cc/local.db), then again: the second run reports "0 new" (dedupe)
npm run job -- heartbeat
npm run job -- heartbeat
npm run cc -- items heartbeat
npm run cc -- runs heartbeat
```

Useful flags: `--store local|remote|memory`, `--notify` (real ntfy push), `--config <file>`,
`--trigger`. `npm run cc -- --help` lists everything.

The local store is a SQLite file using the **same schema and SQL** as D1 (`shared/sql-store.js`),
so local runs behave exactly like cloud runs.

## Cloud setup

Do these in order. Each step ends with a check.

### 1. ntfy

1. Install the **ntfy** app on your iPhone (App Store).
2. Pick an unguessable topic name, e.g. `cc-` + 20 random characters
   (`node -e "console.log('cc-'+require('crypto').randomBytes(15).toString('base64url'))"`).
   On ntfy.sh, **anyone who knows the topic can read and post to it**, so treat it like a password.
3. In the app: **+** → subscribe to that topic on `https://ntfy.sh`.
4. Check: put `NTFY_TOPIC=<topic>` in `.env`, then run `npm run cc -- notify-test`.

### 2. Cloudflare Worker + D1

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create command-center      # copy database_id into wrangler.toml
npm run db:migrate                         # applies migrations/ to the remote D1

# Secrets (prompted, never written to disk). Use two DIFFERENT random values for the first two:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
npx wrangler secret put CC_API_TOKEN        # the PWA's bearer token
npx wrangler secret put CC_INGEST_SECRET    # HMAC secret shared with GitHub Actions only
npx wrangler secret put GH_DISPATCH_TOKEN   # see step 3
npx wrangler secret put NTFY_TOPIC          # watchdog alerts
# Optional: npx wrangler secret put GSB_API_KEY  # Google Safe Browsing key (free; Google Cloud console → "Safe Browsing API") for the QR link check

npm run deploy
```

Edit `[vars]` in `worker/wrangler.toml` first if your GitHub owner, repo or Pages origin differ.

Check: `curl https://command-center.<you>.workers.dev/api/health` returns `{"ok":true}`, and
`/api/jobs` without a token returns 401.

Local Worker development: put `CC_API_TOKEN=...` and `CC_INGEST_SECRET=...` in `worker/.dev.vars`
(git-ignored), then `npm run db:migrate:local && npm run dev`, and run jobs with
`CC_WORKER_URL=http://127.0.0.1:8787 npm run job -- heartbeat --store remote`.

### 3. GitHub secrets and token

**Fine-grained token for Run now** (least privilege): GitHub → Settings → Developer settings →
Fine-grained tokens → Generate. Repository access: **Only select repositories → commandcenter**.
Permissions: **Actions: Read and write**, and nothing else (Metadata: read is added
automatically). Set an expiry and a calendar reminder. Store it only as the Worker secret
`GH_DISPATCH_TOKEN`.

**Repository secrets** (Settings → Secrets and variables → Actions → Secrets):

| Secret | Required | Value |
| --- | --- | --- |
| `CC_WORKER_URL` | yes | `https://command-center.<you>.workers.dev` |
| `CC_INGEST_SECRET` | yes | same value as the Worker secret |
| `NTFY_TOPIC` | yes | your topic |
| `NTFY_TOKEN` | no | only for a protected or reserved topic |
| `CC_CONFIG_YAML` | no | whole `jobs.yaml`, to keep search terms and ZIP out of a public repo |
| `CC_ACCESS_CLIENT_ID` / `CC_ACCESS_CLIENT_SECRET` | no | Cloudflare Access service token |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | no | Sheets exporter |

**Repository variable** (Variables tab): `CC_WORKER_URL`, the same URL. `cc-pages` writes it into
the PWA so you don't have to type it on the phone.

**Pages**: "Deploy from a branch" (`main`, root) already works. Switching Settings → Pages →
Source to **GitHub Actions** and running **cc-pages** once additionally pre-fills the Worker URL in
the app, so you only type the token.

**Turn on the schedule** last: in `.github/workflows/cc-scheduled.yml`, uncomment the two
`schedule:` lines. It ships switched off so an unfinished setup doesn't fail every hour, and it also
skips itself while the `CC_WORKER_URL` repository variable is missing.

Check: Actions → **cc-dispatch** → Run workflow → `heartbeat`. Within a couple of minutes the run
is green and `GET /api/jobs` shows heartbeat with a successful last run.

### 4. Install the PWA on iPhone

GitHub Pages works either way: **deploy from branch** (`main`, root; the root `index.html`
redirects to `web/`; every merge is live within a minute or two) or **GitHub Actions** (run the
`cc-pages` workflow by hand; it publishes `web/` and writes the Worker URL into it).

**Settings** opens with **Update to Latest Version** (checks for a new version now, and if there is one,
installs it and reloads; nothing kept on the phone is lost), always first and open. Every card after it
(Edit Home Screen, Background, Saved Files, Storage, Diagnostics, Jobs) stays folded until tapped, and
their order is yours: ↑ / ↓ on each card (kept on this phone). A link to a card (`#/settings/saved`,
from Saved Files or Draw) opens it.

**Settings → Storage** shows what the app keeps on the phone, by kind (notes, drawings, Characters,
Fashion's pieces, work in progress, cached weather and sports, the diagnostics log), with its size; what
can safely go has a **Clear** button (asked first). Notes, drawings and the calendar are deleted only from
their own apps. It links to the **Storage** app (Productivity) for all of it.

The version is shown small at the top right of the home screen; tap it for the version history (what
changed in each, newest first: `web/version.js`, an entry added with each update).

Updates: the installed app checks for a new version whenever it is opened or brought back to the
foreground. If one is ready before you tap anything, it is applied immediately; if it arrives while
you are working, a "new version is ready" bar lets you reload when convenient.

1. Open `https://popfox00-bot.github.io/commandcenter/` in **Safari**. Alternatively, open the
   Worker URL itself (`https://command-center.<you>.workers.dev/`), which serves the same app.
2. Tap **Share → Add to Home Screen → Add**.
3. Open it from the home screen. Settings opens on first launch: enter the Worker URL (pre-filled
   when deployed via cc-pages) and `CC_API_TOKEN`, tap **Test**, then **Save**.

The token is kept in that home-screen app's storage on your phone only.

**Shortcuts.** Where the phone offers them (Android, and Chrome or Edge on a computer: press and hold, or
right-click, the app's icon), the app has four: **New Socials post**, **Socials messages**, **Search Saved Files**
and **Scan files for faces** (`shortcuts` in `web/manifest.webmanifest`). Each opens behind its password
(Socials', the Vault's) and lands where it says. iPhone home-screen apps don't offer shortcuts yet.

## Configuration

`config/jobs.yaml` is validated with zod on every run, including each job's own `configSchema`.
Unknown keys, invalid crons, bad ZIPs and so on fail the run with a list of every problem, and
send a failure push from Actions. Run `npm run validate` before pushing.

```yaml
version: 1
timezone: America/Chicago        # all job crons use this zone
politeness: { minDelayMs: 3000, maxDelayMs: 8000, perHostIntervalMs: 10000, respectRobots: true, cacheTtlSec: 600 }
defaults:
  retries: 2                     # exponential backoff with jitter, seeded per run
  timeoutMs: 600000
  notify: { onNew: true, onFailure: true, maxPerRun: 5, silentFirstRun: true }
jobs:
  my-job:
    enabled: true
    schedule: "17 6-21/3 * * *"  # overrides the module default
    minItems: 0                  # >0 makes "fewer items than this" a failure
    notify: { maxPerRun: 8 }
    settings: { ... }            # validated by the job's schema
```

**Scheduling.** `cc-scheduled` wakes hourly at :23. For each enabled job it compares the job's
most recent cron fire time (in `timezone`) with the job's last run start in D1, and runs the job
if it hasn't run since. So job crons have one-hour resolution, and GitHub's cron can start late.

**Notifications.** You get a push for:
- each new item (up to `maxPerRun`, the rest folded into one summary);
- every failure, labeled by kind;
- a scheduler that has stopped running (Worker watchdog).

A job's first successful run sends one "now tracking N" summary instead of one push per existing
listing.

## Adding a job

1. Copy `src/jobs/_template.js` to `src/jobs/<id>.js` (or `src/jobs/<id>/index.js`).
2. Export `{ id, name, description, schedule, configSchema?, needsBrowser?, formatNotification?, run(ctx) }`.
3. Add a `jobs.<id>` entry to `config/jobs.yaml` and run `npm run validate`.
4. Add a test that runs it against a saved page or API response (`fixture` option of `runJob`; see
   `test/worker.test.js`).

`run(ctx)` returns `[{ key, title, url, fields, timestamp, type? }]`. The framework handles
dedupe, persistence, notifications, logging, retries, timeouts and politeness, so jobs must not.
Use only what `ctx` provides:

| `ctx` | Purpose |
| --- | --- |
| `ctx.settings` | validated job settings |
| `ctx.now`, `ctx.rng` | fixed run time and seeded randomness (reproducible runs) |
| `ctx.http.json/text/request` | polite fetch: robots.txt, per-host spacing, jitter, cache, UA |
| `ctx.page(url, { render })` | HTML, optionally rendered in Chromium; serves fixtures in tests |
| `ctx.browser.withPage(fn)` | raw Playwright page (screenshots, PDFs) with blocked heavy assets |
| `ctx.pause()` | polite randomized pause between steps |
| `ctx.secret(name)` | reads `JOB_<ID>_<NAME>` from encrypted secrets, auto-redacted |
| `ctx.log` | structured, redacted, stored with the run |

Throw `ParseError` when a page doesn't look as expected. Never return `[]` for a page you
couldn't understand.

## Free-tier budget

Limits checked on 2026-10-15 via web search (the container couldn't open the vendor pages
directly; sources are listed at the end). Re-check them if anything changes.

| Service | Free limit | This design | Status |
| --- | --- | --- | --- |
| GitHub Actions | Private repos: 2,000 Linux min/month. Public repos: unlimited | Hourly sweep ≈ 24 billed min/day (each job rounds up to 1 min) ≈ 720/mo. A browser job at 6 runs/day adds ~540/mo; an API job ~180/mo. CI ≈ 1–2 min per push | **This repo is public, so minutes are unlimited.** On a private repo the sweep plus two browser jobs would exceed 2,000; cut the sweep to every 2 hours (`23 */2 * * *`) there |
| GitHub Actions cron | Public repos: scheduled workflows are disabled after 60 days without repo activity | The Worker cron re-enables `cc-scheduled` and alerts | Handled |
| GitHub Pages | Free for public repos; **private repos need a paid plan** | PWA via cc-pages | **Flag:** if the repo is private on GitHub Free, use the Worker URL. The Worker serves the same PWA (static assets, free) |
| Workers | 100,000 requests/day; 10 ms CPU per request and per cron run; 50 subrequests; 5 cron triggers per account | A few hundred requests/day; 1 cron trigger (every 2h, ≤3 subrequests) | Fits. The cron lookback was rewritten to walk hours (~200 time-zone conversions) to stay inside 10 ms |
| D1 | 5M rows read/day, 100k rows written/day, 5 GB | A job returning ~50 items 6×/day ≈ 300 upserts/day (~1k row writes with indexes) | Fits. Retention prunes runs after 60 days and items unseen for 120 days |
| KV | n/a | Not used (D1 only) | – |
| ntfy.sh | 250 messages/day per visitor; 4,096-byte messages | At most 6 pushes per job run (5 + summary) plus failures | Fits for one person. **Flag:** limits are per visitor (IP), and GitHub runners share IPs. If you ever see HTTP 429, create an ntfy account and set `NTFY_TOKEN` |

## Security

- **No secrets in the repo, client code or logs.** Secrets live only in GitHub Actions encrypted
  secrets and Worker secrets. `.env` and `worker/.dev.vars` are git-ignored, and the PWA token is
  typed in on the device.
- **Secret scanning:** the `npm run hooks:install` pre-commit hook (`scripts/secret-scan.js
  --staged`) and CI (`npm run secret-scan` plus gitleaks).
- **Separate credentials per direction:**
  - PWA → Worker: bearer `CC_API_TOKEN` (compared in constant time).
  - Runner → Worker: HMAC-SHA256 over method, path, timestamp and body with `CC_INGEST_SECRET`,
    with a 5-minute replay window. The UI token cannot write.
  - Worker → GitHub: fine-grained PAT, this repo only, Actions read and write only.
- **Run now safety:** it only dispatches known job ids, enforces a 2-minute cooldown, and refuses
  while a run is in progress. The workflow re-validates the id and passes it through `$JOB_ID`,
  never `${{ }}` interpolation.
- **Redaction:** every log entry is redacted before printing or storing. This covers known secret
  values, sensitive query params (`token`, `key`, `sig`, `code`…), URL userinfo and
  sensitive-named fields. In Actions, `CC_LOG_STDOUT=minimal` keeps log data out of the
  (possibly public) Actions log; the full redacted log is stored with the run in D1.
- **Least privilege in workflows:** `permissions: contents: read`, and `persist-credentials: false`
  on checkout.
- **PWA:** strict CSP; all server data is rendered with `textContent`; links are limited to
  http(s) and open with `noopener noreferrer`; the service worker never caches API responses.

### Scope boundaries (enforced by design, not just policy)

- No banking, brokerage, payment or email credential automation.
- No logged-in sportsbook automation (odds come from APIs only).
- No automation of employer or work systems.
- Low-risk logins (e.g. a utility portal) may come later, with credentials only in encrypted
  secrets via `ctx.secret()`.

## Optional: Cloudflare Access

The bearer token is enough for one person. To add SSO in front of it:

1. Use the Worker URL for the PWA (it serves the app), so the page and the API share one origin
   and the Access cookie applies to both.
2. Cloudflare dashboard → Zero Trust → Access → Applications → **Self-hosted**, domain
   `command-center.<you>.workers.dev`. Add a policy: **Allow**, *Emails* = your address.
   (Workers also have a one-click "Cloudflare Access" toggle under Settings → Domains & Routes.)
3. Access → Service credentials → **Create service token**. Add a second policy on the same
   application: **Service Auth**, include that token. Put its id and secret in the GitHub secrets
   `CC_ACCESS_CLIENT_ID` / `CC_ACCESS_CLIENT_SECRET`; the runner sends them on every ingest call.
4. Keep `CC_API_TOKEN` and `CC_INGEST_SECRET` as a second layer.

## Optional: Google Sheets export

1. In Google Cloud, create a service account, enable the Sheets API, and create a JSON key.
2. Share the spreadsheet with the service account's email as Editor.
3. Save the JSON key as the GitHub secret `GOOGLE_SERVICE_ACCOUNT_JSON`.
4. Add it to the job's config:

```yaml
exporters:
  - type: sheets
    spreadsheetId: "1AbC..."
    sheet: Results
    types: [match]
    columns: [currentBid, endTime, location]
```

Each run appends rows for its new items only: `timestamp, type, key, title, url, …columns`.
Exporter errors are logged and recorded on the run.

## Planned jobs (design notes)

Not built yet. Each fits the current contract:

| Job | Approach | Notes |
| --- | --- | --- |
| eBay comps | Browse API (free key) via `ctx.http.json` | **Active listings / asking prices only.** Sold data needs Marketplace Insights, which is approval-only; the Finding API (completed items) was shut down 2025-02-05 |
| Home listing tracker | Listing pages or feed via `ctx.page`; key = listing id; Sheets exporter | Needs **change** alerts (price drop, status). Plan: a read-only `ctx.previous(type, key)` backed by the existing `items` table, so jobs can emit `price_drop` items keyed `id@price` |
| Price drop / restock | Prefer the retailer's API or structured data (JSON-LD `offers`); key `url@price` or `url@instock` | Same `ctx.previous` addition |
| Odds snapshots | Odds API (e.g. The Odds API free tier) via `ctx.http.json`; key `event@book@timestamp` | API only, no sportsbook logins |
| Page → PDF / screenshot | `ctx.browser.withPage(p => p.pdf())` | Needs blob storage. R2 has a free tier (verify first); D1 is not for binaries |
| Utility bill PDFs | Low-risk login with `ctx.secret('username')` / `ctx.secret('password')` | Only if the site's terms allow it; never MFA-bypass; credentials stay in encrypted secrets |

## Assumptions to verify

Each one is a default you can test, change in one place, and report back on:

1. **Rendered pages run in UTC.** The runner's browser uses the UTC time zone, so a page that shows
   local times without a zone shows them in UTC. Parse them as UTC.
2. **"Current" items** are those present in the job's latest successful run (the PWA's default view
   for jobs with `ui.primary: 'current'`).
3. **A site may refuse automated access.** Check the site's robots.txt and terms before writing a
   scraping job, and test from GitHub's runners first: some sites block cloud IPs outright
   (GovDeals returned HTTP 403 "Access Denied" there, so that job was dropped). Prefer official APIs.

## Troubleshooting

| Symptom | Where to look |
| --- | --- |
| Push "Selector or parse broke" | Save the page with `npm run cc -- capture <url> --out page.html`, fix the job's parser against it, and add it as a test fixture |
| Push "Command Center scheduler" | Actions → cc-scheduled: disabled, failing, or secrets missing |
| Run now → "GitHub dispatch failed (HTTP 404)" | Workflows must be on `main`; check `GH_OWNER`/`GH_REPO`; token repo access |
| Run now → 401 from GitHub | `GH_DISPATCH_TOKEN` expired or lacks Actions write |
| `ingest auth failed` | `CC_INGEST_SECRET` differs between the Worker and GitHub, or the runner clock drifted >5 min |
| PWA "Wrong token" | Re-enter `CC_API_TOKEN` in settings |
| CORS error in Safari | Add your Pages origin to `ALLOWED_ORIGINS` in `wrangler.toml` and redeploy, or use the Worker URL |

## Sources (free-tier limits)

- GitHub Actions minutes: [cicdcalculator.com](https://cicdcalculator.com/github-actions-free-tier), [heise.de](https://heise.de/-11118027)
- GitHub scheduled-workflow inactivity: [docs.github.com](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)
- Cloudflare Workers limits: [developers.cloudflare.com/workers/platform/limits](https://developers.cloudflare.com/workers/platform/limits)
- Cloudflare D1 pricing and limits: [developers.cloudflare.com/d1/platform/pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- ntfy limits: [docs.ntfy.sh/publish](https://docs.ntfy.sh/publish/), [docs.ntfy.sh/terms](https://docs.ntfy.sh/terms/)
