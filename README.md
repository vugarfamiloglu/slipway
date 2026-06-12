# Slipway

**Build ashore. Launch anywhere.**

Slipway is a local-first developer console that unifies the scattered ways a
project leaves your machine — `git push`, FTP uploads to shared hosting,
SFTP/SSH deploys to a VPS — behind one button, while giving admins and
investors a live window into the work.

A *slipway* is the ramp where ships are built on land and launched into the
water. Same idea here: you write code locally in **any editor** (VS Code,
Sublime, Notepad++, Cursor, Zed — Slipway doesn't care), and launch it to any
destination from one place.

## The three panels

| Panel | Who | What they see |
|---|---|---|
| **Command** (`/admin`) | Admin | Live ops overview, task board (7 statuses, comments, history, attachments), teams, crew, server registry with CPU/RAM/disk monitoring, Docker controls, analytics, CSV reports, audit log, AI settings |
| **Deck** (`/dev`) | Developer | Start/Pause/Resume/Stop work sessions, assigned tasks, per-project workbench with live file feed, repository panel, deploy targets, one-click launches, rollback, notes |
| **Portfolio** (`/investor`) | Investor | Their projects with computed progress, milestones, crew, last launch time, downloadable progress report |

## How the editor "connection" works

No editor plugins. When a developer presses **Start watch**, Slipway attaches
a filesystem watcher (chokidar) to the project's local folder. Every file you
add, change, or delete — from any editor — is recorded as activity, streamed
to the admin dashboard, and (optionally) auto-committed.

## Deploy targets

Each project can have any number of launch pads:

- **Git** — `add → commit → push` to a configured remote/branch. Uses your
  system git, so Git Credential Manager handles auth.
- **FTP / FTPS** — recursive upload to shared hosting (Hostinger, Buludhost,
  cPanel hosts ...), with sensible ignores (`node_modules`, `.git`, `.env.local` ...).
- **SSH / SFTP** — recursive upload to a VPS/VDS (Contabo, Hetzner ...) with an
  optional post-deploy command (e.g. `npm install && pm2 restart app`).

SSH targets support three modes — **SFTP upload** (with optional server-side
rollback snapshots), **git pull on the server**, and **docker compose up** —
plus build presets (Node/Laravel/Go/Rust/Python) and **scheduled deploys**
(every 30m/1h/6h or daily). Targets can reuse credentials from the **server
registry** instead of storing their own.

Deployments run in the background with a **live log**, a one-click **rollback**
for snapshotted SSH uploads, and an AI **"explain failure"** button. With
**auto-commit** armed, file changes during a session are debounced
(configurable 30s–5m) and pushed automatically.

## Operations & insight

- **Notifications** — in-app bell for task assignments, completions, launch
  results, and server-offline alerts; optional SMTP email mirror.
- **Monitoring** — registered servers are probed over SSH every 5 minutes:
  CPU, RAM, disk, uptime, online/offline transitions.
- **Docker** — list/start/stop/restart containers and tail logs on any
  registered server.
- **Analytics** — deploy success rate, launches per project, active hours per
  developer, average task completion time.
- **Reports** — productivity, project progress, deployment stats, personal
  session logs, investor progress; all exportable as CSV.
- **Audit log** — logins, user/task/project changes, deploys, settings.
- **AI assistant** (optional) — project summaries, investor reports, failure
  analysis, and activity digests via OpenAI, Anthropic, or Gemini; keys live
  in the encrypted vault.
- **Devices** — every sign-in is tracked; sessions can be revoked per device.

## Security model

- Credentials (FTP passwords, SSH keys) are encrypted at rest with
  **AES-256-GCM**. The key lives in `data/.vault-key` (or `SLIPWAY_VAULT_KEY`).
- Sessions are **HMAC-SHA256 signed cookies** (Web Crypto, Edge-safe);
  passcodes are **bcrypt** hashed.
- Role-gated routes enforced in middleware *and* in every API handler.
- Login rate limiting; API responses never echo stored secrets (masked).
- `data/` and `.env.local` are git-ignored.

> Slipway is designed to run on `localhost` as your personal/team console.
> If you ever expose it beyond your machine, put it behind HTTPS and set a
> strong `SESSION_SECRET`.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5757
npm test           # unit tests (vitest)
```

Or self-host with Docker:

```bash
docker compose up -d
```

Seeded accounts (all with passcode `slipway` — change them in Crew):

| Username | Role |
|---|---|
| `admin` | admin |
| `dev` | developer |
| `investor` | investor |

Override the admin seed passcode with `SLIPWAY_ADMIN_PASSCODE` before first boot.

### Typical flow

1. Log in as `admin` → **Projects → New project**, point it at a local folder.
2. Add a developer in **Crew**, assign them to the project.
3. Log in as the developer → **Start watch** → code in your editor.
4. Open the project workbench → **Add target** (GitHub / FTP / SSH) → **Launch**.
5. The investor logs in and sees progress, milestones, and launches.

## Stack

Next.js 15 (App Router) · React 19 · better-sqlite3 (WAL) · chokidar ·
basic-ftp · ssh2 / ssh2-sftp-client · bcryptjs · Web Crypto HMAC sessions.

Storage is a single SQLite file under `data/`. No external services required.

## Roadmap

- Per-target deploy history diffing (upload only changed files via mtime cache)
- Webhook/Telegram notification channels
- WebSocket push (currently short-interval polling)
- Optional HTTPS + remote access mode for distributed teams

## License

Apache-2.0
