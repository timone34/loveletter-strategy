# Accounts roadmap

**Status: planned** (2026-12-11). Nothing built yet. Ships as **v1.3.0** together with deployment and
online play (0.7).

Goal: optional accounts on the site. Sign up with **username + email + password**, or with a **Google
account + a username** you choose afterwards. Once signed in, an account circle in the top right opens a
menu with your profile, game history, settings and sign out. Every game you play is saved to your account.

Online play itself is only sketched here (phase 10) and gets its own detailed plan later, but every
choice here is made so it can be added without redoing accounts: users have public profiles, the server
knows who is at each seat, and only the server writes game results.

Status markers: `[ ]` todo, `[~]` in progress, `[x]` done.

---

## 0. Decisions

### 0.1 Supabase? **Yes (recommended)**

Supabase gives us three things we need in one place:

- **Auth**: email + password, Google sign-in, email confirmation, password reset, sessions and token
  refresh. We never store or hash a password ourselves.
- **Postgres**: a real SQL database. Game history and career stats are tables and `GROUP BY`s, and
  pandas reads Postgres directly (`pd.read_sql`), so human-vs-bot results can go straight into the
  stats/video pipeline.
- **Row Level Security (RLS)**: rules inside the database that say who may read or write which rows
  ("you see the games you played in"). The browser can then read its own data safely without an API
  endpoint per query.

Why not something else:

| Option | Why not |
|---|---|
| Our own auth in FastAPI (SQLite/Postgres + passlib + authlib) | Password storage, reset emails, OAuth, rate limiting and session handling are all security work we'd own. Delegate it. |
| Firebase | Document database: career stats and "win rate per opponent bot" become awkward. |
| Clerk/Auth0 + a separate database (Neon, ...) | Two vendors, two dashboards, and wiring the user ids between them. |

**Courtside not being finished doesn't matter.** Each app gets its **own** Supabase project; they share
nothing but your Supabase account. What carries over is the know-how: the CLI, migrations, the
`VITE_SUPABASE_*` variables and `supabaseClient.ts` look the same. Notes:

- Development runs **locally** with the Supabase CLI (Docker), exactly like Courtside. No cloud project
  is needed until deployment (phase 9).
- Courtside's local stack uses ports 54321–54327. Give Love Letter its own ports in
  `supabase/config.*` (e.g. 55321–55327) so both can run at once.
- The free plan allows two active cloud projects (Courtside + Love Letter) and pauses a project after a
  week without traffic. Check the current limits when deploying.

### 0.2 Where does the game server fit? **FastAPI stays the game server; Supabase does accounts and storage (recommended)**

This is the big difference from Courtside, which is a static site talking to Supabase directly. Love
Letter already has a server that runs every game and redacts what each seat may see (`server.py`,
`engine/view.py`). That's exactly what online play needs: the server is the referee, no browser is
trusted with hidden cards. So:

```
Browser ──(sign in, read own profile/history)──────────▶ Supabase (Auth + Postgres + RLS)
   │                                                        ▲
   └──(WebSocket /ws/play + /api/*, with the access token)─▶ FastAPI ──(writes games, checks tokens)
```

- The browser signs in with `supabase-js` and gets an **access token** (a JWT, a signed note saying "this
  is user `<uuid>`, valid until ..."). It sends that token to FastAPI.
- FastAPI **verifies the token** (signature checked against Supabase's public keys) and from then on
  knows which user is at the table.
- **Only FastAPI writes games and results**, with a server-side key the browser never sees. A browser
  can't insert a fake win: that matters the moment there are ratings or leaderboards.
- The browser **reads** its own profile and history straight from Supabase, limited by RLS.

Game traffic stays on our own WebSocket. Supabase Realtime may be useful later for lobbies, presence and
friend notifications, not for the game itself.

### 0.3 Signing in with a username? **Sign up with username + email + password; sign in with email *or* username (recommended)**

Supabase Auth signs in with an email, not a username. Two ways to offer "username + password":

1. **Email only at sign-in.** Simplest. The username is for display.
2. **"Email or username" field (recommended).** If it contains no `@`, the browser calls
   `POST /api/auth/sign-in` on FastAPI, which looks up the email for that username, signs in with
   Supabase on the user's behalf and returns the session, which the browser installs with
   `supabase.auth.setSession`. The email is never sent to the browser, so nobody can find out someone's
   email from their username. The endpoint is rate-limited.

Start with 1 in phase 3 and add 2 as a small follow-up; the UI field can say "Email" first and become
"Email or username" then.

### 0.4 Is an account required? **No (recommended)**

Everything works signed out, as it does today: Play, Watch, Replay, Simulate. Signing in adds saved game
history, career stats, synced settings and (later) online play. This also keeps the research workflow and
CI free of Docker: with no Supabase settings in the environment, accounts are simply switched off
(phase 1).

### 0.5 What about simulations? **On every visitor's own computer, in their browser (owner's decision + recommended way)**

Simulations are CPU-heavy, and their results (with `.lln.bz2` files) would fill a free server quickly.
So a simulation always runs on the computer of whoever starts it, for **every** visitor, not only the
owner, and its results stay there. The game server never runs or stores simulations on the hosted site.

How a visitor's own computer can run Python bots without installing anything: **Pyodide**, Python
compiled to WebAssembly, running in the browser. The simulation core is already plain Python with only
the standard library (`engine/`, `bots/`, `stats/sim.py`, `stats/tally.py`, `stats/timing.py`,
`runs/config.py`, `lln/`; only `stats/dataset.py`, `metrics.py` and `plots.py` use pandas/matplotlib), so
the very same files run in the browser, and results are identical to the server's for the same seed.

- A **Web Worker** (a background thread of the page, so the page doesn't freeze) loads Pyodide (~10 MB,
  cached by the browser after the first visit) and the repo's Python files, then plays the run and
  sends progress and the tally back, like the server's run queue does now.
- Expect it to be a few times slower than native Python: roughly 1000 games in seconds, 100,000 in
  minutes. The owner's big experiments keep running natively (`experiment.py`, `python dev.py`).
- **History in the browser**: finished runs are saved in the browser's own database (IndexedDB), so the
  History and Stats pages work the same, only reading from there instead of `/api/simulations`.
  Clearing site data clears them; "Export run" / "Import run" (the run's `.json` + `.lln.bz2`) moves a
  run to another browser or another person.
- **Sharing a simulation's settings**: "Share settings" on a run's Stats page gives a small file / text
  blob (`RunConfig` as JSON: lineup, games, seed, rounds to win, rotation) plus the app version and bot
  versions it ran with. "Import settings" on the setup page fills in the form from it. With the same
  seed and the same bot code, the other person gets exactly the same games. If their versions differ,
  the import says so (the numbers may then differ).
- **Running locally** (`python dev.py`) keeps today's server-side runs and the `simulations/` folder. The
  frontend's `sims/api.ts` gets two back-ends behind the same functions (server / browser), so the
  pages don't care which one runs.
- Simulations aren't tied to an account. Maybe later: an opt-in "save to my account" for small results.

This is a sizeable piece of its own (phase 11). Until it's built, the hosted site hides Simulate,
History and Stats (the server runs in `hosted` mode without `/api/simulations*`).

### 0.6 Usernames

- 3–20 characters, `a-z`, `0-9` and `_`, starting with a letter. Stored as typed (`TimonE`), unique
  **case-insensitively** (`timone` is taken too). Postgres `citext` or a unique index on `lower(username)`.
- A short reserved list: `admin`, `support`, `system`, `guest`, `you`, the bot family names, ...
- Changeable in settings, at most once per 30 days (old games keep showing who played, through the user
  id, so they show the *new* name; that's fine).
- Public: other players will see it. The email is private and never shown to anyone else.

### 0.7 Owner's decisions (2026-12-11)

- [x] **Email confirmation is required** before the first sign-in with email + password, locally too
      (the confirmation mail lands in the local fake inbox), so the flow we test is the flow that ships.
      Google sign-ups are already verified by Google.
- [x] **Watch games are not saved to history.** Only games you sat at count. Maybe later: games you
      watched as a *spectator* of other people (online), shown apart from your own games and never in
      your stats (phase 10).
- [x] **v1.3.0 = accounts + deployment + online play**, released together. A new rhythm for version
      numbers: the middle number goes up for a big step like this one, the last number for fixes and
      smaller features in between (`1.2.1`, ...). Work merges into `main` phase by phase; the version in
      `web/package.json` and the header only becomes `1.3.0` when all three are live (see "Release").

### 0.8 Hosting, and what it costs: **€0 to start (recommended)**

Everything must be free to begin with. Three parts need a home:

| Part | Where | Free? |
|---|---|---|
| Frontend (the built `web/dist`, static files) | **Cloudflare**, as a Worker with static assets at **`loveletter.timonevers.com`**, exactly like `timonevers.com` (`personal-site/wrangler.jsonc`). | Yes |
| Supabase (accounts + database) | **Supabase Cloud**, free plan. Yes, it must be hosted too: your local Supabase is only for development. | Yes: 500 MB database, 2 active free projects (Courtside + Love Letter), paused after a week with too little activity. |
| FastAPI (the game server) | See below. | Depends |

A 500 MB database holds a few hundred thousand games (~650 bytes of LLN each, plus a little per row),
far more than people will ever play by hand.

**The game server is the hard part.** It has to run all the time and keep WebSockets open, and as of
December 2026 no free host does that reliably:

| Option | Good | Bad |
|---|---|---|
| **Render, free web service** | Always reachable, no machine of yours involved, deploys from GitHub. | Falls asleep after 15 minutes without traffic and takes about a minute to wake; open WebSockets (= running games) die when it sleeps. |
| **Your own PC + Cloudflare Tunnel** (`api.loveletter.timonevers.com`) | Free, no sleeping, no cold starts; no ports opened on your router (`cloudflared` only connects *out*); your domain is already on Cloudflare. | The site's game server is only up while your PC is on and the server is running. |
| Oracle Cloud "Always Free" VM | Always on. | Free allowance was halved in 2026, new VMs often fail on capacity, and you'd be a Linux admin. Not recommended. |
| Koyeb, Fly.io, Railway | | No lasting free plan for new users anymore (trial credit at most). |
| Paid later (Render ~$7/month, a small VPS) | Always on. | Not free; only worth it once people really play. |

**Recommended:** start on **Render's free plan**: the site works for anyone at any time, with a
one-minute wake-up on the first visit (the frontend shows "Waking up the game server..." meanwhile).
Single-player games against bots are short and keep the connection busy, so sleeping mostly happens
between games. Test during phase 9 whether a long online game survives; if it doesn't, switch to the
tunnel on your PC or a paid plan. The server is kept host-independent (start command + environment
variables, maybe a `Dockerfile`), so switching hosts is an afternoon, not a rewrite.

Both the frontend (Cloudflare) and the API (Render) are on different addresses, so FastAPI allows
`https://loveletter.timonevers.com` through CORS, and the frontend gets the API address from
`VITE_API_URL`.

---

## 1. Supabase set-up

- [ ] `npx supabase init` in the repo root: creates `supabase/` (config + `migrations/`). Set the project
      id `loveletter` and the ports from 0.1. Add `supabase/.temp/` etc. to `.gitignore` (the CLI writes
      its own `supabase/.gitignore`).
- [ ] `npx supabase start` / `stop`. Studio (the database UI) at `http://127.0.0.1:55323`, the fake mail
      inbox (confirmation and reset emails land here, nothing is really sent) at `:55324`.
- [ ] Auth settings in `supabase/config.*`: email confirmations **on** (`enable_confirmations`, 0.7),
      minimum password length 8, Google provider on, manual linking on (phase 7).
- [ ] Environment variables, never committed (`.env*` in `.gitignore`, only the `.example` files are):
  - `web/.env.example` → `web/.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. The
    publishable key is meant to be public; RLS limits what it can do.
  - `.env.example` → `.env` (repo root, read by `server.py`): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
    `DATABASE_URL`. **Server only.** The secret key bypasses RLS.
- [ ] **Accounts switch**: if `VITE_SUPABASE_URL` is missing the frontend hides everything account-related
      (no "Sign in" button) instead of crashing like Courtside's client does; if `SUPABASE_URL` is missing
      the server treats everyone as a guest. `pytest`, `pyright` and the web build in CI need no Supabase.
- [ ] `python dev.py` also checks whether the local Supabase is running and says how to start it (it
      doesn't start Docker itself).
- [ ] Python dependencies: `pyjwt[crypto]` (token checks), `psycopg[binary]` (server writes to Postgres),
      `python-dotenv`. Web: `@supabase/supabase-js`.
- [ ] Short "Accounts" section in `README.md`: start Supabase, copy the env files, where the inbox is.

## 2. Database: profiles

Schema changes are SQL files in `supabase/migrations/` (made with `npx supabase migration new <name>`,
applied with `npx supabase db reset` locally, `db push` to the cloud). Never change the database by
clicking in Studio; it wouldn't be in git.

- [ ] `profiles`: one row per user, public.

  | column | type | notes |
  |---|---|---|
  | `id` | `uuid` PK | = `auth.users.id`, `on delete cascade` |
  | `username` | `citext` unique, nullable | null until chosen (Google sign-ups) |
  | `avatar_color` | `text` | one of the palette's colours, picked at random; the circle shows the initial |
  | `username_changed_at` | `timestamptz` | for the 30-day rule |
  | `created_at` | `timestamptz` | |

- [ ] `user_settings`: private, one row per user. `preferences jsonb` (theme, table speed, cheat sheet
      on/off, unseen counts, ...). Separate from `profiles` because profiles are readable by everyone and
      settings only by their owner.
- [ ] A trigger on `auth.users` insert creates both rows. For email sign-ups it copies the username from
      the sign-up metadata (`options.data.username`); for Google it leaves it null.
- [ ] Username rules (0.6) enforced **in the database** (check constraint + reserved list), not only in
      the form, plus an RPC `username_available(name)` for the live check while typing.
- [ ] RLS:
  - `profiles`: anyone may read; a user may update only their own row, and not its `id`.
  - `user_settings`: only the owner may read and update.
- [ ] Tests for the rules: `supabase test db` (pgTAP) or a pytest file that connects as two different
      users and checks that one can't read or change the other's private rows.

## 3. Sign up and sign in

New pages under `web/src/pages/auth/`. All in the existing look (shadcn `Card`, `Field`, `Button`).

- [ ] `web/src/lib/supabase.ts`: creates the one Supabase client (or `null` when accounts are off).
- [ ] `web/src/auth/AuthProvider.tsx` + `useAuth()`: a React context that holds the session and the
      profile, listens to `onAuthStateChange` (sign in/out in another tab, token refresh) and exposes
      `user`, `profile`, `signOut()`. Wrapped around the app in `App.tsx`. Every component that needs
      the user calls `useAuth()`.
- [ ] `/signup`: username (live "available" check), email, password (min. 8 characters, strength hint),
      or "Continue with Google". After signing up: a "Check your inbox" screen with "Resend email"
      (confirmation is required, 0.7). The link in the mail leads to `/auth/callback`, which signs you in.
- [ ] Signing in with an unconfirmed email says so and offers to resend the mail.
- [ ] `/signin`: email (later: email or username, 0.3), password, "Continue with Google", "Forgot
      password?".
- [ ] `/auth/callback`: where Google and email links land; finishes the sign-in, then goes to
      `/welcome` if the profile has no username yet, else back to where you came from.
- [ ] `/welcome`: "Choose a username" for Google sign-ups. Until one is chosen the account menu nags
      gently and online features (later) are blocked; local play still works.
- [ ] `/reset-password`: request a link, then set a new password.
- [ ] Google: an OAuth client in Google Cloud Console, redirect URI
      `http://127.0.0.1:55321/auth/v1/callback` locally (the cloud project's URL later), client id and
      secret in `supabase/config.*` through `env(...)`. A Google account with the same verified email as
      an existing account is linked to it automatically by Supabase.
- [ ] Errors never reveal whether an email has an account ("If that address has an account, we've sent
      a link").
- [ ] Routes in `App.tsx`; pages that need an account (`/account/*`) send you to `/signin` and back.

## 4. The account menu

- [ ] `web/src/components/AccountMenu.tsx`, in `Header.tsx` at the far right, after "New":
  - **Signed out**: a "Sign in" button.
  - **Signed in**: a circle with your initial in your `avatar_color`. Opens a shadcn `DropdownMenu`:
    - your username and email (small, muted)
    - Profile → `/u/<username>`
    - Game history → `/account/games`
    - Settings → `/account/settings`
    - Theme (the current theme menu moves in here as a submenu; one control fewer in the header)
    - Sign out
- [ ] The Play table's own top bar gets the small circle too (no menu items that leave a running game
      without a confirm).
- [ ] The setup page's "You" seat uses your username instead of "You" when signed in.
- [ ] Add the menu and auth forms to `/styleguide` in both themes.

## 5. The server knows who you are

- [ ] `accounts/` package (repo root, next to `runs/` and `stats/`; **not** in `engine/`, which never
      learns about users):
  - `accounts/auth.py`: `verify(token) -> User | None`. Checks the JWT's signature with Supabase's public
    keys (JWKS, fetched once and cached), expiry and audience. Returns the user id and username.
  - `accounts/db.py`: the Postgres connection (`DATABASE_URL`).
- [ ] HTTP: a FastAPI dependency `current_user` reads `Authorization: Bearer <token>`; endpoints that
      need it use `Depends(current_user)`.
- [ ] WebSocket `/ws/play`: the token goes in the **first message** (`{"type": "hello", "token": ...}`),
      not in the URL (URLs end up in logs). `Connection.user` is set from it; no token means guest.
      Re-sent when the browser refreshes the token, so a long game doesn't outlive its token.
- [ ] `TableConfig.you` (the name on your seat) comes from the verified username, not from the browser,
      when signed in.
- [ ] pytest: tokens signed with a test key are accepted, expired/forged/wrong-audience ones refused,
      no token means guest.

## 6. Game history

The idea: **one big table of LLN files**, in the hosted Supabase (not on your PC: other people's games
must be saved while your PC is off). The LLN is the game; the other columns are only there to find and
filter games quickly without parsing every file.

- [ ] One table, `games` (migration):

  | column | type | notes |
  |---|---|---|
  | `id` | `uuid` PK | also the id of the running game on the server (phase 8) |
  | `lln` | `text` | the whole game in LLN (~650 bytes in 1.5); the source of truth |
  | `lln_version`, `app_version` | `text` | so old files keep parsing as LLN changes |
  | `seat_users` | `uuid[4]` | the account at each seat, `null` for a bot |
  | `seat_bots` | `text[4]` | the bot id + version at each seat, `null` for a human |
  | `seat_names` | `text[4]` | the names as shown at the time |
  | `rounds_won` | `int[4]` | |
  | `winner_seat` | `int` | `null` if abandoned |
  | `status` | `text` | `finished` / `abandoned` |
  | `started_at`, `finished_at` | `timestamptz` | |

  Four-element arrays fit a four-player game (LLN is four-player only too): one human and three bots
  today, four humans online, the same shape.
- [ ] RLS: you can read a game if your id is in `seat_users`. **No insert/update policies for users at
      all**: only the server writes (0.2).
- [ ] What's saved: Play games with a signed-in human at the table. Watch and Replay games are never
      saved (0.7).
- [ ] `accounts/records.py`: an `Observer` (like `TableObserver`) that, at game end, writes one row
      with the LLN from the existing writer (`lln/`). Abandoned games
      (you left mid-game) are saved as `abandoned`, so quitting a losing game doesn't hide it.
- [ ] `/account/games`: your games, newest first: date, result, opponents (bot names with version),
      rounds. Filters: won/lost, opponent bot. Each game opens in **Replay** (it already plays LLN), so
      no new viewer is needed.
- [ ] Career stats on your profile: games, win rate, win rate per opponent bot, average rounds won;
      computed with a SQL view, so no stats are stored twice.
- [ ] For the video: a script (`accounts/export.py`) that downloads all human games to a local
      `.lln.bz2` (or straight into pandas with `pd.read_sql`), so the existing LLN tools and stats can
      compare how people do against each bot version.

## 7. Account settings

`/account/settings`, a page with sections (shadcn `Tabs` or one long page with headings):

- [ ] **Profile**: username (30-day rule), avatar colour.
- [ ] **Sign-in**: change email (confirmed on the new address), change password, linked Google account
      (link/unlink; can't unlink the last way to sign in). Linking needs `enable_manual_linking` on.
- [ ] **Preferences**: theme, table speed, cheat sheet, unseen counts. Saved in `user_settings`; signed
      out they stay in `localStorage` as today. On first sign-in the local ones are copied up.
- [ ] **Your data**: download everything (profile + games as JSON/LLN), and **delete account**: a
      server endpoint (needs the secret key) deletes the auth user; `profiles` goes with it, and in
      `games` your id becomes null and your name "Deleted player", so other people's histories stay
      complete.

## 8. Groundwork for online play

None of this adds a feature you can see; it's what makes online play a matter of adding lobbies later.

- [ ] **Seats instead of "you"**: `TableConfig` describes four seats, each a bot (`bot_id`) or a human
      (`user_id`), instead of `you` + `seat` + `opponents`. Today's Play is then "one human seat".
- [ ] **Split `Session` from `Connection`**: today one browser tab owns one game. A `Session` should own
      its seats, and a `Connection` *attaches* to a seat by user id. One `Web_Strategy` per human seat,
      each asking its own connection. Redaction already works per seat (`redact(msg)` with `youSeat`).
- [ ] **Reconnect**: a dropped connection with the same user id re-attaches to its seat and gets the
      table (the browse history already replays a game from its events).
- [ ] **Turn timer** hook in `Web_Strategy` (off for single player): a human who doesn't answer in time
      gets a default move, so one player can't stall three others.
- [ ] Sessions keyed by a game id (`uuid`, the same as `games.id`), held in a server-wide registry
      instead of on the connection.
- [ ] `visibility` (already in `TableConfig`, "for multiplayer later") gets its meaning: private /
      invite / public.
- [ ] Security review (`/security-review`) of everything that touches auth and the WebSocket.

## 9. Deployment (needed before anyone else can use it)

All free (0.8).

- [ ] **Supabase Cloud** project `loveletter` (free plan); `npx supabase link` + `db push`; site URL
      `https://loveletter.timonevers.com` and its redirect URLs; Google OAuth client for that domain.
- [ ] Email through a real SMTP provider with a free plan (e.g. Resend), sending from an address on
      `timonevers.com`; Supabase's built-in mailer is only for testing and sends very few emails per hour.
      Needed because confirmation is required (0.7).
- [ ] **Frontend on Cloudflare**: a `web/wrangler.jsonc` like the personal site's, serving `web/dist`
      with the custom domain `loveletter.timonevers.com`. Unknown addresses fall back to `index.html`
      (the app's own router handles `/stats/...` etc.). Environment for the build: `VITE_API_URL`,
      `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
- [ ] **Game server on Render** (free web service, from the GitHub repo; start command
      `uvicorn server:app --host 0.0.0.0 --port $PORT`), environment `MODE=hosted`, the Supabase
      variables, `ALLOWED_ORIGINS=https://loveletter.timonevers.com`. Later maybe
      `api.loveletter.timonevers.com` pointing at it. **One instance**: running games live in memory.
- [ ] Frontend handles a sleeping server: "Waking up the game server..." while the first request is
      slow, instead of the current "server unreachable" toast.
- [ ] Hosted mode: the server refuses `/api/simulations*`; the frontend hides Simulate, History and Stats
      until browser simulations (phase 11) are there.
- [ ] Test whether a long online game survives on Render's free plan; if not, decide between the
      Cloudflare Tunnel on your PC and a paid plan (0.8).
- [ ] Keep an eye on the free Supabase project: it pauses after a week of too little activity.
- [ ] A short privacy page (what's stored: username, email, games) and the delete/export from phase 7;
      required under the GDPR as soon as real people sign up.
- [ ] Rate limits: Supabase's own for sign-in; ours for `/api/auth/sign-in` and new WebSocket games.

## 10. Online play (part of v1.3.0, its own plan later)

Not planned in detail yet: once phase 8 is done it gets its own roadmap (`docs/online-play.md`). The
minimum for v1.3.0 is probably the first two points; the rest can come in later 1.3.x/1.4 versions.

- Lobbies and invite links (long random tokens, expiring), "play with friends", fill empty seats with bots.
- Spectating a live game (public info only: `redact` with no seat, as Watch already does). Possibly
  saved to your history as "spectator", apart from your own games and outside your stats (0.7).
- Matchmaking and ratings (Elo/Glicko per player, from the `games` table).
- Friends, presence (Supabase Realtime), public profiles with career stats.
- The bots' ladder page with human results next to bot results.

## 11. Simulations in the browser (0.5; its own plan, may come after v1.3.0)

- [ ] Make the simulation core importable without pandas/matplotlib (`stats/__init__.py` imports
      `dataset`, `metrics`, `plots` eagerly; import those lazily or from their own modules).
- [ ] `web/src/sims/worker.ts`: a Web Worker that loads Pyodide and the Python files (bundled at build
      time), runs a `RunConfig` and posts progress + the tally.
- [ ] Check that a seeded run gives **exactly** the same stats in the browser as on the server (pytest
      can't run the browser; a script that compares both outputs for a few seeds).
- [ ] Browser history in IndexedDB; History and Stats pages read from it on the hosted site.
- [ ] "Share settings" / "Import settings" (also useful locally, can be built any time) and
      "Export run" / "Import run".
- [ ] Setup page's time estimate measured in the browser (it's slower than native).

## Release: v1.3.0

- [ ] Phases 1–10 merged into `main`, each as its own `claude/` branch and PR, tested by the owner.
      Phase 11 too if it's ready; otherwise it follows in a 1.3.x version.
- [ ] Deployed (phase 9) and online play works between two real accounts on the live site.
- [ ] Version `1.3.0` in `web/package.json` and the header (`Header.tsx`), a short changelog in the PR.

---

## Files this adds (overview)

| File | What it does |
|---|---|
| `web/wrangler.jsonc` | Cloudflare settings for the hosted frontend at `loveletter.timonevers.com`. |
| `supabase/config.*`, `supabase/migrations/*.sql` | Local Supabase settings; the database schema, one SQL file per change. |
| `.env.example`, `web/.env.example` | Which settings the server and the web app need (the real `.env` files stay out of git). |
| `accounts/auth.py`, `db.py`, `records.py` | Server side: checks tokens, talks to Postgres, saves finished games. |
| `web/src/lib/supabase.ts` | The one Supabase client in the browser. |
| `web/src/auth/AuthProvider.tsx` | Who is signed in, for the whole app (`useAuth()`). |
| `web/src/components/AccountMenu.tsx` | The circle and its menu in the header. |
| `web/src/pages/auth/*` | Sign up, sign in, callback, choose username, reset password. |
| `web/src/pages/account/*` | Game history, settings; `/u/<username>` profile. |
