# Farm Management App — Project Bible

> This file is the single source of truth for the Farm Management App. Every architectural decision, UI design, database schema, and feature is documented here. When building any part of this app, refer to this file first.

---

## Where we left off

> **Replace this whole section on every push.** It is not a log — it is a snapshot, and
> it stays roughly this length. This file loads into context automatically at the start of
> every session; the `docs/HANDOFF-*.md` files do not. So the state that must never be lost
> lives here, and the long reasoning lives in the handoff this section points at.

**Last updated:** 2026-12-07, 17th round (**top bar runs under the status bar and floats over the page; day/night switch; icon on every form heading; activity icons; Media capture sheet + video; People page; Team & Roles access types; page fade, skeletons, empty states, asset icons, text size, pull ring, morning brief**) · 16th round (**Farm Manager logo + app icon; floating squircle top bar with the name centred; the drawer no longer sits under the Field map; Field reopens at the view you left; Masters grouped under headings; profile photo opens full screen**) · 15th round (**Vendors master + Vendor Khata; one edit door per item; one detail-page layout; taller squircle top bar; Ledger forms verified**) · 14th round (**one look for totals, edit top-right on every card, capitalised buttons, Team & Roles access table + three real defects, Today/calendar/weather rebuilt, Ledger tabs rebuilt, unchecked flows verified**) · 13th round (**master tiles ON the drawer root, pages again; livestock + resources detail pages; livestock health leads with what needs attention; weather says where it is for**) · 12th round (**masters render INSIDE the drawer; one MediaViewer for every photo and video; Livestock is one page; Harvest, Resources and Manpower rebuilt; Help & Support; bigger headings with icons**) · 11th round (**Masters is a tile panel in the drawer; every master page uses RegisterCard; Plots show a satellite cutout; the plot sheet shows where each tree stands; the map key replaces the legend and MapLibre's scale**) · 10th round (**the Field map rebuilt — head, tools, Add plot, weather sheet, plot sheet, Active Crops panel; Masters holds all of farm setup; bigger nav**) · 9th round (**farms live in the drawer's switcher, Team & Roles rebuilt, Go-live folded into Opening balances, quick filters on every register, profile panel redesigned**) · 8th round: one card for Resources/Livestock/Trees, totals on every tab, no page subheadings, Trees its own page again, Resources book value fixed · same day earlier: smaller nav, haptics, the drawer rebuilt, Today's feed is a month · 2026-12-03 (test push from a new machine) · earlier 2026-10-21 (**a harvest can be recorded before its window, and the window counts from the cycle's own date**) · earlier 2026-09-21 (**Pallia's map centre was silently overwritten by a deleted farm and is restored**; the map's four tool buttons are one expandable icon, the field map has an Add Plot door, and the bottom nav lost its end gaps**; **Add Plot is two steps — details, then a full-screen satellite map you tap four corners on**; a typed area is never overwritten by the shape; `updatePlot` stopped sending `''` to numeric columns) · earlier 2026-09-18: place suggestions as you type and the lat/long boxes back; the town you type moves the map; every profile-drawer row that opens a window was dead; the unused `backend/` tree deleted and CLAUDE.md rewritten to the architecture this app actually has · 2026-09-03: Money Out stopped explaining and started doing; the P&L tab stopped calling a standing crop a loss; every dropdown became the app's own sheet · 2 Sep: the back swipe works — `@capacitor/app` was never installed, and **the owner must install the rebuilt APK once** · **detail:** [`docs/PLAN-add-plot-drawing.md`](docs/PLAN-add-plot-drawing.md) ← **now marked BUILT, with the two deviations and why** · [`docs/CODEBASE-AUDIT.md`](docs/CODEBASE-AUDIT.md) ← **its problems #2 and #3 still stand** · [`docs/HANDOFF-back-gesture.md`](docs/HANDOFF-back-gesture.md) ← **premise corrected 2 Sep, read before touching back-gesture code** · [`docs/SPEC-salary-month-settlement.md`](docs/SPEC-salary-month-settlement.md) · [`docs/SPEC-bill-wise-vendor-settlement.md`](docs/SPEC-bill-wise-vendor-settlement.md) · [`docs/DECISION-fy-and-opening-costs.md`](docs/DECISION-fy-and-opening-costs.md) ← **read before reopening any FY/opening-cost question** · [figures](supabase/data-fixes/2026-08-13-owner-stated-figures.md) · [plan](docs/PLAN-fresh-install-standard.md)

**Just done (7 Dec) — four asks in one message.** (1) **Bottom nav smaller**: 32px pills in a
40px bar, 16px icons, 12px label, and the bar is capped at **300px and centred**, not phone-wide.
The page tail clearance in `index.css` dropped 84→76px to match. (2) **Haptics on every control**:
[`lib/haptics.js`](frontend/src/lib/haptics.js) (**9 specs, 446 green**) — ONE capture-phase
`click` listener in `main.jsx`, so a button written next month buzzes for free. Buttons, links,
labels, checkboxes, ARIA roles count; text fields, disabled controls and `data-haptic="off"` do
not. Native = `@capacitor/haptics` Light impact; web = `navigator.vibrate(8)`.
**⚠ NATIVE DEP — the APK must be rebuilt and reinstalled before the phone buzzes.** Plugin is
installed and `cap sync`ed into `frontend/android`, but **this new machine has no Android
Studio / JDK / SDK**, so no APK was built. Until it is, the installed app's call rejects and is
swallowed — silent, no error. (3) **Profile drawer refined**: every row's subtitle deleted, header
is avatar + name only (email and "Edit profile →" gone), current page = soft sage pill (no
stripe, no chevrons), dividers replaced by spacing, farms are one line with a dot + "68 ac",
Preferences/Support headings dropped. Labels shortened: Masters, Settings, Go-live reset, Help.
(4) **Today's feed is a MONTH, not the last 7 days**: ‹ December 2026 › toggle, opens on this
month (1st → yesterday; today has its own card), forward stops at this month. Range from new
`monthFeedRange`/`shiftMonth` in `period.js` — **real last day, never '-31'**, because the range
goes to Postgres for advances and Postgres refuses `2026-11-31`. History filter unchanged and
still overrides the month. Not visually checked in a browser this round.
**Same day, 2nd round:** (a) **haptics stronger** — Medium impact (Light was unfelt), web/fallback
buzz `TAP_MS = 30` (8ms was imperceptible), and **a native rejection now falls back to
`navigator.vibrate`** so an APK without the plugin is no longer silent. (b) **Masters is a
dropdown like Livestock** — one page per master at `/admin/<slug>` (`/admin/:section` route,
`lib/adminSections.js` `adminTabFor`, 4 specs, **451 green**); the in-page tab strip is GONE.
**`/admin?tab=Plots&new=1` still resolves** — Field's Add Plot door depends on it; do not drop
the query fallback. The drawer's expand logic is one `renderItem` with `param`/`defaultGroup`
per parent, shared by Livestock and Masters. (c) **Nav wider** (max 380px, 36px pills, 17px
icons) and **animated**: `nav-pop` (scale + twist) on the chosen icon, `nav-label` slide-in,
press dip — keyframes in `index.css`, off under reduced-motion. (d) **Light/dark is a switch in
the top bar's right corner** ([`ThemeToggle.jsx`](frontend/src/components/ThemeToggle.jsx)):
sliding white knob, sun/moon spins in; fixed white/glass colours because it sits on the sage bar
in both themes. Its drawer row is deleted.
**3rd round — the profile drawer was REBUILT as two levels** (his: *"options and pages are
repeating … remove redirects to different pages and handle all from the left panel"*; he said
"go ahead, make sure functionality is not hampered"). ROOT: you + a **farm switcher pill**, WORK
(the six pages), FARM SETUP (Farm ›, Team & access ›, Masters ▾, Opening balances, Go-live reset),
footer *About & help · Log out*. PANELS slide in **inside** the drawer (it widens to 440px):
Profile (`<Profile embedded />`), Farm (`FarmDetailsSection` + inline `FarmsManager`), Team &
access (`TeamSection` + `UsersMaster`), About & help (`AboutContent`). **Merges:** Manage farms +
Settings' farm details → Farm (the current farm's pencil in the list is hidden — the card edits it,
with capex); Settings' members/invites + Masters→Users → Team (Users left the Masters dropdown).
**Opening balances no longer navigates to /field** — ProfileMenu mounts a `SetupChecklist
sheetOnly` off /field and /reports (the two pages with their own instance), so exactly one sheet
ever opens. **Go-live stays a page on purpose** — a one-time multi-step wizard. **Old routes all
still render:** `/settings` (now themed — it was hard-coded white), `/profile`, `/admin/users`.
**Drawer gotcha, load-bearing:** it is `transform: none` while open, NOT `translateX(0)` — any
transform makes it the containing block for `position:fixed`, and the panels host full-screen
pieces (avatar cropper, role picker). Add New Farm closes the drawer and opens `CreateFarmModal`
outside it for the same reason. Panel back = `useBackClose(() => setPanel(null), open && panel)`.
Team & access is **admin-only**, as /settings was. **Verified in a real Chromium at 360px** via a
new `/uikit?screen=drawer`: every row, switcher, Masters (Users gone), all four panels, back
gesture leaves a panel not the page, Opening balances sheet opens in place, theme switch flips,
**zero page errors**. **Vibration:** confirmed the installed APK has **no VIBRATE permission**
(only the haptics plugin's manifest adds it) — nothing in JS can buzz until the APK is rebuilt.
**4th round — one design language for pages, forms and buttons, plus pull-to-refresh.**
(1) **Pull down at the top of any page reloads it** — [`lib/pullToRefresh.js`](frontend/src/lib/pullToRefresh.js)
(10 specs, **461 green**) owns WHEN: only if every scroller under the finger is at top, **never
inside anything position:fixed (a sheet/modal — a reload would lose the form), never on the
MapLibre map, never under `data-no-ptr`**. `hooks/usePullToRefresh` takes the root ELEMENT via a
callback ref (App's `<main>` mounts after login; a ref object would never re-fire the effect).
It does a full `location.reload()` on purpose — screens fetch in their own effects. (2) **Every
form rises from below in ONE shell:** [`FormSheet`](frontend/src/components/FormSheet.jsx) over the
refreshed [`BottomSheet`](frontend/src/components/BottomSheet.jsx) (left-aligned 17px title,
optional `subtitle`, round ✕, fade-in backdrop). **A form's backdrop tap does NOT close it by
default** (`dismissOnBackdrop` opts in, and every converted sheet kept what it had). The six local
`Modal`s delegate to it; Harvest's 9 sheets, Labour's payment, Ledger's Record Sale, Today's Log
Activity, AssetSheet and **CreateFarmModal (was centred)** converted; **every Admin master's
add/edit form was INLINE in the list and is now a sheet** — Plots' step 1 only (step 2
`PlotDrawScreen` untouched), Partners' rename and Cycles' "Spent before the app" editor too.
**FormSheet/BottomSheet own the back trap — each converted overlay's old `useBackClose` was
REMOVED; never add one back beside a FormSheet** (two traps = two swipes). Admin toasts went
z-50 → z-60 so warnings show above a sheet. (3) **[`PageHeader`](frontend/src/components/PageHeader.jsx)
heads every drawer page** (eyebrow · 20px title · subtitle · actions · tabs as children):
Resources, People, Livestock (title is `face.title`, so animals read "Herd"), Trees, Harvest,
Reports, Masters, Go-live, Super admin. **Tabs under a head are one segmented control** (ghost
track, sage active pill) on Resources, Labour, Livestock, Trees. SuperAdmin and /settings were
hard-coded light-mode and are themed now. (4) **Buttons, globally in `index.css`:** press sinks
via the standalone `scale` property (NOT transform — it would clobber centred FABs' translate),
no Android tap flash, sage focus ring, solid-sage buttons get a soft glow; `.finput` gains a focus
ring and 44px min-height; `.form-label` is the field label. **Verified in a real Chromium at
360px** over `/uikit` (which now runs pull-to-refresh as a counter): pull at top refreshes, short
pull / scrolled page / inside a sheet do not; New Purchase, Log Activity, Log Expense, Record
Harvest, Log Supply, New Cycle, drawer → Add New User all rise from the bottom and back closes
them on the same page; **zero page errors**. Not visually checked: Admin masters' sheets, Labour
payment, CreateFarmModal's map drag on a phone.

**5th round — the two phone bugs.** (1) **Pull-to-refresh never fired on a real finger:** the
hook dropped the pull on ANY upward move, and a landing finger jitters a pixel up — synthetic
drags never do. Now `abandonsPull(dy)` (`UP_TOLERANCE = 10`px, 2 specs, **463 green**).
(2) **The APK is built in the CLOUD now** —
[`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) (node 22, temurin 21,
`assembleDebug`), on push to anything native or by hand. Get it: GitHub → Actions → Android APK →
latest run → Artifacts → `farm-manager-apk`. **Its debug key differs from the old local build,
so the old app must be UNINSTALLED first** (data is in Supabase; he logs in again). `gradlew`
is committed `100755` for it. Until that APK is on the phone, haptics stay silent.

**6th round — one head, one button language, everywhere.** *"headings of all pages needs to be
in same design … still not happy with the buttons make sure buttons [are] on top of the pages
below the headings … forms and buttons for master pages."* (1) **Today, Ledger and Media now use
`PageHeader`** — every page but the Field map does. Ledger's 5 tabs are a segmented track sized
to fit 360px (measured: scroll 328 = client 328 — **keep "P&L" short, a 6th tab will not fit**),
Excel is the head's action. (2) **THE BUTTON RULE: a page's act is an `AddButton`, FIRST under
the head; the head's corner holds only tools (filter, Excel, calendar).** `AddButton` is now the
**solid** sage primary (was a dashed outline). Today's Log Activity/Log Expense left the day card
for that slot; Harvest's New Cycle left the head's corner for it. (3) **Global button classes in
`index.css`:** `.btn-primary` / `.btn-secondary` (a form's Save/Cancel — 48px, white on sage
always; several Admin Saves used `--c-text`, dark-on-sage in light mode), `.head-btn` (head
tools), `.row-btn` + `.row-btn-danger` (a record row's Edit/delete). **Admin: all 9 dashed adds →
`AddButton`, first in their tab** (Staff/Regular/Activity-types notes moved below it), 13 Save/
Cancel pairs → the classes, "Save to Database" → "Save", crop rows show their emoji on a tint of
their colour. (4) **Dark `--c-input` is graphite `#232833`, was navy `#313d5e`** — every dark
form looked like another app. Verified at 360px over `/uikit`, which gained Ledger, Masters
(`?screen=admin&tab=X`), Manpower, Trees, Livestock screens. Trees/Livestock load from Supabase
and show their error state there — a fixture is needed to look at them.

**17th round, follow-up:** Today's Overdue / Due Today chips are GONE — the morning brief
carries both lines now (it used to show Due Today only when nothing was overdue); the chip row
keeps Logged / Named Workers / Outside Labour. The top bar shows "Farm Manager" only (no farm
name under it).

**17th round — shell, forms, Media, People, Team, and seven of the ten suggestions** (he
declined #5 undo, #6 repeat-yesterday, #9 hide-nav-on-scroll — do not build them unasked).
(1) **Top bar** ([`TopBar.jsx`](frontend/src/components/TopBar.jsx)) is full width, runs UP under
the status bar and is `absolute z-[42]` OVER the page; `main > *` gets `padding-top:
var(--topbar-h)` so pages scroll under it and the Field map lies beneath its curved corners.
**`--sat` (index.css) is the status-bar height everywhere — never write `env(safe-area-inset-top)`
again**: `main.jsx` → [`lib/statusBar.js`](frontend/src/lib/statusBar.js) (7 specs) overlays the
status bar via the already-installed `@capacitor/status-bar` (JS, rides Vercel) and, when the
WebView reports 0, sets 28px. capacitor.config also says `overlaysWebView: true` for new APKs.
Field's chrome sits at `top-[calc(var(--topbar-h)+12px)]`. **The drawer is PORTALED to `<body>`**
(ProfileMenu `layerRef`; click-outside checks both refs) — otherwise the bar's z-index traps it
(the 16th-round bug). Bar shows mark · "Farm Manager" · farm name; **ThemeToggle** is a 68×36
day/night sky (sun/cloud, moon/stars). (2) **Every sheet heading wears an icon** chosen from
its TITLE ([`lib/sheetIcons.js`](frontend/src/lib/sheetIcons.js), 3 specs, `SheetIcon.jsx`);
BottomSheet/FormSheet take `icon` (lucide component, or `false`) to override. Forms across
Admin/Harvest/Ledger/Inventory/Assets/Trees/Livestock/Expenses got Title Case 2–3 word titles,
shorter labels, explicit icons where the rule misfired. (3) **Activity icons**:
[`lib/activityIcons.js`](frontend/src/lib/activityIcons.js) (English + Hindi keywords, 7 specs),
`ActivityIcon.jsx`; Admin tiles, day cards, calendar, and Log Activity's new
`today/ActivityTypePicker.jsx` tile grid. Labour's Log Work type list still uses emoji.
(4) **Media**: one Add Media → sheet (Take Photo · Record Video · From Gallery, `capture=`),
floating FABs gone, video saves through the unchanged path; `MediaFilters` (search + type +
activity chips with counts, `lib/mediaFilters.js` 11 specs); plot/year/month behind the funnel.
(5) **People** (Labour.jsx): head "People", Log Work first, Today totals, attendance cards,
This Month block below; Salary as RegisterCards; same actions/deep links; dates `localIsoDate`.
(6) **Team & Roles**: an access chip on everyone (Admin/Manager/View Only/Invited/No Access), a
See·Add & Edit·Delete·Team strip, "Who Can Do What" table. **"No access to this farm" = a login
on ANOTHER of your farms with no membership here** (profiles RLS `shares_farm_with`) — worth one
live query to confirm 0004's policies are applied. (7) **Suggestions built**: page fade
(`main > *`, opacity only), `Skeleton.jsx` (first load, `loading && !initialized`),
`EmptyState.jsx` across registers, `lib/assetIcon.js` (name before category — the Trolly is 🛒),
**text size** Normal/Large/Larger in Your profile (`--zoom` on body; **every vh length divides by
it** — App root, BottomSheet, SetupChecklist, Field sheet), pull indicator ring + flipping arrow,
**Morning brief** on Today ([`lib/morningBrief.js`](frontend/src/lib/morningBrief.js), ≤4 tap-able
lines: overdue, rain tomorrow, unwell animals, low stock (only items with a minimum), biggest
vendor due). **667 green, build clean, no-undef clean, 360px checks zero page errors.** Not
checked: a real phone's status bar (the 28px fallback), camera/video capture on device, Supabase.

**16th round — logo, top bar, map view, overlap.** (1) **The Farm Manager mark**
([`FarmLogo.jsx`](frontend/src/components/FarmLogo.jsx), `variant` color|light): a sprout over
ploughed rows under a sun, on a sage squircle. The same drawing is `public/logo.svg` (favicon),
`icon-192/512` + `apple-touch-icon` (the manifest named PNGs that never existed), and **every
Android launcher mipmap** (legacy, round, adaptive foreground; adaptive bg `#7A8A4C`). The PNGs
were exported by a throwaway Playwright script — change the drawing, re-export all of them.
**Native: the launcher icon reaches the phone only in a new APK** (the push triggers the cloud
build). Login and the loading screen wear it too. (2) **Top bar** = [`TopBar.jsx`](frontend/src/components/TopBar.jsx):
a floating card inset 10px from the sides, 64px, every corner a 26px squircle, avatar · mark +
"Farm Manager" centred · theme switch. (3) **"Fields overlapping with left panel" was MY 15th-round
`relative z-10` on the bar**: it made a stacking context that trapped the drawer (inside
ProfileMenu, inside the bar) below the map's z-20 chrome. **The bar must carry no z-index.**
(4) **Field opens AT the view you left**: `lib/mapState.js` gained `pickView`/`readLocalView`/
`writeLocalView` (4 specs) — the last view is kept per farm in localStorage, written on every
moveend, and the map is constructed at it (no flyTo; farm switch is `jumpTo`). Before, the 1s
debounced save was **cancelled if you left Field inside that second**, a non-admin's save is
refused by RLS, and the open flew in from elsewhere. Unmount now flushes the pending save.
(5) **Masters in the drawer** are grouped under coloured sub-headings (Land & crops, People,
Stock & work, Money). (6) **Profile**: tap the photo → `ImageViewer` (Change/Remove); the camera
badge is a separate button. (7) **Checked at 360px** over the new `/uikit?screen=shell` (real
TopBar over real Field): bar, drawer above the map chrome, a panned view surviving a remount,
pet and asset detail pages — zero page errors. **625 green, build clean, no-undef clean.**
Not checked: the new icon on a real launcher, the profile viewer with a real avatar.

**15th round — vendors, one edit door, one detail layout.** (1) **Vendors is a master**
(`/admin/vendors`, drawer tile after Buyers): Add Vendor, StatGrid (Vendors · Owed To · Due),
search + type chips, cards with balance due and Call; add/edit/delete in one FormSheet (delete
refused by Postgres when bills/payments exist — said in words). Store: `loadVendors`,
`deleteVendor`, `updateVendor` saves address. **"Party Khata" is "Vendor Khata" everywhere.**
(2) **One edit door per item**: an item with a detail page has NO card pencil — edit is the
detail head's pencil only; an item without one keeps the card's top-right pencil. **Vendors are
edited ONLY in Masters** — the Ledger's `VendorModal` and khata pencils are deleted; the
opening-balances checklist row goes to `/admin/vendors`. Livestock card pencils, the asset
footer Edit, Harvest's mill-line tap and Trees' second payment edit are gone. (3) **One detail
page**: [`components/DetailPage.jsx`](frontend/src/components/DetailPage.jsx) (`DetailPage`,
`DetailSection`, `SectionLink`, `FigureStrip`, `Meter`) — head = back · title/subtitle · pencil;
a pinned bottom bar of 1–3 Title Case actions (main = `.btn-primary`); irreversible acts (Off Farm,
Sell or Scrap) as a quiet danger row at the END of the scroll, never in the bar; z-45 under forms.
Livestock, machinery/asset and inventory item use it; the Field plot sheet's Photos/Harvest are a
pinned bar. Off Farm / Sell or Scrap close the page. **`lib/backTrap.js` changed**: when a form
and its page close in one commit, the lower overlay records its abandoned entry and the top
one's spend takes both (`history.go(-n)` via `useBackClose`'s `go`) — 3 new specs; before, one
back press was dead. (4) **Top bar** taller (min 60px, 40px avatar), bottom corners 28px with
`corner-shape: squircle` (progressive; plain round where unsupported) — class `.top-bar`.
(5) **Verified**: every Ledger form (Add Entry, Move Money, Mark Paid, Pay Vendor with bill
ticks, Record Receipt, history range, month view, light mode) with stubbed actions — fixed Add
Entry's silent failure and Record Receipt "saving" a zero; a rainy forecast (route-stubbed
Open-Meteo) draws the rain card, bars, irrigate/spray calls and day toggle; the weather place
lookup resolves "Palia Kalan, Palia, Uttar Pradesh" (it lands ~1s after the sheet opens).
**621 green, build clean, no-undef clean.** Open: a sale with a buyer NAME but no buyer id shows
as a second same-name row in the Buyer Khata (old behaviour).
**14th round — consistency, Team & Roles, Today, Ledger.** (1) **Totals have ONE look**: `StatGrid`
and `SummaryBox` share `TOTAL_LABEL`/`TOTAL_VALUE` (exported from StatGrid) — rounded-2xl tint,
uppercase 10.5px label, extra-bold figure; >4 StatGrid cells wrap to 3 columns. Labour's Monthly
Summary is a StatGrid now. (2) **Edit is a 32px round pencil, top-right of every card** —
`EditButton` exported from RegisterCard (Harvest's card uses it too). (3) **Button labels Title
Case**: `.btn-primary/.btn-secondary/.head-btn/.row-btn/.card-act` get `text-transform:
capitalize` (scoped to classes, NEVER `<button>` — whole cards are buttons) plus literal fixes.
(4) **Drawer**: Help & Support and Log Out are two rows; `go()` navigates with `replace` while
open (a push left a dead back press). (5) **Team & Roles — three real defects**: "Create login"
inserted `user_profiles` itself (RLS refuses; the trigger makes it) and **never wrote a
`farm_memberships` row**, so the picked role went nowhere — now signUp with `full_name` metadata,
restore the admin session, then `addMember()`. **Deactivate/Reactivate could never work** (RLS:
a profile is editable only by its owner) — removed; "No access to this farm" logins get **Add To
Farm**. **View Only said "adds photos"** but media insert needs manager. New `PERMISSIONS`/`can()`
in `lib/teamRoster.js` (3 specs) mirror RLS and draw an **Access** table; member cards show joined
date and what the role does. (6) **Today**: calendar is one BottomSheet — overdue strip (3-tap
Mark Done), crop chips only if >1 crop, month grid, the tapped day's tasks + records; day cards
built by [`lib/dayRecords.js`](frontend/src/lib/dayRecords.js) (icon tile per type, units, ₹,
plots; a multi-plot contract job is ONE row, display only); a weather strip opens WeatherSheet.
**Template task dates moved a day later** — they were built with `toISOString()` (a day early in
India). (7) **WeatherSheet**: location → current → **Rain** (chance, mm, next rain, hourly bars,
irrigate call) → **Wind** (compass, gusts, spray window: daylight, <15 km/h, gusts <25, rain
<40%) → day toggle with that day's hours and details. Helpers in `lib/weather.js` (tested).
(8) **Ledger** (presentation only, same figures): Summary = Cash Balance hero + Cash/Bank tiles +
four dues doors + period StatGrids (net named by `pnlPosition`); Cash Book = pocket tiles, month
groups, signed amounts with running balance; **Overview = five real tables** (Crops, Plots,
Livestock, Labour, Stock) with column heads and totals rows — [`lib/overviewSheet.js`](frontend/src/lib/overviewSheet.js);
Money In/Out = sectioned lists with icon tiles and status pills; P&L = headline + icon sections,
rows Cost · Est. Rev · Actual · Margin (Margin is new: revenue − cost, actual once sold else
expected; totals sum the lines). Grouping moved to [`lib/ledgerView.js`](frontend/src/lib/ledgerView.js).
Nine `toISOString()` → `localIsoDate()`. (9) **Verified in Chromium** (stubbed store via
`window.__uikitStore`, dev only): every save from the livestock/resources detail pages, the
machinery Fuel & Work rows (`machineFuelSource` in Assets.jsx is the injectable loader), 24
back-gesture checks, master tiles. **Fixed**: the bill line grid overflowed 360px; Issue could open
on the previous item; Issue Diesel from a detail page left a dead back entry. **618 green, build
clean, no-undef clean.** Not checked: a real phone's swipe, real Supabase writes, the Ledger forms,
a rainy forecast. After Off farm the livestock detail page stays open showing the last status.
**13th round — corrections and detail pages.** (1) **Masters: he did NOT want masters rendered
inside the drawer** — *"just wanted icons placed outside where masters is written."* So the
tiles (`MasterTiles`, 4 columns, section colours) sit on the drawer ROOT under a "Masters" label,
and a tile opens its **page** `/admin/<slug>` again; Team & Roles opens its panel, Opening balances
its sheet. The in-drawer `master:*` panels and `?panel=master:` are GONE; Field's Add plot is
`/admin?tab=Plots&new=1` again, CreateFarmModal lands on `/admin?tab=Plots`. `MasterBody` stays
exported from Admin, unused by the drawer. (2) **`CardThumb` takes `size`** (px; ≥60 → 16px
radius). Manpower cards 64px, tap a photo → `ImageViewer`, no photo → edit. (3) **Livestock**:
68px photos; tap a card → full-screen detail page ([`livestock/detail.jsx`](frontend/src/pages/livestock/detail.jsx),
z-45, one back trap): big photo, health summary + last visits, details (age from DOB), money tagged
to that animal (a shared feed bill is deliberately NOT counted), flock count history, Off farm at the
foot. **Health** rules in [`lib/livestockHealth.js`](frontend/src/lib/livestockHealth.js) (12 specs):
unwell = sick > on treatment > recovering; the checkup that counts is the latest visit's; Health tab
leads Unwell/Overdue/Due-in-14d boxes → Needs attention → Everyone else → history; flocks are one
record. One copy each of the visit/expense/revenue forms, owned by Livestock.jsx. (4) **Resources**:
68px tiles; `AssetSheet` is a full-screen detail page (Value card with age bar, status switch,
details, machinery Fuel & work from `inventory_issues` + `diesel_logs`, docs; it exports
`DetailPage`/`DetailSection`/`FigureStrip`/`Meter`); inventory items get `ItemPage` (stock bar with
minimum tick, avg/last price, in & out, used-most-on plots, recent purchases/issues, Buy / Issue) and
an Edit item form. Logic: `assetDetail` (resourceValue), `stockLevel`/`itemDetail`/`fuelRows`/
`machineUsage` (resourceLogs, 15 specs). **Fixed: the Edit Machinery form had no Model field but
saved `model`, so every edit wiped it**; the store's state update now carries `model` too.
**Inventory items cannot hold a real photo — `inventory_items` has no photo column** (a migration if
he wants it); `usefulLife` has no form field. (5) **Field head**: farm name over
`farmAreaLabel` ("68 acres · 17 plots", stated area else plots summed); his name is gone.
(6) **Weather**: `useWeather(center)` fetches for the active farm's saved map centre (fallback the
fixed point); the sheet titles "Weather · <farm>" and leads with a location card — Photon
**reverse** lookup (`reversePlace`, **`radius=10` is needed: on a farm the bare lookup returns
nothing**) else the typed location, plus `formatCoords`. (7) Media activity labels capitalised.
**577 green, build clean, no-undef clean; checked at 360px**: drawer tiles, Field head, weather
sheet, Manpower, Media, Livestock list + detail, Resources — zero page errors. Not checked: machinery
fuel rows (Supabase-only data), saving from the detail pages, a real phone's back gesture.
**12th round — masters in the drawer, one viewer, one Livestock page.** His asks: *"master open
inside the left panel only not a separate page … cycles history as a button … redesigned manpower …
pets birds and animals combined into one page … resources purchase/issue history placed better …
harvest reimagined … Help & Support … clicking on plot image should show photo properly … better
photo and video viewer … headings bigger bolder … filters with better icons … headings with their
icons"*. (1) **Masters render inside the drawer**: `MasterBody({tab})` exported from Admin; a tile
sets panel `'master:<slug>'`; back from a master returns to Masters (a second `useBackClose`);
**any route change closes the drawer**; `?panel=master:plots&new=1` is now Field's Add plot door
and CreateFarmModal's landing. `/admin/<slug>` still renders. (2) **Cycles**: standing only, a
**History** button (count) beside the "Standing" head opens past cycles in a sheet. (3) **Manpower**:
icon segmented tabs, StatGrid, every person a `RegisterCard` (initials/photo, rate, Opening/Joined,
Log · Call · Pause · delete). (4) **[`MediaViewer`](frontend/src/components/MediaViewer.jsx)** is the
app's one viewer (z-80, owns its back trap): pinch/double-tap/wheel zoom, pan, swipe, filmstrip,
info toggle, labelled Share/Save + caller actions. Gestures in [`lib/viewerGestures.js`](frontend/src/lib/viewerGestures.js)
(6 specs). `ImageViewer` is now a one-item wrapper (Change/Remove; cropper at z-90); Media uses it
(Delete is a viewer action). **Tapping a plot's cutout opens it large** — `PlotThumb large` letters
corners A–D and prints each side in metres; swipes between drawn plots; Redraw opens step 2.
(5) **Livestock is ONE page** (Resources-style): Animals · Birds · Pets switch with each group's
headline, then that group's List · Health · Revenue · Expenses; `?group=` is the state, `?tab`/
`?animal` deep links and `/livestock/:group` still work; Revenue/Expenses gained search + kind chips.
Drawer row is plain. Logic: [`lib/livestockGroups.js`](frontend/src/lib/livestockGroups.js).
(6) **Resources**: Inventory = Add · On the shelf/Low/Out cards · Purchases and Issues tiles (this
month's ₹) that open their histories; histories have a total box, search, a Period pick, icon chips,
month/day groups. Machinery/Assets: Book value · Bought for · Worn so far. **The logs' funnel panel
is gone** (vendor/item/plot dropdowns → search). Logic: [`lib/resourceLogs.js`](frontend/src/lib/resourceLogs.js).
(7) **Harvest**: StatGrid (Standing/Ready/To collect), stage chips (Ready/Soon/Growing/To sell/Sold),
sections Standing · To sell & collect · Sold with a big figure per card; filter sheet keeps Plot +
Crop; six UTC date defaults → `localIsoDate`. Logic: [`lib/harvestCards.js`](frontend/src/lib/harvestCards.js),
clock still `cycleClock`. **Cane parchi rows not visually checked** (no fixture). (8) **Help &
Support** replaces About: hero, three mail doors, a "How do I…" accordion. (9) **Headings**: Plus
Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`, `.font-display`), 24px extra-bold, a 40px
icon tile from `TITLE_ICONS`. Chips carry icons (`CHIP_ICONS`, or a def's `Icon`/`emoji`);
`FilterSelect` options take an optional 3rd element icon. **547 green, build clean, no-undef clean;
checked at 360px** — masters in the drawer, plot viewer, Cycles, Manpower, Help, Livestock (light),
Harvest, Resources, Media — zero page errors. Assets' add-form `TODAY` is still UTC, as flagged.
**11th round — masters, plot cutouts, tree positions, map key.** His asks: *"masters options open
and placed differently in the left panel … clicking on plot should show tree details properly with
icons and position … reimagined bottom left section which has map markings and 100 m … plots —
proper cutout of the plot with photo on map … better cards for crops and cycles, inventory,
activity, buyers, partners … reduce text … better icons."* (1) **Masters is a drawer PANEL now,
not a dropdown**: `MASTER_SECTIONS` in ProfileMenu, four coloured sections of 3-column icon tiles
(Team & Roles → panel, Opening balances → its sheet, everything else → `/admin/<slug>`).
`?panel=masters` opens it (admin only). Back from Team & Roles returns to the drawer's root, not to
Masters. (2) **Every master page draws its rows with `RegisterCard`**, which gained `stats` (a fused
breakdown strip), `CardThumb tint/icon`, icon-only actions, and an optional figure. **Delete moved
off the cards into the foot of each edit sheet** (`DeleteRow`) for Crops, Inventory and Plots. Plots,
Cycles, Inventory and Partners open with a StatGrid. Inventory and Buyers use QuickFilters
(category chips + search) in place of FilterSelect. Activity is a tile grid: yours first, built-in
tiles with a lock. Buyers have type icons and a Call button. Partners show initials, a total and
their account rows. (3) **Cycles now use `cycleClock`**: the master list read the crop's CURRENT
duration live, which the 21-Oct rule forbids. (4) **Plot cutout:** [`lib/plotThumb.js`](frontend/src/lib/plotThumb.js)
does the Web Mercator maths, the deepest zoom that fits, which Esri tiles cover the frame, the
corners in frame pixels, `plotLayout` (sides, length × width, perimeter in metres) and `scaleBar`.
[`PlotThumb`](frontend/src/components/PlotThumb.jsx) is pure SVG: the neighbourhood dimmed, the
field clipped to its corners, outlined in its crop's colour. No canvas and no map instance. A
plot without corners gets an amber "No boundary" tile and a **Draw boundary** button that opens
step 2 directly. (5) **Plot sheet trees:** `treesOnPlot`/`treePosition` in `lib/fieldSummary.js`
(10 specs with plotThumb, **507 green**) give one row per species with its `treeEmoji`, its count,
and **inside or which edges**. A compass square draws each planted edge in its trees' colour with
their icon on it. (6) **Map key:** MapLibre's `ScaleControl` is gone. `MapKey` is one glass pill
(crop dots + our own scale bar) that grows upward into crops with acres, fallow, trees and the
farm edge; it goes z-30 when open so it covers the crops edge tab. Form text trimmed: the crop
Title Case warning is replaced by `titleCase()` on save, and the residual, emoji and colour
helper lines are deleted. The buyer, plot and inventory forms are shorter too. **Checked at 360px
over `/uikit`** (fixtures gained soil/water, a plot with no corners, system/custom activity types,
three buyers, partners with accounts, Safeda on Plot E1's north and west edges): every master,
the Masters panel, the map key open and closed, the plot sheet dark and light, the crop form —
**zero page errors**.

**10th round — the Field map, rebuilt.** His list: *"teams and roles, opening balances also in
masters … divide the sections into right parts … hi jishnu farms should be removed, z.15.0 thing
should be removed … top right filter option … add plot better button and placement … weather
widget … proper details … clicking on plot … reimagined completely … farm heading … top left
with user name and weather … navbar bigger but icons closer"*, then *"active crops panel
reimagined with more info and divisions"*. (1) **Drawer: Farm setup = one Masters row** in four
sections — Land & crops (Plots, Crops, Cycles) · People (**Team & Roles** › panel, Manpower) ·
Stock & work (Inventory, Activity) · Money (Buyers, Partners, **Opening balances** → its sheet).
A MASTERS_ITEM child is `{section}` | `{panel}` | `{action:'opening'}` | `{group}`. (2) **Field
head, top-left**: farm name over `first name · acres · N at work`, and a weather chip (icon +
temp) that opens [`WeatherSheet`](frontend/src/components/WeatherSheet.jsx) — hero, **farm calls**
(spray? irrigate? heat? frost? — `farmCalls` in `lib/weather.js`), next 24 hours, 8 detail tiles
(humidity, wind + compass + gusts, rain today, UV, water loss ET₀, rain this week, sunrise,
sunset), 7-day rows with a range bar. The Open-Meteo URL now asks for hourly + more daily fields;
`useWeather` returns `hourly`. **The "Hi … · Farm" pill and the `z 15.0` badge are deleted.**
(3) **Right column**: the tools button (44px glass) opens ONE labelled card beside it — Zoom −/+,
Go to a point ›, Plan overlay › (ON badge) — and the coordinate/overlay panels open in that place
with a ‹ back; **Add plot is a 44×52 sage tile "+ Plot" directly under the tools button.** Map
chrome shares `.map-glass` (dark glass in both themes — it sits on a photo). (4) **The plot
sheet is themed** — it hard-coded white text on `var(--c-nav)`, so in LIGHT mode it was blank:
crop tile + name + stage/acres chips, a card per cycle (status pill, progress, Sown / Harvest from),
Spent·Yield·Value tiles with a spent-of-value bar, icon-headed Trees / Livestock / Activity
sections, Photos + (when ready) Harvest buttons. (5) **Active Crops panel** — a full-height
themed panel from a sage edge tab (sprout + count): Cropped / Fallow / Ready tiles, Spent vs
Expected, then **Ready to harvest · Within 30 days · Growing** with a card per crop (acres, plots,
progress, yield/value/margin, plot chips that open the plot sheet), then Fallow plot chips. Logic
in [`lib/fieldSummary.js`](frontend/src/lib/fieldSummary.js) (**7 specs with the weather helpers,
497 green**) — and it fixes a real fault: **a mixed plot used to credit EACH crop with the whole
plot's acres**; a crop's acres are its cycle's. (6) **Nav**: 48px pills, 22px icons, 14px label,
the bar hugs its tabs (`gap-1`, no full width); page tail clearance 76→86px, Field legend 104px.
**`/uikit?screen=field` now exists** (fixture plots got corners near the farm and a fallow Plot K)
— the Field map was never visible to the harness before; live Open-Meteo data loads there.
Checked at 360px: head, tools card, crops panel, plot sheet dark + light, weather sheet, Masters
sections — zero page errors. **Not visually checked: the nav** (`/uikit` renders no App shell).

**9th round — the drawer's setup half, rebuilt; quick filters everywhere.** His asks: *"merge farm
option … with the heading under view profile, should not be a separate page … add farm from
outside … quick filters for livestock, resources and trees … reimagine team & access … proper
totals … better cards, rename it to Team & Roles … opening balance and live reset merge into one
… reduce text"*, then *"fix view profile page as well"*. (1) **The Farm panel is GONE; the farm
switcher under your name is the one home for farms** — it always expands now (even with one
farm): tap a farm to switch, a **pencil** (admin farms) opens [`FarmSheet`](frontend/src/components/FarmSheet.jsx)
(name · location · acres · capex when the column exists; **Delete this farm** at its foot turns it
into the typed `delete <name>` check), **+ Add farm** closes the drawer and opens CreateFarmModal.
`?panel=farm` now opens the drawer with the list expanded. **`ManageFarmsModal.jsx` and
`FarmSettings.jsx` are DELETED** (nothing imported them after this). En route: the old Manage
Farms edit read `farm.location`, which these rows do not carry (`farm_location` does) — **saving
there blanked a farm's location**; FarmSheet reads the right field. (2) **Team & Roles**
([`TeamRoles.jsx`](frontend/src/components/TeamRoles.jsx), logic in
[`lib/teamRoster.js`](frontend/src/lib/teamRoster.js)): StatGrid People/Admins/Managers/View only
(+ "N invited"), AddButton **Invite someone** (sheet → link → Share/Copy), a quiet **Create a login
with password**, role chips, RegisterCard per member (role chip; **Change role** opens a role sheet
with descriptions; **Remove** asks first; you get no actions), **Invited, not joined** cards
(days left · Share · Copy · Revoke) and **Other logins** (user_profiles not on this farm —
Deactivate/Reactivate). It replaces TeamSection + UsersMaster in the drawer; **`/admin/users`
still renders UsersMaster**. Every sheet opened from inside the drawer is **z 70** — the drawer is
61. (3) **Go-live reset left the drawer**: it is the last row of the Opening balances sheet
(amber, "Fold past entries into openings") → `/go-live`. The sheet's rows are one line each with
a tick or icon and where they lead (Ledger/Manpower/Cycles); the forms lost their paragraphs, the
GoLive page lost ~80% of its text (its `defaultMonth` was UTC `toISOString()`, now local). Kept:
the "each rupee once" line on opening stock and the irreversible warning on Go-live, per the text
standard. (4) **Quick filters** — [`QuickFilters`](frontend/src/components/QuickFilters.jsx) over
[`lib/quickFilters.js`](frontend/src/lib/quickFilters.js) (**13 specs with teamRoster, 490 green**):
a search box, an optional FilterSelect beside it (`children`), then chips **with counts taken
before the chip applies**; a chip with nothing under it hides. Inventory (In stock/Low/Out + type),
Machinery & Assets (In use/Spare/Under repair/Sold-scrapped + type), Herd/Birds/Pets (Unwell/
Checkup due/Female/Male), Trees (Fruiting/Timber/Not planted), tree Revenue (Unpaid/Part paid/Paid
+ sale type). (5) **Your profile** is a hero card (photo with camera badge, name, email, your role
here), a details card whose **Save lights only when something changed**, and a "Your farms" list
with your role on each. Build clean, no-undef sweep clean. **Checked at 360px over `/uikit`**
(drawer fixture now stubs members/invites/logins): switcher, FarmSheet + delete step, Team & Roles
top and bottom, invite and role sheets, profile dark + light, Opening balances sheet, Resources,
Machinery, Herd, Trees — **zero page errors**.

**8th round — one card, one tab order, totals everywhere, no subheadings.** His asks: *"trees back
to left panel, solve tree icons … remove subheadings from all pages … fix resources stock value,
book value … give overall figures separately … solve all livestock pages and handle their options
similarly … health, revenue etc arranged properly … same for trees … fix their forms"*, then
*"fix their cards … make them similar"* (Livestock, Trees, Resources) and *"give total on these
pages similarly"*. (1) **`RegisterCard` is now the ONE card for Inventory, Machinery, Assets,
Herd/Birds/Pets and Trees** — new slots `actions[]` (tones primary/warn/danger/neutral),
`onEdit` (pencil by the title), `chips`, `children` (an expanded panel), plus `CardThumb` (44px
photo-or-emoji tile) and `CardChip`. Livestock's `ActionBar`/`HealthPanel` are gone from cards.
(2) **Totals:** page-level `StatGrid` (new — separate tinted cards, the house rule) or a
`SummaryBox` opens every list/tab: Herd value · Birds on the farm · Spent on pets · Health
(visits / checkups due / not healthy) · Revenue/Expenses/Net · Trees on the farm · tree Agreed/
Received/Outstanding · Spent on trees. (3) **Resources figures were wrong, now in
[`lib/resourceValue.js`](frontend/src/lib/resourceValue.js) (10 specs):** "book value" summed
`purchasePrice` once per row (ignored quantity — the add form charges price × qty), counted SOLD
and SCRAPPED items, and never aged. Now book = price × qty, in service only, straight-line over
`usefulLife` from `purchaseDate` (cost stands when either is missing); stock = max(0, stock) × WAC.
**The head shows each register's figure under its tab name and the TOTAL in the corner.**
(4) **Livestock: every page has the same tabs, same order — list · Health · Revenue · Expenses**
(Pets: no Revenue). Health lives ONLY on its tab; a card's Health button opens
`?tab=health&animal=<id>` filtered to that animal (HealthTab is keyed on it). Add Expense opens
`AddExpenseModal` IN PLACE with new `presetType` (+`presetLivestockId`) — no trip to Today.
Explanatory footnotes deleted. (5) **Trees is its own page again** (`/trees`, drawer row between
Livestock and Harvest) with **Trees · Revenue · Expenses** tabs; Expenses = `farm_expenses`
category **`plants` only** (Trees' Maintenance/Other are shared with other types, so they cannot be
told apart). **Per-species icons** from the name, English or Hindi:
[`lib/treeIcon.js`](frontend/src/lib/treeIcon.js) (5 specs) — 🥭 mango, 🍋 lemon, 🌲 safeda/
sheesham…; unknown fruit → 🌳, never a guessed fruit (the 21-Aug lesson). (6) **`PageHeader` no
longer renders a subtitle** (the prop is gone; call sites stripped); its row is `items-center`.
Today's weather became a small `☀ 14°` beside the tools, History an icon-only funnel, and the
title **"Hi, Vipul"** — "Good morning, Vipul" truncated to "V…" at 360px. (7) **Forms:** livestock,
tree and expense forms use `.finput` + `.btn-primary`, and their `TODAY` is `localIsoDate()` (all
three were UTC `toISOString()`). **477 green, build clean, no-undef sweep clean.** Checked at 360px
over `/uikit` (new **Trees** screen; fixtures gained a vet visit, milk revenue, a feed and a
sapling expense): Resources ×2, Herd/Health/Revenue, Birds, Pets (light), Trees/plantings/Revenue/
Expenses, the Trees and Livestock expense forms preset, Log a vet visit, Today, drawer — **zero
page errors**. Known uikit quirk: switching a Livestock tab by tap drops `?screen=` (setParams
rewrites the query) — shoot tabs by URL.

**7th round — five pages folded away, at his "do as you mentioned".** (1) **`/settings` and
`/profile` are gone as pages** — they redirect to `/field?panel=farm|profile`, and ProfileMenu opens
the drawer on any `?panel=profile|farm|team|about` (farm/team admin-only), then drops the param.
`Profile` stays imported in App: it is still the must-complete-your-profile gate. (2) **One New
Cycle form — Harvest's.** Masters → Cycles kept its list, End and "Spent before the app", but its
add button walks to `/harvest?new=1` (Harvest opens the form, clears the param). Lost on purpose:
the master form's **Budget** field — written to `crop_cycles.budget`, read by no screen — and its
manual season pick (Harvest derives it from the sow date). (3) **`Diary.jsx` deleted** — its
Submit called a stub that saved NOTHING. (4) **Reports is the Ledger's first tab, "Overview"**
(`Dashboard embedded`; `/reports`, `/dashboard`, `/owner` → `/ledger?tab=overview`; the Ledger
reads `?tab=`). Its View filter hides there — Overview is whole-cycle by design. Six tabs are a
**3×2 grid**, not a strip. The setup card no longer rides Reports: `CHECKLIST_PAGES` is `/field`
only. (5) ~~Trees as Resources' 4th tab~~ — **REVERSED in the 8th round** at his word; Trees is
its own page and drawer row again. The drawer lost its Reports row. Also: the
Masters → Manpower strip is the segmented control without emoji (fits 360px), 10 more submit
buttons → `.btn-primary`, Harvest's 6 hard-coded navy `#1a2030` field backgrounds removed, and
**light mode's `.rounded-xl` shadow now skips buttons** — it drew every transparent drawer row as a
phantom card. **Checked at 360px in a real Chromium, dark AND light:** Trees + Sales tabs, Ledger
Overview, Livestock, Harvest `?new=1`, every Masters form (Crops, Plots, Inventory, Activity,
Staff, Regular, Advance, Buyer, User), `?panel=` for farm/profile/team. `/uikit` now seeds the tree
store and livestock — Trees and Livestock render there for the first time.

**Earlier (21 Oct) — Record Harvest is never locked, and the window is the CYCLE's.** *"paddy
is all done but there is still some time remaining in harvest window opening."* Two faults.
(1) **Record Harvest was disabled until the window opened**, so a crop that ripened early could
not be recorded at all. It is now always enabled — outlined before the window, filled once open
— and the form shows *"Early harvest · 7 days before the expected window"*, measured on the
harvest DATE entered, not today. No-future-date and weighing-slip checks stand.
(2) **The clock read the crop's CURRENT duration from Admin, not the cycle's own
`expected_harvest_end`.** Paddy had been raised to 150 days after seven cycles were stamped at
122 (sown 15 Jun, own date **15 Oct**), so plots already past their own date read "window opens
in 7 days" — one Admin edit silently moved every standing crop. Both Harvest and Field now use
[`lib/harvestWindow.js`](frontend/src/lib/harvestWindow.js) `cycleClock` (**12 specs, 433
green**): own date when set and after sowing, crop duration only as the fallback. **The crop's
duration is a default for NEW cycles; do not read it live for a standing one.** Knock-on, also
correct: the three Oct-25 cane cycles (own date 15 Jan 27) now open their window mid-Dec, not
early Nov — Log Supply was never gated, so nothing is blocked. Same round: the record form's
"today" is `localIsoDate()` (was UTC `toISOString()`). **Still asked of the owner:** is 150 days
right for paddy? Not visually checked in `/uikit` — the change is a button style and one note.

**Also done (21 Sep, 2nd) — the map's four tool buttons became one, and the field map got an
Add Plot door.** His screenshot with the right-hand stack ringed: *"collapse them into 1 icon
expandable, also i need one add plot button, use the space well."* Zoom in, zoom out, go-to-
coordinates and layers ran a fifth of the way down a phone and hid the field behind them; they
now fold into a single **SlidersHorizontal** button that expands to the same four, and
**collapsing takes their panels with it** — a panel left open with no button behind it reads as
a bug. The sage ring that meant "an overlay is on" moved to the toggle, so that state survives
the fold. **Add Plot is a sage pill directly under the tools button**, at his correction
(*"take add plot UP"* — the first cut put it bottom-right, opposite the legend). It sits **LAST
in that column and that ordering is load-bearing**: the coordinate and overlay panels anchor at
`top-3` and open only while the tools are expanded, so keeping the pill beneath them is what
stops a panel opening on top of it. The column needs `items-end` — flex's default `stretch`
would blow the 36px tool buttons up to the pill's width. **It is a DOOR, not a second
flow:** it navigates to `/admin?tab=Plots&new=1`, and the new `?new=1` opens step 1 on arrival
and clears the param (the `?log=expense` convention — otherwise a reload reopens a form the
user closed). **Admins only**, since only they can write plots. **This reverses the 21 Sep
design answer "no Field-map entry point"** — his own later ask, so the plan doc's table is
history, not the current rule. **The bottom nav lost its end gaps, same round.** *"at navigation bar there is a space in left
side when user clicks over the first nav tab … i dont want that gap."* Cause: `justify-around`
banks **half a gap at each end**, so the active pill floated off the bar's edge whenever the
first or last tab was selected. Now `justify-between` — every spare pixel goes between the
tabs — and `px-1` matches `py-1` so the inset is the same 4px on all four sides. Verified in a
real Chromium by rendering the nav markup against the BUILT css in the scratchpad: the shell
returns `/uikit` **before** the nav renders, so that harness cannot see it. Field itself is
still unverified visually for the same reason — it needs a session.

**Also done (21 Sep, 3rd) — the field map was NOT stuck; Pallia's saved centre had been
overwritten with a deleted farm's.** He created a farm, deleted it, and reported *"my field
screen is still stuck at newly added farm screen … even when i am clicking over pallia farm i
cant move to the farm on map."* The delete had worked — one row, Pallia — but its
`map_state.center` read **`[77.359, 28.293]`, Delhi NCR**, while its own 68 plot corners average
**`[80.4864, 28.5068]`**. The map was flying exactly where it was told, 350km away, by all three
routes that read `map_state` (first load, the on-load flyTo, the farm-switch effect) — which is
why every way in looked equally dead. **Cause: the `moveend` handler captured the position and
wrote it a second later, reading the active farm id WHEN THE TIMER FIRED.** Move the map on
farm B, delete or switch inside that second, and B's coordinates land on whoever is active when
it resolves — and `deleteFarm → refreshFarms` flips `activeFarmId` inside exactly that window.
The saved zoom of **18.0886** is the tell: an arbitrary fractional zoom is a live map view, not
anything a form writes. **Fix: a captured position is bound to the farm it was captured on** —
[`lib/mapState.js`](frontend/src/lib/mapState.js) (**4 specs, 421 green**), the store action
takes a `capturedFarmId` and refuses a mismatch, and the farm-switch effect cancels any pending
save. It **fails safe**: a missing id saves nowhere, because forgetting where the map was is
trivial and writing it to another farm is this. Data restored from the plot corners, recorded in
[`supabase/data-fixes/2026-09-21-pallia-map-centre-restored.md`](supabase/data-fixes/2026-09-21-pallia-map-centre-restored.md).
**The same race can still be reasoned about elsewhere: any debounced write that reads
`activeFarmId` at fire time rather than capture time has this shape.**

**Just done (21 Sep) — Add Plot became two steps, and the map is the whole screen.**
His two screenshots of another farm app: a plain details form, then a full-screen satellite map
with Undo / Clear / GPS and a Save Plot bar — *"i liked how they created plot here."* Designed
and approved last session, built this one against
[`docs/PLAN-add-plot-drawing.md`](docs/PLAN-add-plot-drawing.md) (**now marked BUILT — read it
before changing this flow, the three decisions in it are his**). **Almost none of this was new
machinery**: `MapPicker` has tapped four corners with live acreage, Undo, Clear, GPS and the
neighbours drawn underneath since 18 Sep — it was just rendered at `height={240}` inside a long
scrolling form, so the job was presentation. It gained `height="fill"` and `chrome={false}`
(the parent draws its own hint, readout and buttons); **its 4-corner logic is untouched.**
New [`components/PlotDrawScreen.jsx`](frontend/src/components/PlotDrawScreen.jsx) is step 2 and
takes **pure props** — no store, no session — so it draws in `/uikit?screen=plotdraw`, which is
where it was checked at 360px in a real Chromium.
**The rules are in [`lib/plotDraft.js`](frontend/src/lib/plotDraft.js) (20 specs, 417 green), and
one of them matters more than the rest: a TYPED area is never overwritten by the drawn shape.**
Blank area → the shape fills it; typed area → it stands, and when the shape disagrees by more
than 10% the bar **says so** ("You typed 4.00 acres · this shape is ≈ 5.63") with a *Use 5.63*
button that only fires if he presses it. A finger on a satellite tile is not a survey. The
readout prints the figure that will actually be saved, plus where it came from — *as typed* or
*from the shape* — so the two can never silently differ.
**One deviation from the plan, deliberate: Save is enabled by four corners OR a typed area**,
not by four corners alone. All 17 live plots have boundaries, but a plot without one is savable
today, and renaming such a plot must not demand its corners be invented first. `saveBlock()`
owns that and prints the reason under the disabled button ("2 more corners to go").
**Found and fixed en route, a live defect this flow would have hit on day one:**
`updatePlot` passed the form's raw strings through to Postgres while `addPlot` has always
coerced them. A corner cleared in the UI arrives as `''`, and **Postgres refuses `''::numeric`
outright** — verified against the live DB — so pressing **Clear** while editing a plot and
saving would have failed the whole update with a raw database error in the toast. It now
coerces the nine numeric columns the same way `addPlot` does. Nothing in the live data was
affected: all 17 plots have complete boundaries, which is why this survived unseen.
**Also fixed, seen only because the screen could be looked at: every neighbouring plot printed
its name TWICE.** MapLibre clips a polygon at tile boundaries and labels each piece, and a
field straddling two tiles is the normal case. Names now come from their own point source
(`existing-pts`), one label per plot. The fontstack is `Open Sans Semibold` because that is one
of the two the demotiles glyph server actually serves — **Open Sans Regular 404s**, so do not
"tidy" it. **The 8 coordinate boxes survive**, moved off the main path behind a *Type
coordinates* sheet on step 2; they are how a surveyed figure gets in, and how one corner gets
nudged without redrawing the shape. **Do not remove them again.**

**Just done (18 Sep, 5th) — suggestions while you type, and the coordinate boxes are back.**
*"cant we see suggestion when we type in location? … what is find for, instead there should be
option to enter lat, long or choose from map."* (1) **Suggestions needed a different geocoder, not
a debounce: Nominatim's usage policy FORBIDS autocomplete** and blocks IPs that do it — which is
why the box only looked up on blur. **Photon** (photon.komoot.io) is OSM data, free, no key, built
for type-ahead; verified live, *"gurga"* → *"Gurgaon, Haryana, India"* in <1s. New
[`lib/geocode.js`](frontend/src/lib/geocode.js), **15 specs** on the pure parts — labels skip
blanks and never repeat a part (a city whose name equalled its county printed *"Gurgaon,
Gurgaon"*), coordinates read as **[lng, lat]** and rejected outside the world, and duplicate rows
collapse (**Photon really does return the same Gurgaon twice**). (2) **"Find" is DELETED** — it was
the map's own search doing the Location field's job on the same screen. Both are now
[`PlaceSearch`](frontend/src/components/PlaceSearch.jsx): 350ms debounce, aborts the in-flight
request, arrow keys, and **Enter is swallowed while the list is open** so choosing a place cannot
submit the form and create the farm. `MapPicker` takes `showSearch={false}` where the parent owns
the box. (3) **Latitude/Longitude are BACK — removing them with the old crosshair was my
regression**; a surveyed or handheld-GPS figure beats tapping a tile. They write the same pin, and
the map is **not** flown there automatically (half a longitude is a valid number — it would drag
the map across the world per keystroke), so there is a **"Show … on the map"** button.
**MapPicker's centre-following now keys on `mode`**, which was always the real reason: `corners`
derives its centre from the corners you tap and must not follow; `point` takes it from a
suggestion or that button, so it should. **Nominatim is no longer called anywhere. 397 green.**

**Done (18 Sep, 4th) — the map opened nowhere near the farm.** Three asks, one complaint:
*"we give location lets suppose Gurgaon then the map below should go to gurgaon zoomed in … right
now it is complicated."* (1) **The Location field now moves the map.** Geocoded on **BLUR, never
on change** — Nominatim's policy forbids a lookup per keystroke, and leaving the field is exactly
when you move to the map. The single Nominatim call site is now **`geocodePlace()`**, exported
from MapPicker and used by its own search box too. (2) **Saving a new farm lands on Admin → Plots**
(was `/field?newFarm=1`) — plots are what a new farm needs next, and the plot picker opens on the
centre just chosen, so the steps hand over. (3) **The plot picker falls back to the farm's own
`map_state` centre** when the plot has no corners and there are no neighbours; before this the
first plot of a new farm opened **on the whole of India at z3.6**. MapPicker can now follow its
`center` prop after mount, compared **by VALUE** (it is a fresh array each render — an identity
check would re-fly on every keystroke), and **stops following once any point is placed**: the plot
form derives `center` from the corners you tap, so without that guard the map re-centres under
your finger. The matching hole is closed in the farm form — geocoding a **new** town **clears the
pin**, or the map could never move again after the first tap. **Caught by the no-undef sweep
before it shipped:** the new state was first named `centre`, which the file already used for the
pin. **382 green.**

**Just done (18 Sep, 3rd) — "Pick on Map" could not be dragged.** It never had a map of its
own: it collapsed to a crosshair over whatever page was behind and read `useMapStore`'s centre
on Confirm, which is impossible from Manage Farms — the create form opens *inside*
`ManageFarmsModal`'s full-screen overlay, which **swallowed every drag** — and assumed a map was
behind at all. `CreateFarmModal` now uses [`MapPicker`](frontend/src/components/MapPicker.jsx),
which carries its own satellite map, and ManageFarmsModal **steps aside** rather than wrapping
it in a second scrim. Same round: Admin → Plots got that picker too (superseded 21 Sep by the
full-screen step above), and MapPicker's hardcoded light colours became theme vars so it renders
in the dark Admin form. Converters in [`lib/plotCorners.js`](frontend/src/lib/plotCorners.js)
(**12 specs**) read the 8 columns as a **PREFIX, not a filter**: with A blank and B set,
filtering would slide B into A's slot and silently reshape the plot.

**Just done (18 Sep, 2nd) — every profile-drawer row that opens a window was dead.** The owner:
*"why manage farm isnt working."* **Manage Farms AND About both did nothing at all** — and that
pair is what named the cause: the fault was the shared **back-gesture trap**, not either window.
A drawer row closes the drawer and mounts the modal in ONE React commit, so `dispose()` and
`trapBack()` run with no tick between them; `dispose()` fired `history.back()` **inline** to spend
the drawer's parked entry, and **Chromium resolves a queued traversal against the entry current
when `back()` was CALLED, not when it runs** — so it destroyed the entry the modal had just
pushed and handed the modal a popstate, which the modal read as the user pressing back. It closed
itself the instant it opened. **The old fake browser could not show this** (it pops whatever is
last at *process* time, so the modal survived and the test passed) — reproduced and verified
against a **real Chromium via a throwaway Playwright harness**, which is the method to reach for
when a fake and a phone disagree. Fix: a UI close **parks** its `back()` for a tick, and an
overlay opening in the same commit **inherits that entry and drops the back()** — one entry, one
overlay, no race. `schedule` joins `pushState/getState/back/onPop` as injected plumbing so tests
drive the tick and stay synchronous. Two specs added, one of which **fails on the old code**;
the other guards the opposite direction so the 2 Sep gesture work is not undone. **370 green.**
**Web-only change — the APK loads the live URL, so no reinstall.**

**Also done (18 Sep, 1st) — the `backend/` folder is GONE, and this file finally describes this
app.** 44 Python files (FastAPI routers, SQLAlchemy models) that **never ran once**: nothing
imported them, their dependencies were never installed, the frontend never called them — zero
`axios` imports, no `VITE_API_URL` — and `config.py` built a **SQL Server** connection string
for a database that is Postgres. [`docs/CODEBASE-AUDIT.md`](docs/CODEBASE-AUDIT.md) named this
its **problem #1** on 5 Aug (*"every investigation starts from a false map"*); this is that fix,
and the audit now carries a note saying so. Rewritten to match reality: **§2** (there is no
application server — Postgres views, triggers and RLS *are* the backend; MapLibre not Mapbox,
no shadcn/ui, no Axios), **§3** (the real tree), **§4** (RLS enforces roles, not a service
layer), **§7** (where logic may live — a *view* for any figure two screens must agree on, a
tested `lib/` module for what SQL cannot do, **never a component**), **§8** (there are no API
endpoints), **§9** (what is built, and what was abandoned *with the reason*), **§11** (two env
vars, both public), **§12** (no `requirements.txt`). Swept up with it: the 10 committed `.pyc`
files untracked, `.gitignore`'s dead `backend/` entries removed, and `data/demo.js`'s "comes
from the FastAPI backend" comment corrected. **No app behaviour changed — 368 tests green,
build clean.** The audit's **#2 (one 2,409-line store) and #3 (no ESLint, no CI, no error
boundary) still stand** — #3 is the one that lets a blank page reach the owner.

**Just done (3 Sep, 3rd) — Money Out stopped explaining and started doing.** *"there should be a
pay button only, it will redirect user to the right place — why so much unnecesay explanation?
… such unneccesary details are every where in app, remove such details from everywhere, keep a
standard approch."* Deleted: the four `GROUP_HINTS` sentences, the paragraph under the salary
button, the per-row "Pay in Party Ledger →" link (every row pointed at the same screen), and
the three-line "Spent before the app" paragraph (now one line — *Already settled · not
payable* — answering the only question that card raises, why it has no Pay button). The rule
they described is now **the button**: `PayDoor`, one per group settled elsewhere
(`GROUP_PAY_DOOR`), at the foot of its entries. Also fixed, both real defects he could see: the
card printed the **raw column name `vendor_purchase`** (missing from `CATEGORY_LABELS`), and
**"Purchase from" led every row** — stripped by `cleanDescription`
([`lib/expenseRows.js`](frontend/src/lib/expenseRows.js), 7 specs, **368 green**), because under
a group named Vendor Purchases those words identify nothing and the vendor does. **The expanded
4-column table is now a list** — name leads with a chevron, `date · Bill #x · N items` beneath
(bill/count moved OUT of the description into `row.meta`), amount and status right; on a 360px
phone that table gave the description ~90px and wrapped "New Ankur · Bill #4703" over **five
lines**. `BillLines`/`LabourLines` are blocks, not `<tr>`s, and "1 entries" reads "1 entry".
Verified in a 360px Chromium over a **new `/uikit` Money Out screen** (`ExpensesTab` exported,
pure props like `PnlTab`): vendor leads, tapping it reveals the bill's items, no sideways
scroll, no page errors.
**THE STANDARD, since he asked for one — a line of UI text earns its place only if it says
something the screen cannot show.** Delete it when a button can do the job (redirects), when it
restates the heading above it, or when it explains a rule the layout already implies. **Keep it
in exactly three cases**, all still live and all deliberate: a **sign convention** ("positive =
farm owes them, negative = they owe farm" — remove it and the data goes in wrong), an
**irreversible act** ("after closing, no more supplies can be logged"), and a **non-obvious
gesture** ("tap a day to cycle · Sunday tap marks present"). Audited the rest of the app after
this fix: the remaining long strings are those three classes, wizard steps, empty states and
user-typed notes — the Ledger was the offender.

**Also done (3 Sep, 2nd) — the P&L tab stopped calling a standing crop a LOSS.** His four
points, all shipped. **(1) Order is crops-first:** Crop P&L → Plot-wise P&L → Livestock. *"it is
mainly a farm app, livestock shouldnt be at top."* **(2) The headline was wrong, not just
wordy** — it read **"Net Loss ₹16,27,352"** while every rupee of it sits in cane and paddy that
have not been sold. *"showing Loss as such isnt good or say right."* New
[`lib/pnlHeadline.js`](frontend/src/lib/pnlHeadline.js) (**8 specs, 361 green**): a shortfall is
a **loss only when nothing is left to sell**; while cycles stand it is **"Yet to recover"** in
neutral, not red. `pnlPosition({income, expenses, expectedAhead})` → profit / invested / loss,
`expectedAhead` from `pendingExpected(cropPnl)` (unsold cycles' `expected_revenue`; a sold
cycle is excluded — its money is already income). **This does NOT offset or hide the gap**, the
CLAUDE.md rule stands; it names it correctly. Strip is shorter too: `₹16,27,352 spent · ₹0
earned` over `incl. ₹13,53,366 spent before the app`. **(3) Both revenue columns are named:**
every crop row now shows **Cost · Est. Revenue · Actual Revenue** as headed cells — the old
table appended a grey "est." to one figure and could not fit two. Titles are **"Crop P&L"**
(the "(all plots merged)" is a note beneath) and **"Plot-wise P&L"** (was "Crop Cycles — P&L
(per plot)"). **(4) The cramped 4-column tables are gone:** a row is now name + margin pill
above a **fused `gap-px` breakdown grid** — the house style for a breakdown INSIDE a card. The
label box is a fixed two lines tall so "Actual Revenue" wrapping cannot drop its figure below
its neighbours (it did on the first cut). **Verified in a 360px Chromium** — no cell overflows,
no sideways scroll, no page errors — because **`PnlTab` is now exported and drawn in `/uikit`
(new "P&L" tab)**: it takes pure props, so it needs no session. **Keep it props-only.**

**Also done (3 Sep) — every dropdown in the app is now the app's OWN sheet.** His report, with
a screenshot of the Ledger's View control: *"the drop down opens as a separate window instead of
a simple drop down … same happening at other places as well."* Cause, and it was never a bug in
our code: **Android draws a native `<select>`'s option list itself**, as a system dialog in the
phone's colours — cream over a dark app, uncontrollable by CSS. Offered him native (free, big
touch targets) vs custom (ours to maintain); **he chose custom.**
**The design that made a 57-dropdown sweep safe:** new
[`components/SelectField.jsx`](frontend/src/components/SelectField.jsx) is a **drop-in for
`<select>`** — it takes the SAME `<option>`/`<optgroup>` children and fires the same
`onChange({target:{value}})`, so converting a screen was a one-word tag change and **not one
handler or option list was rewritten**. It reads its rows from those children via pure
[`lib/selectOptions.js`](frontend/src/lib/selectOptions.js) (**10 specs, 353 green**):
optgroup headings kept, `.map()` arrays flattened, `{cond && …}` false-children skipped,
split labels joined (`{a.emoji} {a.label}`), values normalised to STRINGS because that is what a
real select hands back. `FilterSelect` (8 screens) was rewritten onto the same sheet, keeping
its funnel and API and gaining a `title`; the Ledger's two View controls fold in too.
**The back gesture came free** — the list opens in `BottomSheet`, which already traps it; that
is why the sheet, not a hand-rolled popover, is the right shell. **Convention for anything new:
never write a bare `<select>` — use `SelectField`, or `FilterSelect` when it is a filter.**
Verified in a phone-sized Chromium over `/uikit`: **zero native `<select>` elements render
anywhere**, pick applies and closes, back closes the sheet and stays on the page, a real form
field ("Select vendor…") renders at full `.finput` width and opens, no page errors on any tab.
A throwaway ESLint 9 `no-undef` sweep on a copy of `src/` came back clean (its two
`URLSearchParams` hits are my config's missing global, not code).

**Also done (2 Sep, evening) — the phone's back swipe works, and why it never did.** His
report: *"phones backswipe isnt working even though i already asked you to fix this before."*
The 26 Aug fix was real JS but verified only in desktop Chromium, and its premise — "the swipe
reaches a web app as a plain history back" — is **false inside the APK**: Capacitor core has NO
back handling at all (verified in the installed `@capacitor/android` source); that behaviour
lives in the **`@capacitor/app` plugin, which was never installed** (only app-launcher and
status-bar were). So on the phone every swipe fell through to Android and closed the whole app,
while `backTrap.js` waited for a popstate that could never arrive. Fixed:
`@capacitor/app@8.1.1` installed and synced into `frontend/android`, and
[`lib/nativeBack.js`](frontend/src/lib/nativeBack.js) (4 specs, **343 green**; injected env
like backTrap) registered once in `main.jsx` — `canGoBack → history.back()` (popstate fires,
backTrap closes the top overlay, else the router walks back a page), at the root →
`minimizeApp()`, because the plugin's own no-listener default SWALLOWS a root back (a dead
swipe), so the listener is not optional. **The catch, and it reverses the 26 Aug assumption:
this half is NATIVE — it reaches a phone only inside a rebuilt APK, never via a Vercel
deploy.** A fresh debug build with the plugin compiled in sits at
`frontend/android/app/build/outputs/apk/debug/app-debug.apk` (2 Sep); **the owner installs it
once**, then JS changes ride deploys as before. Any future native dep = rebuild + reinstall
again. Gotcha worth keeping: `android/local.properties` (gitignored) must write `sdk.dir` with
FORWARD slashes — Java-properties escaping silently mangles `C:\…` and gradle dies with
"Invalid file path". Build recipe that works on this machine:
`JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew assembleDebug` in
`frontend/android`. Code-reviewed same day (approve, 0 critical/high); its one MEDIUM — the
async listener registration could fail silently — is closed with a logging `.catch` in
`main.jsx` (JS-only, rides Vercel, the built APK stays valid).

**Just done (2 Sep) — the Ledger stopped calling a wage a bill.** He opened Expenses → Staff &
Regular Salary and asked *"really 49k is paid out of 82k salaries?"*, then *"why it isnt showing
status as paid here why?"*. Three faults, all real: the view hardcoded `false as is_paid` on every
salary row ([`0014`](supabase/migrations/0014_salary_accrual.sql)) and `LedgerPage` tested
`key === 'salary'` **before** the flag anyway, so no salary row could ever read Paid; the group's
Paid summed `salary_payments` alone and **ignored `salary_advances` entirely**, hiding **₹29,500**
of real cash (all seven regular labourers are paid by advance, never by a salary payment); and the
figure was clamped with `Math.min` and unfiltered by period while the rows were filtered. Pending
read ₹32,369 when **₹9,469** was owed.
**The design took four rounds to get right, and the reversals matter.** He first asked for the Pay
Salary amount to be *prefilled and uneditable* "so that it always matches calculation". I built
nothing and asked, because his own 31-Aug data used two rules: Harinder got his full ₹10,000 with
his ₹14,346 old debt untouched, Ram Bachan got ₹9,210 — exactly ₹11,000 *minus* his ₹1,790 old
debt. He saw it himself — *"this wont be solved with my idea better wait and plan"* — then named
the real fault: *"we are showing it in expenses as a amount we need to pay while the user record he
may pay different amount."* **So the locked field is dead; do not re-lock it.** A first spec
proposing a declared settlement flag + snapshot columns + a DB function was then **deleted** by his
simplification (*"expense tab should only show the paid and pending and a redirect button"*) — it
is in git at `18da60a` if the reasoning is ever wanted.
**What shipped:** the salary group's rows are **months, not the 17 worker-months** (his ask:
*"even month wise overall breakup will also be good"*) — Aug ₹78,400 → paid ₹72,610 / pending
₹5,790, Sep ₹3,679 wholly pending, header ₹82,079 → **₹72,610 paid / ₹9,469 pending**. No Status
column and no per-row Pay anywhere; **one button at the foot** → `/labour?go=salary` (new deep
link). All of it is arithmetic in [`lib/salaryLedger.js`](frontend/src/lib/salaryLedger.js)
(**28 specs, 322 green**): `settled = clamp(payments + advances, 0, earned)` per worker-month,
summed per month, period-filtered on the same entry date the view uses (`min(month end, today)`).
**Two invariants worth keeping:** `paid + pending === earned` by construction, and **the clamp
lives on the worker-month, never the group** — Deena's ₹4,300 surplus advance must not pay
Vikram's ₹1,650 shortfall. **No migration, no schema change** — `payment_month` was already on
`salary_payments` and simply never read; the store now loads `v_salary_accrual` (the ledger row's
own id is an md5 of worker+month, so it cannot be matched back to a payment).
**Fixed the same day, after he challenged it — THE OPENING BALANCE IS THE THIRD WAY A WAGE GETS
SETTLED.** The first cut compared a month's wage only to that month's cash, so Ram Bachan showed
₹1,790 pending and I told him to record a missing recovery. **Both wrong**, and he caught it:
*"isnt 786 his salary for two days … 786 is deducted from the opening balance hence showing
1004 whats wrong"*. Checked every record he has — opening −₹1,790, Aug earned ₹11,000, paid
₹9,210 tagged Aug, **no advances** → **end-Aug exactly ₹0**, and `v_salary_dues` +₹786 for
September's 2 days. **His wage paid the debt off**; a recovery entry would have credited him
twice (+₹2,576). So `settleWorkerMonth` takes `carriedDebt` and the rule is **asymmetric**: a
negative carried balance (he owes) is settled *out of* the wage; a positive one (the farm owes —
Vikram's pre-app ₹3,080) is a separate liability and must NOT pretend the wage was paid. Each
month needs the balance the previous one left, so it is a chronological **walk per worker**
(`workerMonthSettlements`) and **the walk must cover ALL months before the period filter** — the
`annotatePockets` lesson. Figures now: **Aug ₹75,750 paid / ₹2,650 pending** (only Vikram ₹1,650
+ Ram Naresh ₹1,000 are short), Sep ₹714 / ₹2,965, header **₹76,464 / ₹5,615**. All three wrong
answers (₹32,369, ₹9,469) are pinned as regression tests. A worker who owes the farm overall has
**nothing** pending — Harinder's Sep ₹714 reduces his ₹13,632 debt, it is not a payable.
**Same root cause, second symptom, also fixed: the Salary card's Opening.** It used
`labour_master.opening_balance` EVERY month, so from month two it charged a settled debt again —
Ram Bachan's September card read "Worker owes ₹1,004" while the books said +₹786.
`balanceBeforeMonth` gives his balance at the chosen month's start, so the card now agrees with
`v_salary_dues`; its **Advance column is month-scoped too** (earlier unrecovered advances were
piled in there as well and, now that they sit inside Opening, were being subtracted twice).
`v_salary_accrual` moved into **`loadAll`** for it — a figure that depends on whether the Ledger
was opened first is a bug (the `accounts` lesson of 17 Aug).
**"Paid" means wage settled, not cash handed over:** Ram Bachan's row counts the full ₹11,000
though ₹9,210 left the box. Do not "fix" that to sum `amount_paid` — it breaks the tie to
`earned − pending`. **One latent trap, documented in the lib:** the store fetches `advances` with
`is_recovered = false`. No row carries that flag today (a recovery is a NEGATIVE advance row,
0033, not a flag) so it is a no-op — but if anything ever sets it, advances vanish from these
figures while the khata still counts them. Load them unfiltered that day.
**Also shipped, same round — the Salary tab shows BOTH SIDES and wears TWO COLOURS.** His asks:
*"can at top we show a combined overall what farm owes vs what worker owes with a better
nomenclature?"* and *"right now there are many colors for worker owes and farm owes shouldnt we
just have red and green"*. The one-sided "₹2,30,060 to recover from workers" is replaced by a
two-cell strip — **Farm owes workers ₹13,441 Cr. (7 workers)** · **Workers owe farm ₹2,30,060 Dr.
(9 workers · 2 left)** — from new `khataPosition(dues)` in
[`workerRecovery.js`](frontend/src/lib/workerRecovery.js) (4 specs, **339 green**). **No net
figure, deliberately**: one man's debt cannot pay another man's wage, the same reason the Ledger
clamps per worker-month. "2 no longer working" is there because paused/removed debtors get no card
on that screen (Gambhira ₹13,495 + Deepak ₹8,933), so their debt was invisible. Nomenclature
matches the cards' own "Farm owes"/"Worker owes" and his paper register's CR/DR.
**A UI rule he corrected me on, worth obeying everywhere:** page-level summary boxes are
**separate tinted cards** in a `grid gap-2` — `bg-[hex]/10 border border-[hex]/20 rounded-xl p-3
text-center`, 11px muted label, `text-sm font-bold` figure in the accent — exactly as
`MonthSummaryStrip` on the Attendance tab does. My first cut used the **fused** `gap-px
bg-[var(--c-border)]` block, which is the style for a breakdown grid INSIDE a card (a worker's
Opening/Earned/Advance/Paid), not for boxes at the top of a page. *"why these new pills are
combined why you arent using standar approach in UI"* — don't mix the two again.
**The colour rule, and it is now the only one on that screen: colour means DIRECTION of money.**
`OWES_OUT = #8A9A5B` green (the farm owes it out) · `OWED_BACK = #E24B4A` red (the farm is owed it
back — the figure worth chasing). It replaced five hues (red AND amber for the two directions,
sage for Earned/Paid, amber for Advance, indigo for Recovered). **Opening keeps the direction
colours because it IS a balance**; Earned, Advance, Paid and Recovered are plain amounts and are
now neutral, so a coloured number always answers "which way?". **Red on worker-owes was my call,
not his** — the alternative accounting convention (red for the farm's liability) is one constant
swap away if he prefers it.
**Also found, unresolved, and worth his eye:** two workers carrying large opening debts that were
NOT in the 21 Aug record and accrue nothing (no attendance, no salary rate) —
**Satya Pal Rajvanshi −₹1,32,900** and **Ramj −₹28,700**, ₹1.6L of the ₹2.3L the khata says
workers owe. Deliberate entries or a data-entry problem? Asked twice, not yet answered.

**Also done (1 Sep) — a payment finally says WHICH BILLS it cleared.** His question:
*"lets say we settle 50000 and there was one 50000 bill and two 20k bills and one 10k bill — how
app will know which bill to clear?"* It could not: `vendor_payments` held a vendor and an amount
and nothing else. Now **Pay Vendor lists that party's open items with a checkbox each** (bill no ·
date · what was on it · already paid · outstanding), the ticks add up **beneath the list**, the
amount prefills from them and stays editable, and the modal **says in words** what will happen
before saving — "Clears bill 4703. ₹275 extra recorded on account." Pay less than ticked and it
fills **oldest-first**, leaving the shortfall on the last bill; pay more and the surplus is **on
account**; tick nothing and it behaves exactly as every payment before today did, so nothing that
exists breaks. Migration [`0035`](supabase/migrations/0035_vendor_payment_allocations.sql)
(**applied to the live DB**) adds `vendor_payment_allocations` — `target` is `bill` (bill_id names
the document) · `opening` (the pre-app lump from 0025, settleable but not a bill) · `on_account` —
plus **`record_vendor_payment()`, which writes the cash line, the payment and the breakup in ONE
transaction**. That directly retires the atomicity defect logged below for vendors: adding a third
write to the old two-insert pattern would have made the Harinder-shaped hole likelier, not rarer.
**Nothing about what is owed changed** — a bill's paid is `sum(allocations)` and its status is
derived, never stored; `v_vendor_balances` is untouched, so Balance Due is the same figure before
and after, by construction. Verified on the live DB, both probes rolled back: 3 allocations
written with the cash entry's `reference_id` set, and a breakup that does not add up is refused
("Allocations (24625) must add up to the payment (50000)").
**Same round, at his follow-up ask: the khata leads with what is owed.** *"in khata tab only
unpaid will be shown and paid will go in history below the unpaid entries … when click over the
history will give monthly range."* So a vendor's khata is now **Outstanding** (unpaid + part-paid
bills, opening balance first, status pill and outstanding per row, total at the foot) and beneath
it a **History** fold — settled bills *and* the payments that settled them, narrowed by a from/to
month range. **The old flat and month-wise running-balance tables are DELETED**; History replaces
both, and dropping them was required by his instruction, not incidental. Where the Outstanding
total and Balance Due differ (a purchase entered with no bill, or money paid on account) the
screen **says by how much** rather than printing two figures.
**And the export he asked for:** **⤓ Excel** on the Vendor tab head (every party) and on a single
khata (that party) — sheet 1 "All Vendors" (who is owed what, biggest first), then one sheet per
party in his register's own columns (`S.No · Bill No · Date · Particulars · Amount · Paid ·
Outstanding · Status`, dates as `02.06.26`), an opening-balance row where there is one, and a
TOTAL that **ties to Balance Due** — a tested invariant, and a sheet that cannot tie prints why in
its own margin. Logic is pure and tested in
[`lib/billSettlement.js`](frontend/src/lib/billSettlement.js) (46 specs) and
[`lib/vendorWorkbook.js`](frontend/src/lib/vendorWorkbook.js) (18) — **289 green**.
**The decision worth knowing, and it is reversible:** 85% of Ankur's ₹3,45,580 is the opening
lump with no bills behind it, so **the lump itself is tickable** (spec option B) rather than
re-keying his 18 bills. Entering them later just replaces that one row with eighteen — but
**reconcile first**: his register reads 4703 ₹9,600 · 4725 ₹24,625 · 4850 ₹5,100 plus an
unlabelled ₹21,470, while the app holds 4703 ₹24,625 (08.08) · 4725 ₹5,100 (10.08) · 4850 ₹21,470
(23.08). **Each app bill number is one line off his**, and ₹9,600 is inside the lump. Both sides
total ₹3,45,580, so nothing is lost — but itemising before settling that would make the khata
disagree with his register bill by bill. Full record:
[`docs/SPEC-bill-wise-vendor-settlement.md`](docs/SPEC-bill-wise-vendor-settlement.md).
**One check worth reusing:** `frontend/` still has no ESLint, and the blank-Salary-tab bug was an
undefined identifier a green Vite build could not see. A throwaway ESLint 9 in the scratchpad with
only `no-undef` on a *copy* of `src/` sweeps the whole app in seconds and leaves the repo
untouched — it was clean here. Do that after any edit that rewrites a block of a page.

**Also done (1 Sep, earlier) — a live-DB fix, and a defect it exposed.** His two screenshots:
(1) *"revert these top two entries"* — the 31-Aug salary payments to Chhote lal wife (₹12,987,
which had flipped HER khata to owing the farm) and Vijay Pardeep (₹13, a mis-key). Archived
(`go_live_archive` batch `855d7c5c`, 6th) then deleted, payment + cash line both; earlier
balances untouched by construction (the cash book is a computed view), cash in hand +13,000.
(2) *"paid Harinder yesterday but can't see it in cashbook"* — his ₹10,000 payment row existed
with **no cash line**: `addSalaryPayment` does TWO non-atomic writes and his save was interrupted
between them. The missing line was written by hand exactly as the app would have (the only
orphan; advances swept clean). Record: [`supabase/data-fixes/2026-09-01-revert-two-salary-payments-and-harinder-cash-line.md`](supabase/data-fixes/2026-09-01-revert-two-salary-payments-and-harinder-cash-line.md).
**Known defect, now half fixed: payment + cash line must be ONE db function** (the way
`record_transfer` already is), or an interrupted save keeps splitting the books. **Vendor payments
are done** — `record_vendor_payment` (0035, above). **Salary payments, advances and expense
payments still write two rows in a row** and are the remaining exposure; copy 0035's shape.
Also: `deleteSalaryPayment` exists in the store and
cleans both rows, but NO screen calls it — deleting a mis-keyed payment is a fix the owner has
now needed once.

**Also shipped (31 Aug) — the paper STAFF BALANCE register, extractable from Manpower.**
His photo: a hand-ruled month sheet ("STAFF BALANCE UPTO 01.05.26 TO 31.05.26") — per worker:
OP. BALANCE · WAGES · TOTAL · CASH ADVANCE · CR BALANCE · DR BALANCE, with a TOTAL row. Now a
**⤓ button beside the month picker on Manpower → Salary** downloads exactly that for the picked
month as `staff_balance_YYYY-MM.csv` (columns: S.No, Name, Type, Opening, Wages Earned, Total,
Cash Advance, Salary Paid, Recovered, CR (farm owes), DR (worker owes), TOTAL row; his refinement
after the first extract: **Salary Wages (attendance) and Contractual Work are SEPARATE columns**,
straight from `v_salary_accrual`'s attendance_pay/contract_pay — Total stays OP + salary wages
like the paper sheet, so a recovery shows in its own column and only moves CR/DR, which is why
Deepak reads Total −13,933 but DR 8,933 and both are right). The maths is
pure and tested in [`lib/staffBalance.js`](frontend/src/lib/staffBalance.js) (**7 specs, 223
green**): it folds the SAME khata events as the per-worker statement (`khataEvents` /
`buildWorkerKhata`), so opening-at-month = app opening + everything before the month and the
closing agrees with `v_salary_dues` **by construction**; data comes fresh off `v_salary_accrual`
+ `salary_advances` + `salary_payments`, farm-filtered, roster from `v_salary_dues` (so a worker
who has LEFT still gets his row while anything is outstanding; all-zero rows drop; staff sort
before labour). `monthEnd` is now exported from `workerRecovery.js`. **Not in the CSV,
deliberately, and worth saying if he asks:** his sheet's "2 BHOOSA AMT" column (in-kind straw —
the app has no in-kind concept; today that is booked as an advance or not at all) and the
"OUTSIDE LABOUR" row (outside labour is a headcount on activity logs, not a khata).

**Also shipped (27 Aug) — the Farm Calendar became FOUR TABS with a crop filter on
top.** His refinement, after seeing the first cut live (*"crop filter should go up what you did
is stupid. Overdue, Recorded, Scheduled and Upcoming should be tabs, by default Overdue should
be Opened"*): the calendar panel now leads with a **crop `FilterSelect`** (drawn only when >1
crop has tasks; colours assigned from ALL tasks so a crop keeps its colour while filtered), the
grid beneath, the legend now purely explanatory, then **Overdue · Recorded · Scheduled ·
Upcoming** as tabs. **Overdue opens by default and includes DUE TODAY** — it replaced the day
card's Tasks Due block outright (his instruction reversed the old "the card keeps it" rule), so
one-tap Done lives here and the badge now counts today's pending too. **Tapping any date jumps
to Scheduled** for that date (his words); **Recorded** renders the tapped day's records IN the
panel via the new exported `BundleSections` from [`DayCard.jsx`](frontend/src/pages/today/DayCard.jsx)
(the day card renders the same piece inside its frame) plus an "Open this day in the feed →"
link — note Recorded reads live store slices, so recovered advances on old dates only appear via
that link's full fetch; **Upcoming** runs tomorrow → one month out (`plusOneMonth` clamps 31 Jan
→ end-Feb). Pure logic — `filterByCrop` / `plusOneMonth` / `partitionTasks` — in
[`lib/taskCalendar.js`](frontend/src/lib/taskCalendar.js), **10 new specs (216 green)**.
`DayCard` lost its `tasksDue`/`onMarkDone` props; the Scheduled/Done count pills above the feed
survive. Verified over `/uikit` in a real Chromium: default-Overdue, date-tap→Scheduled, and the
Recorded tab showing 25 Aug's "Issued 8 Urea" + the feed link, no page errors.
**Same day, earlier — three small fixes from one screenshot round.**
(1) **The bottom nav names the tab you are on.** Icon-only was his 21-Aug ask and he changed his
mind — *"earlier had names i guess … i want you to show the name of tab which is selected also
make the floating bottom navigation card smaller"*. The active tab is now an icon + label inside
the filled sage pill, the other three stay bare icons, and the white dot beneath is gone (the
label marks the tab instead). Bar height 52px → **44px** (`h-9`, `py-1`). All four labels are ≤6
chars, so the row fits a 320px phone with room to spare — check that if a fifth tab is ever added.
(2) **The plot sheet's Log Work / Issue Inputs buttons are DELETED** at his ask. Both merely
jumped to another screen; the sheet is for reading the plot. 🎯 Harvest stays (the one act the
plot says is due), and the whole button row now renders only when it does — no empty gap. Do not
resurrect the two in-place modals they replaced: one ignored the picked date, the other bypassed
contract labour. (3) **The bell is a calendar icon** — the panel behind it is a calendar, and a
bell promised notifications the app never sends. **The rest of his calendar ask is NEXT, spec'd
below.**

**Also shipped (27 Aug) — ONE box heads every register and every log.**
His screenshot of Purchase History, with the total, New Bill, a funnel and a download strung
across one row: *"i need this kind of box, remove new bill create a box and Amount Download and
filter inside that box … same thing is there in issue replicate"*, then the Machinery/Assets
summary circled — *"current value/amount is small same in assets"* — and *"check where you can
replicate in other screens"*. New shared
**[`components/SummaryBox.jsx`](frontend/src/components/SummaryBox.jsx)**: small caps label,
the figure big in the screen's accent (`tone`), `meta` facts beneath (a labelled one emphasises
its figure, a bare count stays quiet), and the list's **icon actions INSIDE the box** —
funnel + download, the funnel going solid sage while a filter is on. Now on five surfaces:
Purchase History (sage), Issue History (blue `#4169E1`), and — replacing the thin muted
`registerSummary` line — Inventory stock value, Machinery and Assets book value; **plus Trees**
(his next screenshots, same day: the fruit/🪵 counts were unreadable 10px chips beside the page
title — now a box in the trees tab, total big, the Fruiting/Timber split in SummaryBox's new
`side` slot BESIDE the figure, names only, no emoji — his correction: *"move to side … only name
is enough"*). Same round: **the fruit emoji pair is 🍍🍉 now**, everywhere the old 🍎🍇 pair sat
(Trees options + card placeholder, Ledger's Fruit lease row) — he sent a pineapple-watermelon
fruit sticker as the reference; still a PAIR, because the 21-Aug lesson stands (a single fruit
emoji reads as the wrong fruit on his phone). **New Bill is
GONE from the purchase log** at his word; the add door is "New Purchase" on Current Stock (stock
only arrives on a bill), and `PurchaseLogs` no longer takes `onNewBill`. `registerSummary`
became **`itemsLabel(count)`** (money left that line for the box; tests updated, still 206).
**This does NOT reverse his 25-Aug "one quiet line"** — that was about book value shouting from
every CARD, and cards still lead with quantity; it is the page total that reads clearly now.
**Deliberately not converted, and this is the rule:** SummaryBox is for ONE headline figure, so a
three-peer breakdown stays a grid — Labour's Monthly Summary (staff · regular · contractual) and
Trees → Sales (agreed · received · outstanding) keep theirs, and Media's header counts photos,
not money. Say the word and either becomes a box. The Machinery/Assets category dropdown stays
below the box, per his own 25-Aug rule that one filter is a `FilterSelect`.
Checked over `/uikit` in a real Chromium (all three Resources tabs + both logs, no page errors).

**Also shipped (26 Aug) — two things a hand holding a phone could not do.**
(1) **Media's delete was unusable on a phone.** The bin on each grid tile was `opacity-0
group-hover:opacity-100`, and a phone never hovers — so the only door to deleting a photo was
invisible. It now sits in the **viewer's** top bar beside the ✕ and the "3 / 34" count (admin
only), where every photo app puts it: tap photo → bin → confirm. Deleting the last item closes
the viewer, deleting the one on the end steps back, and `deleteMedia` finally has a try/catch
(a Storage failure used to delete the DB row and say nothing). Tiles now carry no buttons at all.
(2) **The Android back gesture no longer walks off the screen** — full record and the
convention for new overlays in [`docs/HANDOFF-back-gesture.md`](docs/HANDOFF-back-gesture.md).
The swipe reaches a web app as a plain history back, so it used to leave the whole page, taking
any half-filled sheet with it (a manager three fields into Log Activity loses the entry — and
nobody reports that, they just stop logging). An open overlay now **parks one history entry** and
closes itself when that entry is popped: [`lib/backTrap.js`](frontend/src/lib/backTrap.js)
(**7 tests**, browser plumbing injected so it runs under vitest's node env) +
[`hooks/useBackClose.js`](frontend/src/hooks/useBackClose.js). Wired once per shell —
`BottomSheet`, each page's local `Modal`, ImageViewer/Cropper, ProfileMenu, SetupChecklist,
AssetSheet, the farm modals, Admin's ConfirmDialog — plus one call per state for the bespoke
ones (Harvest ×8, Media's capture + viewer, Inventory's drill-down, Labour's khata + payment,
Today's Log Activity + bell, the Ledger's inline sale form, Field's plot sheet). **New overlay?
`useBackClose(onClose)` in its shell** — mounting is opening; pass a flag as the 2nd argument
if it stays mounted; guard with `if (!saving)` where the backdrop already does. Four traps
worth knowing, all test-pinned: the parked entry **copies** `history.state` (react-router
keeps its `idx` there); only the **top** overlay may act on a popstate; a navigation made from
inside an overlay is **never** undone; and a back still in flight from a remount can't close a
fresh overlay. **Deliberately NOT built: back-to-minimise and predictive-back** — they need
`@capacitor/app`, a native dep, so every phone would need a rebuilt APK reinstalled; this half
is pure JS and rides a normal Vercel deploy. **206 tests green.** Verified in a real Chromium
over `/uikit` (below), not just by the build.
**The 25–26 Aug UI pass, as rules rather than a log** (details in git; commits `0150174`…`47718cb`):
**one [`RegisterCard`](frontend/src/components/RegisterCard.jsx) draws every register card** —
Inventory stock and both Assets tabs — and any future register (livestock list, buyers, vendors)
should too; **one filter per screen wears a funnel**: [`FilterSelect`](frontend/src/components/FilterSelect.jsx)
(dropdown) when there is one thing to narrow by, [`FilterSheet`](frontend/src/components/FilterSheet.jsx)
+ `AppliedChips` over pure [`lib/filterSheet.js`](frontend/src/lib/filterSheet.js) (Zomato-style
combined sheet, draft until Apply, chips beneath, **no strip at all when unfiltered**) when there
are several — Media and Harvest use it; the Ledger's own View control is his stated exception.
Every register list opens with [`AddButton`](frontend/src/components/AddButton.jsx), and
[`BottomSheet`](frontend/src/components/BottomSheet.jsx) is the one sheet shell.
**Resources is ONE page head** (Inventory · Machinery · Assets — `Assets` takes a `kind` prop,
`RegisterTab` keyed on it), Inventory's Purchases/Issues are buttons that open log views over
the page, and **stock on the shelf sorts above empty shelves** (stable sort, copies first —
`inventoryMaster` is store state). **Today leads with the weather** (`hooks/useWeather.js` +
`lib/weather.js`, shared with the Field pill), no 👋 and no date line; **History is a filter
beside the bell** ([`HistorySheet`](frontend/src/pages/today/HistorySheet.jsx), the feed becomes
that range instead of Last 7 Days, never both); the bell is a **Farm Calendar** — blue dot on
days with records, "See what happened →" loads that day. Day cards de-noise merged rows
(`shortPlotLabel`, notes deduped, a note that merely echoes its label dropped) and Harvest's
cane and non-cane cards share `CycleClock`/`CycleProgress`/`EstYield`.
**Two rules from his corrections, both cheap to violate again:** when he says "empty space",
**take the space away** — never invent content to fill it (the ProfileMenu drawer narrowed to
`72%/280px`; a first cut that added live counts to every row was rejected outright); and
**anything drawn on a photo, a black viewer or a coloured FAB takes a fixed white**, never
`--c-text`/`--c-sub` (Media's overlays were invisible in light mode).
**The check that found that, and it is worth reusing: a dev-only `/uikit` route**
([`pages/UiKit.jsx`](frontend/src/pages/UiKit.jsx), gated on `import.meta.env.DEV`) renders the
REAL pages over a fake in-memory store — no login, no live data — driven by Playwright from the
scratchpad, never the repo, so Vercel builds are untouched (the `@playwright/mcp --extension`
MCP server cannot work here: no Chrome bridge extension). The harness must re-apply its fixture
on a store subscription — the app's own `loadAll()` runs for the seeded farm, fails, and empties
every slice. It covers Today, Harvest, Resources, Media; adding a screen means adding fixture data.

**Just shipped (21 Aug, latest) — Today lost its Expenses tab.** His ask, with a screenshot
of the two-tab strip: *"i rather want expense to be log expense like log activity not a
separate tab."* Today is a single board again; the day card's action row now carries TWO
buttons — **+ Log Activity** first, **🧾 Log Expense** second, both the same solid green at
his correction (the first cut styled Log Expense as a red outline and he read it as the odd
one out; the date row got `flex-wrap` so they drop to their own line on a narrow phone).
**Then, on his "ok go" — the bell became a TASK CALENDAR.** He'd noticed the bell list and
the card's Tasks Due were the same thing twice and proposed a calendar of upcoming activity
dates coloured by crop, asking my call first. The shipped shape is the recommended hybrid he
approved: the bell's popover now holds a month grid ([`lib/taskCalendar.js`](frontend/src/lib/taskCalendar.js),
17 tests — grid maths, month nav, colour assignment, dot rules; component in
[`TaskCalendar.jsx`](frontend/src/pages/today/TaskCalendar.jsx)), dates dotted per crop, a
missed date collapsing to ONE red dot; tapping a date lists its tasks underneath as the same
`ScheduledCard`s the day card uses, Done included. His follow-up from the live screen: task
dates must read as BOXES like today's cell, not just dots — so a task date now gets a
coloured border + tinted fill (red for missed, first crop's colour otherwise) with the day
number in that colour; the dots stay for multi-crop days; selection deepens the fill.
**Also on his word, same day: the Fields plot panel's two buttons became NAVIGATION.**
"Log Activity" → **"Log Work"**, going to `/labour?go=log-work` (Labour's new deep link:
Attendance tab, Log Work form scrolled into view via `#log-work-form`); "Issue Inputs" →
`/resources` (Inventory → Current Stock, where each item's "→ Issue to Plot" lives). The two
in-place modals they used to open — `LogActivityModal` and `IssueInputModal` at the bottom of
Field.jsx — are **DELETED, and deservedly**: the activity modal silently logged today's date
whatever date was picked, and the issue modal's labour path wrote plain day-rate `logLabour`
rows bypassing the contract-type Log Work system. Do not resurrect them.
**Trees, four screenshot points (21 Aug):** (1) Add-a-tree moved to the TOP of the list —
shipped. (2) "Add tree has no location" — the location was never missing, it lives on the
PLANTING (plot/boundary + sides, migration 0006), one step past the species form he was
looking at; now Add a tree CHAINS into the planting form automatically (`addSpecies` returns
the created row for this). (3) Sapling-purchase expenses: he approved the 🌳 Trees
expense type next turn — BUILT: migration [`0034`](supabase/migrations/0034_trees_expense_category.sql)
added a `plants` category to the check constraint (**applied to the live DB via MCP**), and
Log Expense gained type 🌳 Trees (cats: plants/maintenance/other). (4) Buyer-not-in-list on tree sales:
already handled by design — the Buyer dropdown plus a free-text name (`tree_revenue.
buyer_name`, the deliberate fallback); dues tracked per sale via pending/partial/paid, not in
the party khata. Told him: type the thekedar once; add him to Buyers only if he becomes a
regular.
**Next batch, same day (all four of his asks, shipped):** (1) **PRIMARY COLOUR IS NOW
`#8A9A5B`** (sage/olive) — one sweep replaced `#1D9E75` and its `29,158,117` rgba components
across all 47 frontend files + tailwind config + index.css; there is no colour token, the hex
is literal everywhere, so any future rebrand is another sweep. (2) **Tree species have a
photo slot** exactly like the livestock cards (tap empty → pick+crop → save; tap photo →
viewer with Change/Remove): `tree_species.photo_path` (existed since 0006, unused till now),
`updateSpeciesPhoto` in the tree store, URL derived via `resolveUrl` on map — the emoji is
now only the empty-slot placeholder. (3) 🌳 Trees expense type live (see above). (4) **Log
Expense's Crop/Field type leads with two dashed REDIRECT chips** — "👷 Log Work →"
(`/labour?go=log-work`) and "📦 Buy Inputs →" (`/resources`) — his call: one place to start
booking any spend, routed to the right screen. Audit finding, stated to him: crop_field is
the only type needing redirects (wages → Log Work; input/machine purchases → Resources bill
for vendor khata + stock); feed/vet/saplings/utilities are genuine farm_expenses and stay.
**The bottom nav is a floating icon-only pill** (his reference screenshot): dark olive
rounded-full bar, active tab = filled `#8A9A5B` circle + white dot beneath, labels now
aria-only, Media unread badge kept. His follow-up ("isn't looking nice over white
background") made it TRULY float: the nav is `absolute` over the page (translucent
`rgba(32,37,19,0.92)` + blur + deep shadow), the Field map runs edge-to-edge underneath, and
every page root keeps its tail clear via the `main > * { padding-bottom … !important }` rule
in [`index.css`](frontend/src/index.css) — a page's own bg paints that padding, so there is
no band anywhere. Field's legend climbed above the pill, MapLibre's bottom controls are
offset in the same CSS, and the plot detail sheet went z-50 so it covers the pill instead of
sliding up behind it. Any new bottom-anchored overlay must sit at z-50+. Also at his ask:
the tree "fruit" emoji is now the 🍎🍇 pair everywhere (a single 🍋 read as a mango on his
phone and confused a guava's row).
**"Profile image vanishes after every push" — diagnosed on live data, fixed, restored.** Not
the deploys: `Profile.jsx` uploaded the avatar to Storage instantly but wrote `avatar_url`
only on the form's Save button, so a picked photo LOOKED saved, never persisted, and any hard
reload (which a deploy forces) lost it — his two orphaned upload files sat in `farm-photos/
avatars/` with every `user_profiles.avatar_url` NULL. `pickPhoto` now writes `avatar_url`
immediately on upload (and deletes the replaced file); his latest upload was pointed back at
his row by direct SQL, so his photo is already back without re-uploading. **The day card's Tasks Due block
deliberately SURVIVES** (overdue + today, one-tap Done) — a calendar cannot nag about the
past and Done must stay one tap (design rule #5); do not fold it into the calendar. Crops
have no colour column: `cropColorMap` assigns from an 8-colour palette by alphabetical rank —
deterministic, distinct up to 8 crops; if he ever wants to pick colours, that becomes a
column on `crops` read first. `UpcomingBlock.jsx` is deleted (the calendar replaced it); the
bell badge still counts overdue + tomorrow + next-7-days. **156 tests green.** `Expenses.jsx` kept only the
form, exported as **`AddExpenseModal`** — the list page (summary header, category chips,
delete) is DELETED. Deep links still work: `/today?log=expense` and the old `?tab=expenses`
both open the form (param cleared after), `/expenses` redirects there, and Livestock →
Finance's Add Expense navigates to it. **Known, deliberate loss to flag if he misses it: the
delete-an-expense door.** `deleteFarmExpense` is now called from nowhere — the Ledger's
General Expenses rows show and pay but don't delete. If a mis-entered expense needs removing,
that is the thing to build (a bin on the Ledger row), not a tab revival. Browsing survives
elsewhere by design: day cards per day, Ledger for the full list.

**Also shipped (21 Aug) — the Cash Book's seven account chips became three.** The owner,
shown the seven-chip strip: *"it is not account heavy app mainly for keeping records …
can we combine all bank in one just for cash book and show as a overall figure?"* — his own
framing was the classic two-column cash book, confirmed via two choices: **one combined
🏦 Bank chip** (all six partner accounts summed — the alternative, showing only Vipul's,
would orphan revenue landing in the other five) and **the tab now OPENS ON 💵 Cash in hand**
(day-to-day spending is cash; Move Money tops it up from the bank). Display-only, no
migration: every row keeps its real `account_id` and the small line naming the actual bank;
Admin → Partners, Move Money (still the only place to pick among the six) and the Excel
export are untouched. The one non-obvious bit: `v_cash_book` has no combined-bank running
balance, so [`lib/cashPockets.js`](frontend/src/lib/cashPockets.js) (8 tests) annotates the
FULL cash book with `pocket` + `pocket_running_balance` **before** the period filter in
`LedgerPage` — all-time semantics mirroring `account_running_balance`; fed period rows it
would start a pocket at zero mid-history. Invariant pinned by test: the cash pocket's
running figure equals the view's `account_running_balance` (one cash account, so pocket ≡
account). **139 tests green.** Follow-up same day, his ask: **the Summary card now matches**
— its breakdown shows 💵 Cash in hand + one **🏦 Bank** line (all six summed), tap Bank to
expand the per-account breakup (MAIN pill kept on Vipul's). This **reverses his 17 Aug
"only main account, no partner detail" ruling** — his words, 21 Aug: *"should show Bank and
should be expandable to show breakup of bank accounts"* — do not collapse it back. Move Money
keeps all six banks in its dropdowns (his call: *"keep the choice"*), reordered at his ask so
Vipul's main account leads the list, tagged "· main". **Also 21 Aug, three phone-screenshot
fixes:** (1) the per-card "📋 Assign / Log Task" button and its `LogTaskModal` are DELETED —
his call, Log Work below attendance does the job better; old logs it wrote (no contract type)
still render via the day-rate fallback in `MonthWorkLogs`; (2) full-screen overlays now pad
past the phone's status bar / gesture bar with `env(safe-area-inset-*)` (the pattern App.jsx
already used): ImageCropper's Done sat behind the gesture bar, ImageViewer's pencil/bin sat
under the clock, plus Labour's khata overlay header and Media's capture ✕ / tag form /
gallery nav (its guessed `pt-12` replaced with the exact inset). Also live
in production, seen in his screenshot: **the first
real recovery** — Deepak repaid **₹5,000 cash on 19 Aug** (still owes ₹8,933; workers' total
debt now ₹56,420), which moved cash in hand −16,841 → **−11,841** — the recovery makes the
hole look smaller without fixing the mis-booked rows, so the pre-20-Aug bank question below
still stands.

**Just shipped (20 Aug, 2nd of the day) — recovering money FROM a worker.** *"deepak … has
a negative opening balance and he leaves the job how we gonna recover money from him?"* →
*"make way to recover money from a deactive or active staff or labourer."* Full record in
[`docs/HANDOFF-worker-recovery.md`](docs/HANDOFF-worker-recovery.md). Six workers owe the
farm **₹61,420** (Deena 25,425 · Deepak 13,933 · Gambhira 13,495 · Chote Lal 5,303 ·
Jhingur 2,125 · Harinder 1,139) and there was **no door for that money coming back** — an
advance and a salary payment are both cash going *out*, and `amount > 0` guarded every route
in, so a debt could only grow. Worse, **Remove detached the debt from the person**:
`status='inactive'` hides a man from every screen while `v_salary_dues` (no status filter)
still holds his balance — ₹15,620 already sat behind two *paused* workers the Salary tab
filters out. (Precisely: the Ledger's dues strip clamps negatives with `Math.max(0, …)`, so
the debt never inflated that figure — it just became **invisible**, which is worse. It does
still print in the Excel "Salary Khata" sheet.) **The mechanic is a NEGATIVE
`salary_advances` row.** `balance_due = opening + earned −
advances − paid`, so subtracting a negative advance adds the money back: migration
[`0033`](supabase/migrations/0033_worker_recovery.sql) is four lines (`amount > 0` →
`amount <> 0`), **no view change, no new table — the sign IS the record**. Cash side needed
nothing: `direction:'in'`, `entry_type:'advance_recovery'` (→ the Cash Flow **labour** line,
never income — the farm got its own money back). Verified on the live DB before any UI, both
probes rolled back: Deepak −13,933 → **0**; the full write took Jhingur to 0 and the cash
book 22,564.02 → **24,689.02**. Logic in
[`lib/workerRecovery.js`](frontend/src/lib/workerRecovery.js) (**32 tests**; `SETTLED_TOLERANCE
= 1` because balances carry paise; `monthEnd` from LOCAL parts — `toISOString()` returns
27 Feb). New: **`recordWorkerRecovery`** (takes `name` as an argument — a worker who has left
is not in the store at all), **`workerBalance`**, **`assertWorkerSettled`** guarding both
Remove paths in either direction. UI: **"⬇️ Recover"** appears on a card only when he owes,
prefilled from `v_salary_dues`; a new **"No longer working"** section is the only screen that
can see paused/removed debtors; Admin's Remove asks the balance *before* the confirm and names
the escape hatch (clear the opening balance — **there is no write-off feature, deliberately**).
**Fixed en route, a real contradiction:** the History overlay folded salary payments the wrong
way (paying a man made the farm owe him *more*) and omitted wages earned, so it could never
close on the Ledger's figure. It now folds the same four things `v_salary_dues` does and closes
on `balance_due` **by construction**. **131 tests green.**
**Then, at his ask — a PART recovery had to be visibly possible.** Nothing ever capped the
amount, but the modal prefilled the full outstanding and said nothing, so all-or-nothing was
the only reading. `recoveryOutcome(outstanding, entered)` (5 specs, NaN-guarded) now drives a
live line — *"₹8,933 stays on his khata"* / *"✓ clears his khata"* / *"the farm will owe him
₹X"* — and the toast carries the remainder. Over-recovery stays allowed, just named.
**The prefill is a convenience, never a cap — do not add one.**
**Hotfixed before that — the Salary tab rendered BLANK:** an edit dropped two variables
`LabourSalary` still used; `npm run build` stayed green because **Vite does no
undefined-variable analysis and no test mounts a page component**, and there is no ESLint in
`frontend/`. Until there is, any edit that rewrites a block of a page must be re-read for
identifiers it no longer declares.

**Shipped 20 Aug (1st) — one job, one payment.** The ₹6,520 spraying job (10 Aug, 163 tanks @
₹40) showed as **seven** Ledger payments because its cost splits pro-rata across seven plots.
**The per-plot split STAYS** (the only route to per-plot cost, his own words); only the
*payment* collapses — one line reading ₹6,520 with the job described ("— 7 plots · 163 tanks @
₹40"), breakup behind the chevron via `LabourLines`. Pure and tested in
[`lib/labourGroups.js`](frontend/src/lib/labourGroups.js) (21 specs) on
`(entry_date, description, is_paid)` — a key `v_expense_ledger` already produces, so **no
migration**; paid and unpaid never merge; `wholeShares` hands the rounding residue to the
largest part. `markLabourPaid` → **`markLabourGroupPaid`**: one update, **one** cash entry,
`reference_id` on the group's anchor (`groupAnchorId` = lexicographically first id — **any
future unpay MUST resolve the group the same way** or it reverses one seventh of a payment).
**Pay now asks how the money moved** (`PayExpenseModal`, cash preselected, remembered in
`localStorage`) — the old bare `confirm()` hardcoded cash and had silently drained the cash box
since the six accounts went live. Detail:
[`docs/HANDOFF-labour-payment-grouping.md`](docs/HANDOFF-labour-payment-grouping.md).

**Shipped 19 Aug — Manpower lost a tab.** Logs folded into Attendance: `MonthSummaryStrip`
above the Staff/Labour toggle, the month's entries below as `MonthWorkLogs`. "Today's Work
Logged" was **deleted deliberately** — today is inside the selected month, so both printed the
same rows. Maths in [`lib/labourMonth.js`](frontend/src/lib/labourMonth.js) (20 tests);
`markAttendance` bumps an `attVersion` so Staff Salary cannot sit stale.

**Second/third ship of 17 Aug — the Ledger's FY default is gone, at the owner's explicit
ask, and the filter is TWO dropdowns after he refined it** (*"keep the FY filter with the
Over all Crop filter … one Standing crop beneath date years the other filter should be
month"*). Ledger header, "View:": **dropdown 1** = `Standing Crops · All` (DEFAULT — whole
cycles, no date cut, the Dashboard's lens) with the FY years beneath it; **dropdown 2** =
Month, which drills into the chosen FY (`All months` + Apr…Mar via `fyMonths()`), resets on
year change, and sits disabled under Standing Crops. Mechanically one `fy` value still
threads every tab; its value space grew to `'all' | 'YYYY' | 'YYYY-MM'` — all period logic
in [`lib/period.js`](frontend/src/lib/period.js) (14 tests): `inPeriod`/`periodRange`/
`periodLabel`/`periodSlug`/`fyMonths`, month end-bound `-31` lexical (valid even for Feb —
date strings compare), `currentFY`/`currentMonth` from LOCAL date parts (the old
`toISOString()` UTC off-by-one fixed). **Also at his ask: Expected Revenue on the Summary
tab** — a sixth MetricCard beside Total Income ("At harvest, if crops sell as expected"),
same rows and same rule as the Dashboard (`summarizeCropPnl(cropPnlFY).expected`), and an
Excel Summary row labelled *"(not in P&L)"* so no accountant reads a forecast as income.
**Design call, stated to the owner: "Standing Crops" = whole-cycle all-time, NOT
active-only** — an active-only filter would drop a cycle's cost the day it closes while its
sale revenue stayed in Money In. Today all 15 cycles are standing, identical either way.
**Fourth ship, same day — a MONTH is a transaction lens.** The owner caught July showing
"expense" though the books open 1 Aug (*"everything before aug 1 should be the opening
balance"*). Verified on live DB: **no July transactions exist** — it was Plot H paddy's
₹71,371 opening cost anchored to July by `sow_date` (June likewise: ₹4,01,462, 7 cycles).
Under a month view, whole-cycle figures now report **nowhere**: `cropPnlFY = []` when
`isMonth(fy)`, so opening cost, Expected Revenue and the crop P&L tables all drop out
(a note in the P&L tab says why, or their absence reads as data loss), and months show only
recorded transactions. The stated reason beats the go-live date alone: the owner's sheet
gives period totals ("EXP. 01.06.26 TO 31.07.26"), not month spend — a month attribution
claims precision the data does not have. **FY-level sow_date attribution unchanged**
(cane → 2025-26, paddy → 2026-27; still SETTLED). Consequence, deliberate: an FY's months
do not sum to the FY headline — the FY view's "incl. ₹X spent before the app" label is
exactly the difference.

**The Dashboard reads whole crop cycles, sowing → sale, no FY** (17 Aug, after *"as crop is
sown sometimes 12 month back it is tough to go by financial year"*): Expected ₹54,02,410 ·
Received/Pending (from `sales` paid/unpaid — both ₹0 today, correct) · **Spent on Crops
₹13,53,366** · Net +₹40.49L *"if crops sell as expected"*. All from **`v_crop_pnl`**, the same
rows the Ledger's crop tables render, so the two screens agree **by construction**. Ruled by
the owner: Spent = **crop costs only** (his sheet's frame); salaries/farm expenses stay in the
Ledger. Per-cycle rule (in [`lib/farmOverview.js`](frontend/src/lib/farmOverview.js), 11
tests): active → `max(revenue, expected_revenue)`, so a partly-sold standing crop keeps its
forecast; finished → `revenue`. `expected_revenue` = acres × `crops.yield_per_acre` ×
`price_per_qtl` (+ residuals), owner-editable in Admin → Crops. Nothing on the Dashboard reads
the `crop_cycles.opening_cost` **lump** any more — the itemised breakup supersedes it, so the
0024 drift risk is gone. **Also live from 14 Aug:** the bill-date form fix — Entry Date
read-only beside a required, empty-by-default Bill Date; bills display as `4348 / 19 Jul 26`;
amber "entered …" flag when dates diverge >1 day; helpers in
[`lib/billdates.js`](frontend/src/lib/billdates.js).

**The owner's steer, and it governs what comes next:** *"we are going too accounts heavy and
this is taking a toll on development time and user friendliness."* The app's job is that
**its own numbers never contradict each other** — NOT to reproduce an accountant's FY P&L.
That ambition is dropped. Operational work comes before more accounting depth.

**Prior session's figures, all still live and correct:** cash **₹11,979** · Ankur
**₹2,94,385** · worker openings **−₹55,888** (workers owe the farm) · crop openings
**cane ₹8,80,533 + paddy ₹4,72,833** across 75 rows, 15/15 cycles itemised, pro-rata by acres.

**Settled 14 Aug: the app had stored ENTRY dates as BILL dates.** The picker defaulted to
today and was never changed, so everything typed on 6–7 Aug carried a 7-Aug date while the
real dates sat inside the invoice numbers the owner typed (`4348/19.07.26`). The 6 bills, 14
purchase lines, 67 issues (₹1,12,348) and 2 cash entries were pre-August data in disguise —
archived and deleted (3rd `go_live_archive` batch). Attendance (51 rows, 1–8 Aug) is the only
genuine August data and was asserted untouched. The form fix has shipped.

**Do not undo these — they look like mistakes and are not:**
1. The 6 OPENING-STOCK purchases dated 2026-03-31 are opening statements and STAY.
2. Twelve items now show ZERO stock because their July purchases were deleted. That is
   correct pending the owner's 1-Aug count — do not "restore" them from the archive.
3. The "Small Spray Machine" ₹5,000 (11 Jul) had its `vendor_id` detached: its debt is
   inside Ankur's ₹2,94,385, and leaving the link raised a second payable beside it. That
   was the ₹5,000 gap. The machine stays in the asset register.
4. `FARM STAFF` on the sheet = cook/driver (not crop); `EXP. LABOUR STAFF` = the regular
   labour (crop work). The farm-staff-salary call was reversed, then settled BACK to
   "no entry" with a stated reason — see SETTLED item 2 below. That is now final.
5. `v_salary_dues` reads −₹40,595, not −₹55,888: it adds ₹15,293 of August accrual on top
   of the openings. The openings are what the sheet states.
6. Opening cash still sums from two sources in `cashflow.js`; `tree_sale` still splits on
   the notes prefix; `vitest.config.js` stays separate from `vite.config.js`.
7. **A NEGATIVE `salary_advances.amount` is money recovered FROM a worker, not a data-entry
   error.** `v_salary_dues` subtracts that column, so the sign is what carries the direction —
   do not restore the `amount > 0` check (0033 replaced it with `amount <> 0`) and do not
   `abs()` the column anywhere. Zero is still illegal.
8. The Ledger P&L, Summary, Excel export and Dashboard all now count pre-app opening cost,
   deliberately and labelled. **There is no double count** — verified that
   `v_expense_ledger` has no path to `crop_cycle_opening_costs`, and only `opening_cost` is
   ever added, never `total_cost` (a cycle's input/labour cost is already in the ledger as
   the purchase that supplied it). Do not "clean this up".

**SETTLED — do not reopen these three. Read [the decision doc](docs/DECISION-fy-and-opening-costs.md) first if tempted; two of them have already been answered twice in opposite directions.**
1. **Cane stays in FY 2025-26 — cost follows the crop cycle**, via `sow_date`. All 7 cane
   cycles were sown 15 Oct 25 / 15 Jan 26 / 15 Feb 26, so the whole **₹8,80,532** reports
   against FY 2025-26 and paddy's **₹4,72,834** against 2026-27. Offered an April-onward
   split, the owner said it was too difficult to produce and asked for a recommendation —
   and `crop_cycle_opening_costs` **has no date column** (its only date is the cycle's
   `sow_date`, borrowed by `v_crop_cost_lines`), so there is nowhere to store a split
   without new schema. His own framing backs the rule: *"we are considering crop expense
   since beginning of crop cycle."*
2. **The ₹1,69,166 farm-staff salary gets NO entry. Third and final answer** — and this
   time for a stated reason, not by accident. The app's labour frame begins **1 Aug with
   attendance**, and the pre-Aug salary is already inside the ₹11,979 opening cash; that is
   *why* cash is that figure. Crop cost is scoped per **cycle** (may legitimately predate
   the app); salary per **attendance month** (does not). Two frames — that difference IS
   the answer, not a gap to plug. **Do not build a carrier for it.**
3. **A closed pre-app cycle stays out entirely — both sides.** He reported a **paddy payment
   of ₹1,88,530 received 30.06.26** (a payment date, not a harvest date) and asked whether to
   show it. **No** — he confirmed no dues outstanding, and that crop's *costs* are not in the
   app either, so entering only the revenue would show ₹1.88 L of profit with nothing spent
   to earn it. Standing cycles carry opening cost in and earn revenue in-app; closed ones
   stay out. Had anything still been owed it would have needed a **buyer opening balance** —
   check that first if a similar figure appears. **Expect a large P&L loss** until cane and
   paddy sell: ₹13.5 L of cost against revenue still to come. Correct — do not offset it.
4. **No filing-grade FY report.** The owner's sheet is the source for that, not the app.

**Next, if he wants it — "Save & add another" on the drawing step.** He was told at design
time that adding ten plots in a row means retyping the details each time, and that this is a
small follow-up if it bites. Not built, and not to be built unprompted.

**NEXT, and needs nothing from the owner:** Phase 3 of the fresh-install plan — teach
`go_live_convert` the bill-date standard — then the Books Health check (cash book vs account
balances, bill header vs lines). Trial Balance stays rejected; do not relitigate.

**Done same day, at his ask — the seven HISTORIC cash entries were collapsed too.** He opened
the Cash Book and saw the breakup he had just had fixed (*"still showing as breakup? not a
single entry — and make sure it is only about ledger otherwise the cost should split plot
(crop cycle) wise only"*): the code fix only governs *new* payments. So the 19 Aug rows were
archived (`go_live_archive` batch `dcda331b`, 5th) and merged into one ₹6,519.98 entry on the
**anchor** row — its `reference_id` is the same log `groupAnchorId()` picks, so historic and
future rows key back identically. **The seven `labour_logs` were NOT touched** and must never
be: plot-wise cost is the point of the split. Asserted before/after — cash net −28,819.98
unchanged, 7 cash rows → 1, ₹6,519.98 unchanged, 7 logs still 7. Full record in
[`supabase/data-fixes/2026-08-20-collapse-historic-labour-payment.md`](supabase/data-fixes/2026-08-20-collapse-historic-labour-payment.md).

**Two things need the owner, both found by reading live data:**
1. **CASH IN HAND IS NEGATIVE, ₹−11,841** (opening ₹11,979 less ₹28,820 paid out, plus
   Deepak's ₹5,000 cash recovery of 19 Aug — which masks the hole exactly as predicted). A
   cash box cannot go below zero, so money booked as cash actually left a bank. Cause is known
   and fixed forward — every labour payment before 20 Aug hardcoded `paid_via: 'cash'` — but
   the past rows are still wrong, and the new default Cash chip puts the red figure first on
   the Cash Book. **Ask which pre-20-Aug payments came from a bank before trusting the cash
   figure**; do not "correct" it by guessing.
2. **Is Deepak's salary missing?** His `monthly_salary` AND `daily_base_rate` are both **0**, so
   he accrues nothing and his ₹13,933 can never work itself off against wages even while he is
   employed. Harinder is ₹10,000, Ram Bachan ₹11,000 — his looks simply never entered.

**Still needed from the owner:** his **1-Aug opening stock count**. The **bank balances are
DONE (2026-08-17)** — migration `0031_accounts_partner_link.sql` added `accounts.partner_id`
(his call: linked to the partners master, not one lumped Bank row); the empty `Bank` row was
repurposed as "Punjab & Sind — Vipul Nanda" and five more inserted, each with its partner
link and 1-Aug opening. Total position now **₹51,384** (cash ₹11,979 + bank ₹39,405), every
account matching his sheet to the rupee — details in
[`supabase/data-fixes/2026-08-17-bank-accounts-partner-link.md`](supabase/data-fixes/2026-08-17-bank-accounts-partner-link.md).
The joint UP Gramin account points at Vipul (primary) with "joint" in the name — no join
table for one row. Settled: sheet "PUNEESH" = master "Puneet Nanda". Still open: does partner
**Sai Kiran Nanda** have an account, or was it just not listed?
**Same day, the accounts went live in the UI at his ask** (*"show vipul nanda as main
account … in partners list add the bank detail and amount … when a ganna payment is done
they will get credits"*): (1) the Summary breakdown — *superseded 21 Aug*: it now shows cash
+ one expandable **Bank** line (see "Just shipped" above; his 17 Aug "only main account"
refinement is reversed by his own 21 Aug ask). MAIN = the first bank account, the same pick
`accountFor('bank')` routes transactions through, so badge and behaviour cannot disagree, and
the Excel export keeps listing every account for the accountant;
(2) Admin → Partners shows each partner's linked account with its **live balance**
(new light loader `loadAccountBalances`: accounts + v_cash_book only);
(3) **`markCanePayment` credits the parchi's partner's own account** — session.partner_id →
accounts.partner_id → that account gets the gross IN and any deduction OUT; Vipul's two
accounts resolve to the older (his main); no partner/no account falls back to the main bank
door. Also fixed en route: `loadAll` now loads `accounts`, because until now `accountFor()`
returned null — and the DB trigger parked money in CASH — for anyone marking a cane payment
without first opening the Ledger. Money routing no longer depends on page-visit order. Cash ₹11,979 is *today's* figure, but no cash has moved
since 1 Aug, so it doubles as the opening — unless he paid cash 1–13 Aug without recording it. Also worth his eye: Plot H paddy got ₹71,371 by flat
pro-rata but was sown 16 July, six weeks after the rest, so it is likely overstated; the
**"Sepre machine" ₹2,000 was DELETED 2026-08-14 on his instruction** — archived to
`go_live_archive` first (4th batch); it was another 7-Aug mis-dated entry, so FY 2026-27
Money Out is now ₹15,293 and the P&L headline ₹4,88,127. He also queried the 6 OPENING-STOCK
purchase rows (₹1,21,207.06, 31 Mar): explained and KEPT — they are the only source of
inventory stock, and with `inventory_issues` at zero rows they do not double-count the crop
opening costs (used-up inputs) because this is stock still on the shelf. The ₹100 medicine
expense was deleted with the 7-Aug batch and needs re-entering if genuine. Deferred by
him: **animal and tree opening balances**. Unruled: 18 pre-Aug farm videos (storage files
are NOT archived — irreversible) and 3 pre-Aug `livestock_health_logs`. The duplicate
`Ram Naresh` row is zeroed, not deleted — he deletes it in Admin → Manpower if it is one
person.

**Where opening balances are entered:** avatar → Admin → "Opening balances" — a bottom
sheet, row 1 Cash & bank, row 2 Opening stock. The Field/Dashboard card that used to offer
it auto-hides once cycles and stock exist, so that menu row is the only way in; the owner
could not find it unaided.

**New-farm onboarding gaps (audited, nothing changed):** farm #2 onward skips the Books
step entirely — `CreateFarmModal` never runs `FarmOnboarding`, which only fires at
`farms.length === 0` — so no `go_live_date` and no opening cash; the "Spent before the
app" field renders only when `sowDate < farm_created_at`, making it invisible on a
genuinely new farm; Contract labour has no opening-balance field at all; buyer openings
live only in the dismissible checklist sheet; livestock and tree counts appear in no
checklist. Copy bugs: the labour row says "in Labour" but navigates to Admin → Manpower,
and the party row names "Party Ledger" while the toggle says "Party Khata".

**Blocked on the owner:** the three Balance Sheet numbers (land + plot value, loans against
the farm, what counts as owner capital).

**Flagged, not to be touched unprompted:** the two *add* forms in
[`Assets.jsx`](frontend/src/pages/Assets.jsx#L250) (machinery, asset) still default
`purchaseDate` to today — the **same pattern** the bill form just lost, and `TODAY` there is
still the UTC one. Not changed: the owner asked for the bill form, and an asset is usually
added when acquired. Fix it the same way when he wants it. Payment-mode pickers still disagree
across `Labour.jsx`, `Expenses.jsx`, `livestock/ui.jsx` — but he **has now ruled for the
Ledger's Pay button** (cash default, cash/bank only, remembered): match that shape when the
others are touched, and do not add an account picker there — choosing among the six accounts
lives in Move Money. **Labour.jsx's picker was deliberately left at cash/UPI/bank** when
Recover joined it on 20 Aug: its three modals share one picker, money genuinely arrives by
UPI, and splitting one of the three would make that screen disagree with itself.
**No write-off feature exists, on purpose** — a worker who absconds owing money can only be
cleared by editing his opening balance in Admin. If the owner ever wants the receivable to
stop showing, that is the thing to build (bad debt to expense, one line with a reason).
(The former flags here — Dashboard's lump `opening_cost` sum, the cane-only Net Position,
and the Dashboard-all-time vs Ledger-FY mismatch — were all retired by the 17 Aug farm-wide
Dashboard: it reads `v_crop_pnl` like the Ledger, and its whole-cycle scope is now the
labelled design, not an accident.) Dashboard and Ledger now share the same default lens:
whole cycles, no date cut. The Ledger alone can narrow to an FY or a month via its View
control; the Dashboard deliberately cannot.

---

## 0. Development Rules

- **After every code change, always commit and push to GitHub** (`git add` → `git commit` → `git push origin master`). Vercel deploys automatically on every push. Never leave changes uncommitted.
- **Rewrite the "Where we left off" section above in the same commit.** Replace it, never append — it is a snapshot of the present, not a history. Keep it about its current length; it costs context on every single session, so earn every line. Long reasoning belongs in a `docs/HANDOFF-*.md` that it links to.
- **Git identity** — always use `git config user.name "dpakkaushik"` and `git config user.email "palliaclaudeai@gmail.com"` before committing if not already set.

---

## 1. Project Vision

A farm management system for **medium-sized farm owners (50–100 acres)** who do not live on the farm but want real-time visibility into all farm operations remotely.

**The core problem:** Farm operations are managed through phone calls and paper registers. Owners lack visibility into activities, inventory usage, crop performance, and profitability.

**Long-term vision:** Evolve into a commercial SaaS product supporting multiple farms per owner.

---

## 2. Tech Stack

> **This section used to describe a Python FastAPI backend the app never ran.**
> A `backend/` folder sat in the repo for months holding FastAPI routers and
> SQLAlchemy models. Nothing imported it, its dependencies were never installed,
> and the frontend never called it — not one `axios` import, no `VITE_API_URL`.
> It was deleted on 2026-09-18. The stack table had drifted the same way §6 warns
> the schema did: it named **Mapbox**, **shadcn/ui** and **Axios**, none of which
> this app uses.
>
> What follows is what actually runs.

### There is no application server

The React app talks to **Supabase directly** via `@supabase/supabase-js`. Access
control and the money rules are enforced by **Postgres itself** — RLS policies,
views and triggers (§6). That is the entire backend.

Which is why **[`supabase/migrations/`](supabase/migrations/) is the most important
directory in the repo.** A migration here is not a schema chore, it is a deployment
of backend logic. There are 40, numbered and idempotent, applied in order.

### Frontend

| Layer | Technology |
|---|---|
| Framework | **React 18** + **Vite** |
| Styling | **Tailwind CSS** — hand-rolled components; there is **no shadcn/ui** |
| Map | **MapLibre GL JS** + free demo tiles — **no Mapbox, and no map token** |
| State | **Zustand** — `src/store/`, with `index.js` the main store |
| Data access | **`@supabase/supabase-js`** (`src/lib/supabase.js`) — there is **no Axios** |
| Charts | **Recharts** |
| Excel export | **SheetJS** (`xlsx`) |
| Android | **Capacitor** — wraps this same build; `frontend/capacitor.config.json` |
| Testing | **vitest** — `npm test` in `frontend/`, specs in `src/**/__tests__/`. Config is `vitest.config.js`, kept deliberately separate from `vite.config.js` so a test setting can never break a Vercel deploy. |

### Where the logic lives

| Kind | Where |
|---|---|
| Pure, tested calculation | `frontend/src/lib/*.js` — 23 modules, specs beside them in `lib/__tests__/` |
| Loading and mutations | `frontend/src/store/index.js` (Zustand) |
| Derived money figures | Postgres **views** — `v_crop_pnl`, `v_expense_ledger`, `v_cash_book`, `v_salary_dues` |
| Invariants | Postgres **triggers** and **RLS**, in the migrations |

**The rule that follows:** anything that must never disagree with itself belongs in
a view, or in a `lib/` module with tests — never in a component. This is why the
Dashboard and the Ledger agree by construction: both read `v_crop_pnl`.

### Infrastructure

| Layer | Technology |
|---|---|
| Database | **Supabase** (PostgreSQL 15) — schema, RLS, views, triggers |
| File Storage | **Supabase Storage** (buckets listed in §6) |
| Frontend Hosting | **Vercel** — deploys automatically on every push to `master` |
| Android | **Capacitor** — built locally, no store listing |

There is no Railway, no Redis, no Celery, no queue. **Nothing in this app runs on a
schedule** — there is no server to run it on. Any feature that needs to happen
without someone opening the app (§7.3's alert engine, for example) does not exist
and cannot, as the app is built today.

---

## 3. Project Structure

There are three top-level directories. `frontend/` is the app, `supabase/` is the
backend, `docs/` is the reasoning behind both.

```
farm-app/
│
├── CLAUDE.md                       # this file — the snapshot at the top is read every session
├── docs/                           # HANDOFF-*.md (long reasoning), SPEC-*.md, DECISION-*.md
│
├── supabase/                       # ← the backend
│   ├── migrations/                 # 40 numbered idempotent .sql files: schema, RLS, views, triggers
│   └── data-fixes/                 # one .md per live-data repair, with before/after figures
│
└── frontend/
    ├── src/
    │   ├── main.jsx                # mounts React; registers the Android back handler
    │   ├── App.jsx                 # routes + the floating bottom nav
    │   ├── index.css               # Tailwind layers + the bottom-nav padding rule
    │   │
    │   ├── pages/                  # one file per screen
    │   │   ├── Today.jsx           # the day card — the manager's home screen
    │   │   ├── Field.jsx           # MapLibre plot map
    │   │   ├── Dashboard.jsx       # whole-cycle overview — drawn as the Ledger's Overview tab
    │   │   ├── LedgerPage.jsx      # the money screen — the largest file in the app
    │   │   ├── Labour.jsx          # attendance, Log Work, salary khata
    │   │   ├── Harvest.jsx  Inventory.jsx  Trees.jsx  Livestock.jsx  Assets.jsx
    │   │   ├── Admin.jsx  Media.jsx  Expenses.jsx  ResourcesPage.jsx
    │   │   ├── UiKit.jsx           # /uikit — visual check page for the shared components
    │   │   └── today/  ledger/  livestock/  assets/     # per-screen parts
    │   │
    │   ├── lib/                    # pure logic + __tests__/  ← calculation goes HERE
    │   ├── store/                  # Zustand — index.js (main), auth.js, trees.js, theme.js
    │   ├── components/             # shared UI — SummaryBox, RegisterCard, FilterSheet, …
    │   ├── hooks/                  # useBackClose, useWeather
    │   └── api/client.js           # thin Supabase query helpers (Field and Diary use it)
    │
    ├── android/                    # Capacitor Android project (generated)
    ├── capacitor.config.json
    ├── vite.config.js
    └── vitest.config.js            # separate from vite.config.js on purpose — see §2
```

---

## 4. User Roles

| Feature | Farm Manager | Farm Owner |
|---|---|---|
| Submit daily diary | ✅ | ❌ |
| Log activities | ✅ | ❌ |
| Issue inventory | ✅ | ❌ |
| Record harvest | ✅ | ❌ |
| Record sales | ✅ | ❌ |
| Log crop health | ✅ | ❌ |
| View dashboard | ✅ | ✅ |
| View field map | ✅ | ✅ |
| View P&L reports | ✅ | ✅ |
| Receive alerts | ✅ | ✅ |
| Manage crop templates | ✅ | ❌ |
| Farm settings | ❌ | ✅ |

Roles are enforced by **Postgres RLS**, through the `is_farm_member()` and
`has_farm_role()` helpers reading the Supabase Auth JWT (§6). There is no service
layer to enforce them in — hiding a button in React hides nothing from the anon key.

---

## 5. App UI — Screen Design

### Navigation
Two main screens accessible via **tabs at the top**:
- `Field` tab — map-first view of the farm
- `Dashboard` tab — owner's morning briefing

### 5.1 Field View (default screen)

**What it shows:**
- Full satellite map of the farm — **MapLibre GL** over Esri World Imagery raster
  tiles, with an Esri labels layer above it (no Mapbox, no token, no bill)
- Translucent colored polygon overlays for each plot
- Plot label on each polygon: plot name, crop, status pill
- Color coding by crop health status:
  - 🟢 Green (`rgba(29,158,117,0.55)`) — Healthy
  - 🟡 Amber (`rgba(186,117,23,0.55)`) — Harvest soon
  - 🔴 Red (`rgba(226,75,74,0.5)`) — Concern / issue
  - ⬜ Gray (`rgba(136,135,128,0.35)`) — Fallow / inactive
- Map legend bottom-left (always visible)
- Farm name + total acreage top-left overlay
- Zoom controls top-right

**On plot tap:**
- Detail panel slides up from bottom
- Shows: crop progress bar, size, season cost, last activity, days to harvest
- Three action buttons: Activity Log, Inputs Used, Full Details

### 5.2 Dashboard View

**Sections (top to bottom):**

1. **Greeting + date** — "Good morning, [Owner Name]"
2. **Alert banner** — highlighted strip if any alerts exist
3. **4 metric cards** — Active plots, Season spend, Expected revenue, Manager last logged
4. **Plot overview card** — list of all plots with health status pills
5. **Alerts card** — detailed alert list with icons
6. **Yesterday's farm diary** — what manager logged, tomorrow's plan
7. **Inventory status** — items with stock levels, red if low
8. **Upcoming harvests** — timeline of harvest dates

### 5.3 Manager Daily Diary Screen

Simple mobile-first form. Manager fills every evening in 5–7 minutes:
- Which plots were worked on (multi-select)
- Activity type per plot (irrigation / weeding / spraying / fertilizer / other)
- Worker count + hours
- Any inputs used (select from inventory, enter quantity — auto-deducts stock)
- Crop health observation (Good / Average / Concern) + optional photo
- Free text notes
- Tomorrow's plan
- Submit button

### 5.4 Design System

- **Font:** System sans-serif, clean
- **Primary color:** `#8A9A5B` (sage/olive — owner's pick, 21 Aug; replaced the original `#1D9E75` teal everywhere in one sweep)
- **Danger:** `#E24B4A`
- **Warning:** `#BA7517`
- **Cards:** White background, `border-radius: 12px`, `0.5px border`
- **Status pills:** Rounded, color-coded, 10-12px font
- **Mobile first** — manager uses on phone in the field
- **Offline support planned** — service worker for diary submission queue

---

## 6. Database Schema

> **The source of truth is [`supabase/migrations/`](supabase/migrations/), not this file.**
>
> This section used to contain a hand-written copy of the schema. It drifted badly —
> it described 14 tables when the database had 43, and named tables (`activities`,
> `harvests`, `crop_templates`) that do not exist. Anyone reading it built a mental
> model of a database that wasn't there, which is a real source of bugs.
>
> So this section no longer lists columns. It records the **conventions** that every
> table follows, which is the part that stays true. For the actual DDL, read the
> migration files, or query the live database.

### The two rules every table follows

**1. Every table carries `farm_id`.** This app is multi-tenant — one Supabase project
holds several farms. Scoping is by column, not by database. The only two exceptions
are `farms` (its own `id` *is* the farm id) and `user_profiles` (keyed by user).

**2. RLS is on, with the same four policies, everywhere.** They key off `farm_id`
via two helper functions:

| Operation | Policy |
|---|---|
| `SELECT` | `is_farm_member(farm_id)` |
| `INSERT` | `has_farm_role(farm_id, 'manager')` |
| `UPDATE` | `has_farm_role(farm_id, 'manager')` |
| `DELETE` | `has_farm_role(farm_id, 'admin')` |

RLS is what actually enforces tenant separation. The frontend also filters by
`farm_id` (see `getFarmId()` in `store/index.js`), but that is defence in depth —
**never rely on the client filter alone.** A new table without RLS is exposed to the
`anon` role, whose key ships in the frontend bundle and is readable by anyone.

### Tables, by domain

Names only — for columns, read the migrations or query the database.

| Domain | Tables |
|---|---|
| Tenancy | `farms`, `farm_memberships`, `farm_invitations`, `user_profiles` |
| Land & crops | `plots`, `crops`, `crop_cycles`, `crop_activity_templates`, `activity_logs`, `activity_types`, `crop_health_logs`, `crop_residuals` |
| Inventory | `inventory_items`, `inventory_purchases`, `inventory_issues`, `inventory_bills` |
| Labour | `labour_master`, `labour_activity_rates`, `labour_logs`, `attendance`, `work_types`, `public_holidays`, `salary_advances`, `salary_payments` |
| Livestock | `livestock_master`, `livestock_health_logs`, `livestock_count_logs`, `livestock_revenue` |
| Assets | `machinery_master`, `farm_assets`, `diesel_logs` |
| Money | `sales`, `buyers`, `vendors`, `vendor_payments`, `partners`, `farm_expenses`, `expense_payments`, `owner_cash_entries` |
| Harvest | `harvest_sessions` |
| Cross-cutting | `media_files`, `alerts`, `daily_diary` |

### Storage

Files (photos, bills, receipts) go to **Supabase Storage**; the database stores only
the path. One `media_files` table serves every entity polymorphically via
`entity_type` + `entity_id`. Never store file bytes in the database.

Buckets: `farm-photos`, `inventory-docs`, `harvest-docs`, `sales-docs`, `diary-media`.

### Changing the schema

**Never hand-edit the schema in the Supabase dashboard.** Every change belongs in a
numbered, idempotent migration in `supabase/migrations/`. See
[`supabase/README.md`](supabase/README.md) — it explains why, with the list of bugs
the dashboard-only approach actually cost us.

If a migration adds a table, it must also enable RLS and add the four policies above.

---

## 7. Core Business Logic

> This section used to hold four Python service modules — `crop_service.py`,
> `cost_service.py`, `alert_service.py`, `storage_service.py` — with full function
> bodies. **None of them ever existed.** They belonged to the FastAPI backend
> deleted on 2026-09-18 (§2). They were wrong about the domain too: they computed
> P&L from a `harvests` table and generated rows into an `activities` table, and
> **neither table exists** (§6).
>
> What follows is where the logic actually lives, and the rule for adding more.

### The three places logic may live

**1. A Postgres view — for any figure two screens must agree on.**

`v_crop_pnl`, `v_expense_ledger`, `v_cash_book`, `v_salary_dues`. The Dashboard and
the Ledger cannot contradict each other on crop profit because both read
`v_crop_pnl` — the agreement is structural, not maintained by hand. A figure
computed separately in two components will drift, and has, more than once.

**2. A `lib/` module with tests — for calculation the database cannot do.**

`frontend/src/lib/*.js`, 23 modules, specs beside them in `lib/__tests__/`. Pure
functions: data in, data out, no Supabase call, no React. The ones carrying real
rules:

| Module | The rule it owns |
|---|---|
| `period.js` | what an FY or a month means; `'all' \| 'YYYY' \| 'YYYY-MM'` |
| `labourGroups.js` | one job is one payment; the per-plot split is for cost only |
| `workerRecovery.js` | a negative `salary_advances` row is money recovered |
| `cashPockets.js` | cash vs bank, annotated all-time *before* any period filter |
| `billSettlement.js` | which bills a vendor payment cleared |
| `salaryLedger.js` | month-wise paid vs pending |
| `farmOverview.js` | per-cycle expected vs received |

**3. A Postgres trigger — for an invariant that must hold whoever writes.**

In the migrations: ledger entries, opening-figure guards, cycle auto-assignment.

### Where logic must not live

**Not in a component.** A figure computed inline in a `.jsx` has no test and no
second reader, so nothing catches it when the other screen showing that same number
changes. When a component needs a calculation, the calculation moves to `lib/` and
the component calls it.

### Two hazards proven here in practice

- **There is no ESLint in `frontend/`, and Vite does no undefined-variable
  analysis.** `npm run build` stayed green while the Salary tab rendered blank: an
  edit had dropped two variables the page still used, and no test mounts a page
  component. **Any edit that rewrites a block of a page must be re-read for
  identifiers it no longer declares.**
- **Build dates from LOCAL parts, never `toISOString()`.** That call returns the
  previous day for Indian evening timestamps. It has caused a real off-by-one in FY
  detection and again in month-end — `monthEnd` in `workerRecovery.js` exists
  because of it.

### Nothing runs on a schedule

The old §7.3 described a Celery alert engine firing at 6 AM. There is no server, so
there is no 6 AM. **Every figure in this app is computed when someone opens a
screen.** Proactive alerts (§10.6) stay an aspiration; the route that would not
require adding an application server is Supabase `pg_cron` calling a database
function.

---

## 8. Data Access — there are no API endpoints

> This section used to list some 35 REST endpoints across nine FastAPI routers.
> **None were ever served.** The app has no HTTP API of its own and no base URL —
> `VITE_API_URL` appears in no source file.

Every read and write goes through `@supabase/supabase-js` straight to Postgres,
with **RLS deciding what the caller may see** (§6). The anon key ships inside the
frontend bundle and is public; it is RLS, not the key, that separates tenants.

```js
// the shape of every call in this app
const { data, error } = await supabase
  .from('crop_cycles')
  .select('*, crops(name), plots(name)')   // FK embeds, not SQL joins
  .eq('farm_id', getFarmId())              // defence in depth — RLS enforces it anyway
```

| What you want | Where it is |
|---|---|
| Loading and mutations | `frontend/src/store/index.js` — `loadAll()` and the action functions |
| A few plot / crop reads | `frontend/src/api/client.js` (Field and Diary only) |
| Derived money figures | `select` from a `v_*` view — never recomputed client-side |
| File upload | `supabase.storage.from(bucket)`, path recorded in `media_files` (§6) |

**`getFarmId()` in `store/index.js` scopes queries client-side. That is defence in
depth, never the enforcement.** A new table without RLS is readable by anyone
holding the anon key — which is everyone.

---

## 9. Features — What Is Built

> This was six phases of checkboxes, **not one of which was ever ticked**, across
> a year in which most of them shipped. It is now a statement of what exists.
> For what changed last and what is in flight, read the snapshot at the top of
> this file — that is the live status, and this is not.

**Shipped, in daily use:** auth with farm roles and invitations · farm and plot CRUD ·
the MapLibre plot map · crop cycles with template-generated activities · the manager's
day card and task calendar · inventory master, bills, purchases and issue-to-plot ·
file upload to Supabase Storage · the owner Dashboard · crop health logs · harvest
sessions · sales · per-cycle P&L · the Ledger (cash book, vendor and salary khatas,
Excel export) · attendance, Log Work and worker recovery · livestock · trees · assets ·
multi-farm with RLS · new-farm onboarding · an Android build via Capacitor.

**Abandoned, with the reason — do not revive without reading it:**

| Was planned | What happened |
|---|---|
| FastAPI backend, SQLAlchemy, Alembic | **Never ran.** Deleted 2026-09-18 — §2 |
| Celery alert engine at 6 AM | **Cannot work as built** — there is no server (§7) |
| WhatsApp alerts via Twilio | Not built; needs that same missing runner |
| PDF reports via WeasyPrint | Superseded by **Excel export** (SheetJS) — what the owner's accountant actually asked for |
| Mapbox + a map token | Replaced by **MapLibre** on free tiles — no token, no bill |

**Not built:** season-over-season comparison · yield benchmarking · cost per quintal ·
an AI agent over farm data · subscription billing · Hindi UI · offline diary with sync.

**What comes next is governed by the owner's steer** (quoted in the snapshot):
*"we are going too accounts heavy."* Operational work before more accounting depth.

---

## 10. Key Design Decisions

1. **The database is the backend** — React talks to Postgres through Supabase. Rules live in views, triggers and RLS, with tested `lib/` modules for what SQL cannot do (§2, §7). There is no application server. Adding one is a large decision to be argued on its merits, not a detail to slip in. *(This item used to read "Python everywhere possible". It was aspiration, never fact — no Python ever ran here.)*
2. **Seed issue is the trigger** — crop cycle, activities, and cost tracking all start when seeds are issued from inventory. Nothing starts before that.
3. **Media is polymorphic** — one `media_files` table handles all documents and photos. Never store files in the database.
4. **Costs are derived, not entered** — P&L is always calculated from actual inventory issues + labor logged. No manual cost entry.
5. **Manager UI must be ≤3 taps** — if logging something takes more than 3 taps, redesign it. Manager compliance is everything.
6. **Alerts are proactive** — the owner should never have to check. The app tells him when something needs attention.
7. **WhatsApp over email** — Indian farm owners check WhatsApp, not email. All critical alerts go to WhatsApp.
8. **GeoJSON for plots** — `geo_polygon` is `jsonb`, rendered as MapLibre polygon layers. **Area is not computed from it:** `plots.area_acres` is a stored, entered figure, and it is what every money view multiplies by. Editing a boundary does not change a cost.
9. **Row Level Security is the only enforcement** — RLS decides what a caller sees. The `getFarmId()` filter in the client is defence in depth and nothing more; the anon key is public (§6, §8).
10. **Offline first (Phase 6)** — diary submissions queued locally if no internet, synced when connection returns.

---

## 11. Environment Variables

**There are two, and they are both public.**

```bash
# frontend/.env — the only .env in the repo
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=...     # ships inside the bundle; RLS is what protects the data
```

Read in exactly one place, [`src/lib/supabase.js`](frontend/src/lib/supabase.js).
Vercel holds the same two for deploys.

**A service-role key must never appear here.** It bypasses RLS, and anything in a
`VITE_`-prefixed variable is compiled into the JavaScript every visitor downloads.

Gone with the backend: `DATABASE_URL`, `JWT_SECRET`, `REDIS_URL`, the Twilio trio,
`ANTHROPIC_API_KEY`. Also gone: `VITE_API_URL` (there is no API) and
`VITE_MAPBOX_TOKEN` (MapLibre uses free tiles), and `VITE_FARM_ID` — its last reader,
the dead `Diary.jsx`, was deleted on 2026-12-07. Every screen resolves the farm
through `getFarmId()`.

---

## 12. Dependencies

`frontend/package.json` is the only manifest. `npm install` in `frontend/` is the
only setup step — **run it after any pull that changed `package.json`**, or the
build fails on a missing import with no other warning.

There is no `requirements.txt`. This section used to pin 21 Python packages for a
backend that never ran; they were removed with it on 2026-09-18.
