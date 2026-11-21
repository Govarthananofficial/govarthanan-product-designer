# The App That Restarts Itself When It Gets Stuck

*UNBOND tracks an employment bond: days left, exit documents, salary growth. It is live on Google Play, and it learned to rescue itself from a bug I could not reproduce on demand.*

---

## The countdown nobody had

An employment bond is a promise to stay somewhere for 1 to 3.5 years. The date it ends lives in a contract, and then in your head, and then, by month eight, nowhere.

People serving a bond had no tool of their own for it. Days left, which documents to ask for on the way out, what the next salary step looks like: all of it was scattered across calendar reminders and guesses. So I built the one tool that does only that. [add real number here: how many people you saw doing it with sticky notes or calendar reminders, or the moment you noticed]

## Who I was in this project

Both people, with a clear split. I designed every screen and built the Flutter interface. For the logic (sign-in, the database, purchase checks) I wrote a spec with the stack named, and AI wrote the code to it. My job was to say what must be true, then check that it was.

That split is why this story has a Kotlin file in it: the fix for the worst bug lives below the layer I design in.

## The mess

Nobody wakes up wanting to open a bond app. They open it when something is due: a milestone, a document, a decision about leaving. So the app has to be quiet for months and exact on the one day it matters.

That is a notification problem, an offline problem and a trust problem at once. It is also a money problem, because the salary and hike tools sit behind a paid upgrade, and anything that is paid gets poked at.

## How I thought

**Sign-in.** I looked at email and password with a one-time code. The history shows I built it on 21 July and reverted it the same day. Google Sign-In only, no passwords to store, no codes to send. I kept the smaller app.

**Where the data lives.** Firebase handles the identity. Supabase Postgres holds the bond, documents and milestones. They don't talk natively, so the Supabase client takes an `accessToken` callback that hands it the Firebase ID token, and row-level security policies read the user's Firebase ID from the token's claims. One login, one database, no second account system.

**Reminders.** A scheduled local notification can only repeat one frozen sentence. "You have 212 days left" would still say 212 in a month. So the daily reminder is a real background alarm that recomputes the number each time it fires, from values cached in SharedPreferences, because that background isolate has no Riverpod and no providers.

I also decided not to ask for exact-alarm permission. Google's policy doesn't allow it for an app that isn't an alarm clock, so the app asks for nothing it could never hold, and falls back to an inexact alarm that still arrives.

## The stack, one honest line each

- **Flutter + Riverpod + go_router.** One codebase, one state pattern, and a router that can decide where you land after a cold start.
- **Firebase Auth.** Only for Google identity. The token is the product.
- **Supabase (Postgres, RLS, Edge Functions).** It enforces who sees what at the database, not in app code someone can modify.
- **flutter_local_notifications + android_alarm_manager_plus.** Local, offline, and recomputed daily.
- **Google Play Billing (in_app_purchase).** The paid upgrade. More on why the app never trusts it below.
- **Geist, bundled.** The app used to fetch its font at runtime. A security pass removed that, so it ships the font file.

## The plot twist: the timer that could not save the app

On at least one real phone, the app would hang on the splash screen at cold start and stay there until you backgrounded and reopened it.

My first fix was the obvious one: add a Dart timeout. It failed in an interesting way. A 15-second Dart watchdog, the thing meant to force navigation if startup stalled, never fired. The deadlock had frozen the whole Dart isolate. If Dart isn't running, no Dart code can rescue it.

The cause, from the comments in the code: Firebase Auth's Android token path wedging against stale Google Play Services account state. It was device-specific and outside the app's control. The `accessToken` callback runs before every authenticated request, and the splash screen also forced a refresh just to log token claims, so the fragile path was exercised twice in a row on every cold start. I removed both `forceRefresh: true` calls, and the comments say a slightly stale cached token is fine because the policies now cover both roles.

I still wanted the user never to need the workaround. So there is a watchdog in `MainActivity.kt`, a Kotlin `Timer` on its own JVM thread, which keeps ticking when Dart doesn't. If the splash hasn't resolved in 28 seconds, it restarts the process. That is deliberately later than the 15-second Dart watchdog, so Dart gets the first chance to recover gracefully.

Then the second-order problem: if the device state is persistently bad, a restart every 28 seconds is a crash loop, and Play's pre-launch report would read it as one. So it is capped at 3 restarts per 10 minutes, and the counter resets the moment the splash resolves normally.

## Smaller fights I won

- **Purchases fail closed.** A missing remote-config row used to count as "premium switched off", which gave free access to anyone offline. Now only an explicit `false` unlocks. Unknown means locked.
- **The client never grants premium.** A database trigger blocks writes to the premium columns. It is a trigger rather than a policy because a row-level policy can't see which column changed. A modified app can send whatever it likes, but only a Google-confirmed purchase flips the flag.
- **Replayed receipts.** A purchase token can only ever unlock one account, enforced by a primary key and an atomic insert. A cron job re-checks for refunds every six hours.
- **The 42501 login failure.** New users on Android failed their first database write with a Postgres 42501 (row-level security) error. The fix was to cover both the anonymous and authenticated roles in the policies, and force one token refresh right after sign-in.
- **The birthday icon.** On your birthday the launcher icon becomes your age. It is native Kotlin, driven by an alarm, because `DATE_CHANGED` isn't reliably delivered when the app process is dead.
- **Sunday counter.** A code comment records that testers at JRK asked to see how many weekends are left, not only days. That became the Days Off screen, with government holidays and a long-weekend finder.
- **Releases.** GitHub Actions builds a signed bundle. One commit has to fit Gradle into a 7 GB runner. Another stops release builds being signed with the debug key.
- **Analytics.** Clarity replays are masked app-wide.

## What shipped

Live on Google Play. Version 1.0.0+27, so 27 builds. 160 commits between 18 June and 16 November 2026.

Over 28 days to 10 November 2026, with no marketing (Play Console):
- 12 monthly active devices
- 5.0 average rating
- ₹150 in revenue from the paid upgrade

Those are small numbers, and I would rather print small numbers than invent bigger ones.

## What I'd do next

Get the first 100 real users before adding anything else. The product is wide: countdown, documents, mail generator, calculators. I'd find out which of them people actually open. [add real number here: any usage data on which screens are used]

I'd also move more of the checking into tests. There are tests for the type scale, the Thirukkural quotes and the contrast, but not for the watchdog, because it only fails on a real phone.
