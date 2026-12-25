# Host your own Dayrule

This guide walks you through running **your own** Dayrule: the same web app,
your Vercel project, your Neon database, and your Resend account.

Your tasks stay encrypted on your devices. The server you run stores only
ciphertext, plus the login email.

It is written for one person hosting a private instance. It is not a clone of
[dayrule.app](https://dayrule.app). The iPhone, iPad, and Mac apps still talk
to the public service unless those apps later gain a custom server setting.

## What you will have

```mermaid
flowchart LR
  subgraph devices [Your devices]
    Browser[Browser / PWA]
    CLI[Optional CLI]
  end

  subgraph vercel [Your Vercel project]
    CDN[Static web app]
    API[Go API dayruled]
    Cron[Cron: cleanup and reminders]
  end

  subgraph data [Your accounts]
    Neon[(Neon Postgres)]
    Resend[Resend email]
  end

  Browser -->|HTTPS same origin| CDN
  Browser -->|/api| API
  CLI -->|DAYRULE_API| API
  Cron --> API
  API --> Neon
  API --> Resend
```

| Piece      | Job                                                           |
| ---------- | ------------------------------------------------------------- |
| **Vercel** | HTTPS, the website, the API, security headers, scheduled jobs |
| **Neon**   | Accounts, sessions, encrypted records                         |
| **Resend** | Signup codes and account notices                              |

The browser and API share one origin, so the session cookie works and the
app never needs CORS.

## Before you start

You need:

- A GitHub account
- A [Vercel](https://vercel.com) account. **Pro** if you want the
  15-minute reminder job in `vercel.json`. Hobby can host the lists, but
  it cannot deploy that cron as written (see step 4).
- A [Neon](https://neon.tech) account
- A [Resend](https://resend.com) account
- A domain you control, so Resend can send from your name
- About an afternoon for the first successful deploy

You do **not** need to run Postgres or Go on your laptop for the hosted
path. You will need them only if you mint invite codes or run migrations
by hand.

Keep a password manager open. You will generate secrets. Do not paste
those secrets into Git, chat, screenshots, or this file. Use the
environment variable **names** only. When you copy a generated secret,
leave off the trailing newline.

## The one code change you must make

Dayrule currently sends mail as:

```text
Dayrule <no-reply@dayrule.app>
```

That domain belongs to the public service. Resend will refuse to send
from it on your account.

In **your fork**, open `server/cmd/dayruled/main.go` and change the From
line to an address on a domain you will verify in Resend:

```go
sender = email.Resend{APIKey: key, From: "Dayrule <no-reply@your-domain.example>"}
```

Use your real domain. Commit that change on your fork only.

Until that line matches a domain Resend has verified, signup codes will
not arrive. The signup screen still says “Check your email”, because a
failed send does not change the API response.

Web Push, if you enable it, still uses `mailto:no-reply@dayrule.app` as
the VAPID contact. That does not block hosting. Change it in the same
file only if you want the contact to match your instance.

## Step 1 — Fork the repository

1. Open [github.com/jonhadfield/dayrule](https://github.com/jonhadfield/dayrule).
2. Click **Fork**.
3. Clone **your** fork, make the From-address change above, commit, and
   push.

```bash
git clone https://github.com/YOUR_GITHUB_USER/dayrule.git
cd dayrule
# edit server/cmd/dayruled/main.go
git add server/cmd/dayruled/main.go
git commit -m "Send mail from this instance's domain."
git push
```

Work from your fork from here on. Pulling later updates from the original
repo is how you stay current.

If you are on Vercel Hobby, also edit `vercel.json` before the first
successful deploy. See step 4.

## Step 2 — Create the Neon database

```mermaid
flowchart TD
  A[Create Neon project] --> B[Copy pooled URL]
  A --> C[Copy unpooled URL]
  B --> D[DATABASE_URL]
  C --> E[DATABASE_URL_UNPOOLED]
```

1. In Neon, create a project. Pick a region close to where you live.
   London (`aws-eu-west-2`) is a good default if you are in the UK.
2. Use the project’s default database, or create one named `dayrule`.
3. Open **Connection details** for that database.
4. Copy two URLs:

| Env var                 | Which Neon string                | Why                                                                 |
| ----------------------- | -------------------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`          | **Pooled** connection            | The API uses this for normal requests                               |
| `DATABASE_URL_UNPOOLED` | **Direct / unpooled** connection | Migrations need a session that is not behind the transaction pooler |

The pooled host usually contains `-pooler`. The unpooled host does not.

Treat both URLs as secrets. They contain the database password.

Turn on Neon’s history and backups if your plan offers them. You will
still want your own dumps later.

## Step 3 — Set up Resend

1. In Resend, add **your** domain.
2. Add the DNS records Resend shows you (SPF, DKIM, and usually a
   return-path). Wait until Resend says the domain is verified.
3. Create an API key with **sending** access only.
4. Copy the key once. Store it as `RESEND_API_KEY`.

Send a test from the Resend dashboard to your own inbox. If that fails,
Dayrule signup mail will fail too.

Signup, email change, two-step reset, and email reminders all use this
path. Reminder mail still contains **no task titles**.

If `RESEND_API_KEY` is unset, the API writes the message to the function
log and does not send mail. That path is for local development. A hosted
instance needs Resend.

## Step 4 — Create the Vercel project

Dayrule’s `vercel.json` schedules reminders every 15 minutes
(`*/15 * * * *`). On Vercel **Hobby**, a cron that runs more than once a
day fails the deployment. Either:

- use a **Pro** project, and leave `vercel.json` unchanged, or
- on Hobby, change the reminders schedule to once a day, for example
  `0 8 * * *`, and accept that reminders can be many hours late. Daily
  cleanup can stay as it is.

Then:

1. In Vercel: **Add New… → Project**.
2. Import **your fork**.
3. Leave the root as the repository root. Dayrule’s `vercel.json` already
   declares two services:
   - `web` — the Vite PWA
   - `api` — the Go server
4. If Vercel starts a first deploy immediately, let it finish or fail.
   Add the environment variables in step 5, then **Redeploy**. The first
   build often fails or comes up without a database because the secrets
   were not there yet.

```mermaid
flowchart TD
  User[Browser] --> Vercel[Your Vercel hostname]
  Vercel -->|/api/*| API[Go API]
  Vercel -->|everything else| Web[Static PWA]
  API --> Neon[(Neon)]
```

Use the production domain from **Settings → Domains**, typically
`https://your-project.vercel.app` or a custom domain. That URL is a full
Dayrule origin: its own accounts, its own installed PWA, its own
passkeys.

Do not use a one-off generated deployment URL
(`your-project-<hash>-….vercel.app`). With Vercel’s default Standard
Protection, those URLs ask for a Vercel login. The production domain
stays public.

## Step 5 — Set environment variables

In the Vercel project: **Settings → Environment Variables**. Add these
for **Production**, and enable them for **Build** as well as Runtime.
Migrations run during the API build and need `DATABASE_URL_UNPOOLED`
then.

If you also use Preview, give Preview its **own** database and its
**own** secrets.

Generate secrets locally:

```bash
openssl rand -hex 32
```

Run that separately for `AUTH_SECRET` and `CRON_SECRET`. Hex avoids
characters that are awkward in HTTP headers. `AUTH_SECRET` must be at
least 32 bytes; 32 random bytes as hex is 64 characters.

| Name                                     | Example / value                   | Required?                                          |
| ---------------------------------------- | --------------------------------- | -------------------------------------------------- |
| `DATABASE_URL`                           | Neon pooled URL                   | Yes                                                |
| `DATABASE_URL_UNPOOLED`                  | Neon unpooled URL                 | Yes, at build time, for migrations                 |
| `AUTH_SECRET`                            | long random string                | Yes, whenever `DATABASE_URL` is set                |
| `CRON_SECRET`                            | another long random string        | Yes, or cleanup and reminder cron calls return 401 |
| `RESEND_API_KEY`                         | Resend sending key                | Yes, for real email                                |
| `INVITE_ONLY`                            | `false`                           | Yes. The signup form has no invite field           |
| `PASSKEY_ORIGINS`                        | `https://your-project.vercel.app` | Yes, if you want passkeys                          |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push keys                     | Only if you want push reminders                    |
| `OWNER_NOTIFY_EMAIL`                     | your inbox                        | Optional; redacted signup notices                  |

Notes that save a lot of pain:

- **`AUTH_SECRET` is long-lived.** It seals authenticator secrets and
  related hashes. If you change it later, two-step sign-in breaks. If it
  is missing or shorter than 32 bytes, the API fails to start once
  `DATABASE_URL` is set.
- **`INVITE_ONLY` defaults to invite-only** unless the value is exactly
  `false`. The current signup form only asks for an email, so a personal
  instance must set `false`.
- **`CRON_SECRET` must be set** for `/api/internal/gc` and
  `/api/internal/reminders`. An empty secret makes those handlers refuse
  every caller, including Vercel Cron.
- **`PASSKEY_ORIGINS` must match the address bar**, including `https://`
  and no trailing slash. The default is only
  `https://dayrule.app,https://preview.dayrule.app`. If the origin is
  wrong, the API still answers `Passkeys work only on dayrule.app.`
- Production and any preview environment should **not** share
  `AUTH_SECRET`, VAPID keys, `CRON_SECRET`, or the database.

Do not put these values in the repo.

To make VAPID keys for push reminders:

```bash
npx web-push generate-vapid-keys
```

Store the public and private keys as the two `VAPID_*` variables.

## Step 6 — Deploy production

Dayrule’s API build runs migrations only when:

- `VERCEL_ENV` is `production`, or
- the Git branch is named `preview`

So your live instance should deploy from the branch Vercel treats as
**Production** (usually `main`).

1. Confirm Production has every env var from the table, including at
   build time.
2. Redeploy, or push to the production branch.
3. Open the deployment’s build log for the **api** service. You want a
   line like `Running migrations`.
4. If you see `Skipping migrations`, the schema was not applied.
   Production will not work until a production deploy runs migrate.

```mermaid
sequenceDiagram
  participant You
  participant Vercel
  participant Neon
  You->>Vercel: Push to production branch
  Vercel->>Neon: migrate up via DATABASE_URL_UNPOOLED
  Vercel->>Vercel: Build PWA and Go API
  Vercel-->>You: https://your-project.vercel.app
```

## Step 7 — Check that the API is alive

Visit the production domain, for example:

```text
https://your-project.vercel.app/api/health
```

You want:

```json
{ "status": "ok", "database": "configured", "version": "..." }
```

| Health result            | Meaning                                                                           |
| ------------------------ | --------------------------------------------------------------------------------- |
| `database: configured`   | `DATABASE_URL` is present                                                         |
| `database: unconfigured` | The API started without a database URL                                            |
| Deploy failed            | Check the api build log: Hobby cron, missing `AUTH_SECRET`, or a bad database URL |
| Vercel login page        | You opened a protected deployment URL, or Deployment Protection covers production |

`configured` means the URL is loaded. It does not prove a query
succeeded. Signup is the real test.

See also [`uptime.md`](uptime.md).

## Step 8 — Create your first account

1. Open the production HTTPS URL.
2. Choose **Create an account**.
3. Enter your email and click **Send code**.
4. Check that inbox for a 6-digit code. Also check spam, and Resend’s
   log if nothing arrives.
5. Save the recovery phrase somewhere safe. If you lose both the password
   and the phrase, the encrypted tasks cannot be recovered. That is
   intentional.

If the code never arrives:

- Confirm the From address in your fork matches the verified Resend
  domain.
- Confirm `RESEND_API_KEY` is set on **Production** and that you
  redeployed after adding it.
- Confirm `INVITE_ONLY=false`. Otherwise the API rejects signup for a
  missing invite, and the form has nowhere to type one.
- Check Resend’s email log.
- Check Vercel function logs. Never paste those logs into a public place
  if they might contain codes.

The signup screen can say “Check your email” even when the send failed.

After you are in, create a to-do, lock the app, unlock, and confirm the
to-do is still there.

## Step 9 — Optional custom domain

The production `*.vercel.app` domain is enough. A custom domain is nicer.

1. In Vercel: **Settings → Domains**, add `tasks.your-domain.example`.
2. Create the DNS records Vercel shows.
3. Wait for the certificate.
4. Update `PASSKEY_ORIGINS` to `https://tasks.your-domain.example`.
5. Redeploy so the new origin is picked up.
6. Sign in again on the new host. Cookies and the installed PWA are per
   origin, so the old `vercel.app` host is a different app.

If the domain’s DNS is on Cloudflare, leave the record **DNS only**
(grey cloud) so Vercel can issue the certificate and see real client
IPs.

## Step 10 — Passkeys and two-step sign-in

Passkeys bind to the exact host. After `PASSKEY_ORIGINS` is correct:

1. Sign in.
2. Open Account and add a passkey or an authenticator app.
3. Store the backup codes with the recovery phrase.

A passkey created on `your-project.vercel.app` will not work on a later
custom domain, and the reverse is also true. Add passkeys again on the
host you will keep.

## Step 11 — Reminders and cleanup

`vercel.json` already schedules:

| Path                      | When             | Job                                                     |
| ------------------------- | ---------------- | ------------------------------------------------------- |
| `/api/internal/gc`        | daily            | Purge old tombstones, expired sessions, old email codes |
| `/api/internal/reminders` | every 15 minutes | Send due reminders                                      |

Vercel calls those paths and, when `CRON_SECRET` is set, sends
`Authorization: Bearer …`. After you add or change `CRON_SECRET`,
**redeploy**. Cron keeps using the secret from the deployment that is
currently live.

On Hobby, keep the reminders schedule at most once a day, or the deploy
fails. Lists still work if reminders never run. Cleanup should still run
daily so expired sessions and old tombstones do not pile up.

Web Push also needs a VAPID key pair. Without those keys, email
reminders can still work if Resend is set up. Read Account → Reminders
before turning them on: the server then learns _when_ a reminder is due,
and the mail or push still carries no task title.

## Step 12 — Optional CLI

The local CLI can point at your instance.

```bash
cd server
go build -o dayrule ./cmd/dayrule
export DAYRULE_API=https://your-project.vercel.app
export DAYRULE_EMAIL=you@example.com
export DAYRULE_PASSWORD=…
./dayrule today
```

Prefer a credentials file over putting the password in shell history.
Details are in [`cli-mcp.md`](cli-mcp.md). If the account has two-step
sign-in, set `DAYRULE_TOTP_SECRET` or a backup code as that doc
describes.

## Step 13 — Backups

Your Neon database holds ciphertext, wrapped keys, and login emails.
Anyone with a dump still cannot read task titles, but they can try to
attack passwords offline, and they can see the emails.

Do all of these:

1. Keep Neon history and snapshots on.
2. Take your own `pg_dump` on a schedule and store it somewhere that is
   not Neon. Use the unpooled URL.
3. From the app, use **Account → Your data** to export JSON now and
   then. That export is decrypted in your browser; keep the file
   private.

A restore is: create a new database, restore the dump, point
`DATABASE_URL` and `DATABASE_URL_UNPOOLED` at it, redeploy. Practise
that once on a throwaway database before you need it. Do not restore
over the live database until you have checked the copy.

## Step 14 — Updating your instance

```mermaid
flowchart LR
  Upstream[jonhadfield/dayrule] -->|merge or rebase| Fork[Your fork]
  Fork -->|keep your From-address commit| Prod[Vercel production]
  Prod -->|migrate on production build| Neon[(Neon)]
```

1. Fetch upstream.
2. Merge or rebase onto your production branch.
3. Resolve the mail From line if upstream changes `main.go`.
4. If you changed the Hobby cron schedule, keep that local edit too.
5. Push. Vercel builds, migrates, and deploys.

Migrations are written to stay compatible with the previous deployment
during rollout. Still, take a dump before a large update.

## Troubleshooting

**Deploy fails with a Hobby cron error**  
`vercel.json` asks for reminders every 15 minutes. Hobby allows daily
cron jobs only. Use Pro, or change the reminders schedule to once a day.

**Build fails on migrate**  
`DATABASE_URL_UNPOOLED` is missing, not enabled for Build, or is
actually the pooled URL. Use Neon’s direct string.

**Health says `unconfigured`**  
`DATABASE_URL` is missing on that environment, or you did not redeploy
after adding it.

**API deploy fails after the database URL is set**  
`AUTH_SECRET` is missing or shorter than 32 bytes.

**The site asks you to log in to Vercel**  
You opened a generated deployment URL, or Deployment Protection is set
to cover production. Use the production domain, and leave production
public if this is your personal instance.

**The site loads, signup fails**  
Usually mail: unverified domain, wrong From address, or missing
`RESEND_API_KEY`. The form can still advance to “Check your email”.

**Signup says invite code is invalid**  
`INVITE_ONLY` is not `false`. Set it to `false` and redeploy. The
signup form cannot collect an invite code.

**You sign in, then appear signed out**  
You are on HTTP, or you switched host. The session cookie is `Secure`
and host-only. Use the HTTPS production URL.

**Passkeys fail**  
`PASSKEY_ORIGINS` does not exactly match the origin, or you created the
passkey on a different host. The API error text still mentions
`dayrule.app`.

**Reminders never arrive**  
Hobby cron limits, missing `CRON_SECRET` redeploy, reminders not enabled
in Account, or no Resend / VAPID keys.

**Preview URL has an empty or broken app**  
Preview deployments skip migrations unless the branch is `preview`. Use
Production for the instance you actually live on.

## What this self-hosted copy does not include

- The public `dayrule.app` accounts. Those stay on the original service.
- Native apps, unless they later accept a custom API origin.
- Dayrule’s production Firewall rules. A new Vercel project starts
  without them. For a private instance used by you alone, that is
  usually acceptable. Do not open signup to the world without rate
  limits. See [`firewall.md`](firewall.md) for the public service’s
  rules.
- Automatic mail from `dayrule.app`. Your fork must send from your
  domain.

## Short checklist

- [ ] Forked the repo and changed the Resend From address
- [ ] Hobby users changed the reminders cron to once a day, or used Pro
- [ ] Neon project created; pooled and unpooled URLs copied
- [ ] Resend domain verified; sending key created
- [ ] Vercel project imported from the fork
- [ ] Production env vars set for Build and Runtime, including
      `AUTH_SECRET`, `CRON_SECRET`, `INVITE_ONLY=false`, `PASSKEY_ORIGINS`
- [ ] Production deploy ran migrations
- [ ] Production domain opens without a Vercel login
- [ ] `/api/health` reports `database: configured`
- [ ] Signup code arrived; recovery phrase saved
- [ ] Backup plan in place

When those boxes are ticked, you are hosting Dayrule.
