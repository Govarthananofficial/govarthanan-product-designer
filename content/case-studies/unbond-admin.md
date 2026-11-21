# A Dashboard With One User, Built Like It Has a Thousand Attackers

*The control room for UNBOND: users, premium, banners, push notifications. Only I can log in, so I made logging in the hardest thing to do.*

---

## Why a one-person tool needed a security audit

UNBOND is live on Google Play. Somebody has to grant premium, send a push notification to everyone, replace the daily quote, and read the messages people send through Contact Us. Doing that by editing database rows works for about a week.

So I built a dashboard. It has one user, me. That sounds like a reason to relax. It is the opposite. A tool that can grant paid features and message every user is the most valuable door in the whole system, and it sits on a public URL.

## Who I was in this project

Designer first. I laid out the dashboard (greeting header, KPI cards, a live pulse dot, a signups list with a "New" badge) and built the React front end. The Edge Functions behind it were written by AI from a spec where I named the stack and the rules, and I reviewed what came back. The security rules below are in the code and in the commit history; [add real detail here: which of them you asked for and which came out of the audit].

## The mess

Everything the dashboard touches lives in the UNBOND Supabase project: profiles, banners, document templates, quotes, remote config, push notifications, contact messages. The app reads them; the admin writes them.

The first version was a template with a login. The first deployment did not even work: one early commit says "Netlify was serving raw source, never building." I had no build command, so the live site was my unbuilt files. It took a `netlify.toml` to make the real site exist.

## How I thought

**Why not Firebase for the admin login?** The app uses Firebase because users have Google accounts. The admin is one person. Adding an admin role to Google identity meant another set of claims to trust. A separate login with its own password and its own signed session is smaller, and I can make it strict. The login even rotates on the phone number, not only the password.

**Where does the session live?** In memory, on purpose. Not localStorage, not sessionStorage. If the page is ever hit by cross-site scripting, a token in storage can be read and reused later. A token in memory dies on refresh. The cost is logging in again, which for a one-person tool is cheap.

**What does every action go through?** 23 Edge Functions, one per action (list users, grant premium, upsert banner, send notification and so on). Every privileged one checks the session token before touching the database.

## The stack, one honest line each

- **React 19 + Vite + Bootstrap + TypeScript.** A fast, familiar admin shell. It has the form, table and modal parts already.
- **Supabase Edge Functions (Deno).** The server side. Deno ships Web Crypto, so hashing and signing need no extra package.
- **PBKDF2-SHA256 for passwords, HMAC-signed tokens for sessions.** Built on the platform's own crypto, with nothing third-party to vendor or trust.
- **Netlify.** Static hosting with strict headers.

## The plot twist: the audit on 31 October

Before the app got real users, I audited my own tools. The result was a list of things that were fine in a demo and wrong in public:

- **CORS was `*`.** Any website could try calling the functions. Now only the dashboard's own origin is allowed.
- **A stranger could lock me out.** Failed logins used to count against the account, so guessing from anywhere could lock the real admin out. Now five failures in fifteen minutes block that IP only. A higher account-wide limit still backs it up against guessing from many IPs.
- **Hashes could age.** The iteration count is stored inside each hash. Old hashes keep working, and the next good login re-hashes them at the current strength.
- **Timing.** Comparing the phone number with `===` stops at the first wrong character, which leaks how close a guess was. Now it compares in constant time.

Then a second pass on 16 November:

- **Wrong IP.** The client IP is taken from `cf-connecting-ip`, then the last `x-forwarded-for` entry, because earlier entries can be set by the caller.
- **Fake images.** Uploaded banner and push images are checked by their real bytes: PNG, JPEG or WebP, max 2 MB. A renamed file is rejected.
- **Search injection.** Filter syntax is stripped from search text before it reaches Supabase's `.or()`.
- **Silent failures.** If writing the audit log fails, it logs a console error and does not fail quietly.

## Smaller fights I won

- Replaced the browser's `confirm` and `alert` with modal dialogs and toasts, so destructive actions get a proper confirmation step.
- One migration replaced fixed `hike_year1–3` columns with a JSON array of hikes, so any number of salary steps fits.
- The "Not set up yet" state looks identical to "wrong password", so an attacker can't tell whether credentials exist.
- Headers: no framing, no indexing, no referrer, and a CSP that only allows the UNBOND Supabase project.

## What shipped

A working admin: dashboard stats, users with premium grant and revoke, earnings, banners, quotes, document templates, remote config, push notifications with images, salary details and contact messages. 16 commits, 30 June to 16 November 2026.

It runs the live UNBOND app. [add real number here: how many admin actions or broadcasts you've run]

## What I'd do next

Two-factor for the login. A real audit log screen, since the audit table exists but I only read it in the database. And I'd put the premium grant behind a second confirmation, because it is the most powerful button in the whole system.
