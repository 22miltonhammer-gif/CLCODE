# Comet

A life dashboard for iPhone and computer with one input for everything: food, training, tasks, events and body stats.
It installs to the Home Screen, works offline and keeps all data on the device. Signing in is optional and keeps several devices the same.

```bash
npm install
npm run dev      # http://localhost:5173, also on your local network
npm test         # parser and date tests
npm run build    # type-check and build to dist/
npm run deploy   # build and publish with the Netlify CLI (asks you to log in the first time)
```

**GitHub Pages:** `npm run pages` builds to `docs/` in the repository root. Commit and push it, with Pages set to deploy
from this branch and `/docs`. That version has no AI assistant, which needs the Netlify Function, and its Training plans come from
fixed rules on the phone (`src/training/plan.ts`) instead of `netlify/functions/plan.mts`.

The main address is https://comet-dash.github.io/, served from the repository `comet-dash/comet-dash.github.io`. It holds a copy of `docs/`, so copy the
folder there and push after each `npm run pages`.

To deploy to Netlify from Git instead, set the Netlify **base directory** to `command-center`. `netlify.toml` covers the rest.

**Install:** open the site in Safari, tap Share, then Add to Home Screen. The installed app and Safari keep separate
data, so install first and log there.

## What you can type

| Type | Example |
| --- | --- |
| Food | `300ml milk, 2 eggs, 30g whey`, `1/2 avocado`, `lasagna 600kcal 35p 60c 22f` |
| Workout | `leg workout 50m`, `5k run 22m`, `squat 3x12 5kg` |
| Event | `meeting tomorrow at 14:00`, `return flight jan 8 10am`, `sync monday 14:00-15:30` |
| Task | `todo update crm client fields`, `todo send invoice by friday p1` |
| Repeating | `todo laundry every sunday`, `gym mon wed fri 18:00`, `pay rent every month on the 1st`, `yoga every monday until 30 june` |
| Mood and focus | `mood 4`, `energy 3`, `focus 25m taxes` |
| Body | `weight 78.2kg`, `water 500ml`, `hrv 84`, `10400 steps` |

The tag above the input shows how the line was read. Tap it to pick another category. Tap any entry to edit it, or
swipe it left to delete.

## Good to know

- Days and times are Central European (CET/CEST), wherever the phone is.
- Macros come from a table of common foods in `src/lib/foods.ts`, with typical values. Anything not in it is looked up in about 7,000 foods from the USDA National Nutrient Database SR 28 (public domain, built by `scripts/usda.mjs`), and the app shows which one it matched. Unknown foods are flagged and count as zero until you add macros.
- Data is in IndexedDB on one device. Without signing in it stays there, so export a backup from Settings now and then.
- `scripts/icons.mjs` regenerates the icons and launch image.

## On a computer

The same address shows a desktop layout in windows at least 900 px wide (`src/lib/wide.ts`): a sidebar, a widget grid with its own layout (`deskWidgets`), a week and month calendar with dragging (`src/desk/`), pages as windows, and shortcuts (`?` lists them). All of its styles hang on the `desk` class, so the phone layout can't be affected by them. Chrome and Edge can install it from Settings. Without signing in, phone and computer don't share data: export on one and import on the other, or drop the file on the window.

## Sync

Signing in (Settings) is optional and uses a Supabase project. `supabase/setup.sql` creates its one table and the rule that lets a user reach only their own rows; run it in the SQL Editor. The app has no sign-up: add users under Authentication > Users, then turn off new sign-ups. The address and publishable key in `src/lib/cloud.ts` are meant to be public. The secret key belongs nowhere in this repository.

- The app always works on its own copy. `src/lib/sync.ts` compares that with what the server last had, fetches what is new, then sends what changed: shortly after each change, when the app opens, and every 30 seconds while it is visible.
- `src/lib/rows.ts` decides what is a row, what differs and who wins (the newest edit). Deletions are kept as marked rows.
- A running focus timer and an unfinished workout stay on their device.
- Free Supabase projects pause after a week without use. Comet then keeps working on the device and catches up once the project is resumed.

## Extras on both

`src/extras/` has saved meals, search, the weekly review, mood and energy, the focus timer and the form for a new event. Their logic is in `src/lib/` (`meals`, `search`, `review`, `focus`, `line`) with tests in `extras.test.ts`. A focus timer only stores points in time, so it survives closing the app, but it can't ring while closed.

## Today page widgets

The Today page is a list of widgets kept on the phone (`widgets` in the `settings` store) and included in backups. `src/widgets/model.ts` defines what a widget can show, the ready-made ones and the standard page; `values.ts` works out the numbers; `Customize.tsx` has the editor, the gallery and the settings page of one widget.

## Habits, repeating entries and the weight goal

- Habits (`src/lib/habits.ts`, `src/habits/`) are kept in `settings`; every tick is an entry of kind `habit`.
- A repeating task or event is one entry with a `repeat` rule (`src/lib/repeat.ts`). Lists show its dates as `id@day`. Finishing a repeating task leaves a done copy and moves the entry to its next date (`src/lib/series.ts`).
- The weight goal (`src/lib/weight.ts`) draws a straight line through the last four weeks of weigh-ins. The calorie estimate needs both a trend and ten days of logged food.
