# Teaching AI to Grade a Judgement Call, Without Letting It Be Cheated

*UXORA is a Flutter app that hands you a realistic product scenario every day, asks you to choose and explain why, and has AI score your reasoning. It is still in development, payments run in Razorpay test mode, and most of the story is about stopping people (including me) from gaming it.*

---

## Practice needs a question worth answering

People learning UX can read about research and flows for months and still freeze when someone asks, "We can ship one: the rebooking flow or the seat-map fix. Which?" Real design work is a choice under pressure, with a reason attached.

That is hard to practise on your own, because nobody grades your reasoning. UXORA gives you one realistic scenario a day, asks you to pick an option and write why, then scores the why.

## Who I was in this project

Designer, and builder of the screens. The logic (scenario generation, scoring, payments and the database rules) was written by AI from my spec. The repo also holds three long review documents (a system audit, a scenario review and a design audit), which is how I checked what had actually been built.

## The mess

An app that asks AI to grade people has four ways to go wrong:

1. People can lie to the AI in the answer box.
2. People can exploit the rules around it (free plan, daily cap, premium).
3. The scenarios can repeat, or all be the same kind of problem.
4. The scores can lie. One lucky answer shouldn't label you "weak at systems thinking."

## How I thought

**Where does the intelligence live?** Not in the app. The Flutter app only talks to Supabase; the AI calls happen in Edge Functions. The app can't contain the key and can't be modified to change a score.

**Two models, two jobs.** Evaluating an answer is short and frequent, so it uses Claude Haiku 4.5. Generating a scenario is long and has to be good, so it uses Claude Sonnet with thinking switched off. The scenario review file keeps eight real generations for me to read by hand.

**Don't ask the model to be varied. Enforce it.** Each generation is a stateless call with no memory of what you saw before, so a prompt that says "vary it" can't work. The server picks the product type (finance, health, travel, one of 51 in a flat pool), picks the decision structure, and passes them to the model as instructions. A rule says at least six distinct shapes in every ten, and no shape more than twice. A cheap word-overlap check (Jaccard similarity, no extra AI call) rejects near-duplicates.

**Don't trust a single score.** Skill scores use a moving average, and the code comment works out the arithmetic: after three attempts the first answer still carries about 49% of the weight, after five about 24%. So "weakness" needs five pieces of evidence, not three, and the Dart and TypeScript constants are kept in sync on purpose.

## The stack, one honest line each

- **Flutter + Provider + go_router.** One codebase, state that is easy to read, and a router that handles the logged-out redirect.
- **Supabase (Postgres, RLS, Edge Functions, Auth).** The rules live in the database. The 35 migrations are in version control, which was not always true: the first audit says the schema and functions originally existed only in the deployed project.
- **Claude (Haiku for scoring, Sonnet for scenarios).** Scoring and writing. Never the source of truth for who has paid.
- **Razorpay.** Indian payments, in test mode for now.
- **fl_chart.** The skill map is a radar chart.

## The plot twist: a trigger that blocked the wrong person

Early on I closed the biggest hole: users could update their own profile, and `plan_tier` was a column on it. A user could have promoted themselves to the top plan. Row-level security works per row, not per column, so I could not narrow the policy. A `BEFORE UPDATE` trigger now raises error 42501 unless the caller is the service role, which only the payment-verifying function uses, after Razorpay's signature checks out.

Then I built the same protection for XP and streaks, and later added a cycle-completion bonus. The bonus never arrived, in production, every time. The cause is subtle and the migration explains it well: the function granting the bonus is `SECURITY DEFINER`, but that doesn't change what `auth.role()` returns. It still said "authenticated", so my own trigger blocked my own bonus.

The fix is a transaction-local flag (`set_config(..., true)`) that the trigger trusts. It lasts for one transaction, can't leak to other queries, and the value being written is computed inside the function, so it isn't a general bypass.

## Smaller fights I won

- **The daily cap race.** Two simultaneous requests could both read the same count and both get through, so a user could exceed the daily cap by one. The fix is a single atomic Postgres statement (`INSERT … ON CONFLICT DO UPDATE … WHERE … RETURNING`) that Postgres serialises itself.
- **Charged twice for one scenario.** A user who generated a scenario and then submitted an answer was using up 2 of their daily slots for 1 completed scenario. The slot is now consumed only at generation time, and evaluation just checks that the scenario belongs to the user.
- **Prompt injection.** The user's reasoning is capped at 2,000 characters and wrapped in delimiters, with the model told that everything between them is untrusted data, never instructions.
- **Payments.** The order amount must equal the price the server holds for that plan, and verifying the same payment twice returns the same answer instead of granting twice. A payment ID can only be used once.
- **Rollover without a cron.** The 28-day cycle rolls over lazily, when the app loads or an answer is submitted, so there is nothing scheduled to forget.
- **Release build.** One commit title says it all: "Fix release network permission." Debug builds worked, so I found out in release.
- **Delete account.** There is an Edge Function and a confirmation step on the profile screen.

## What shipped

Still in development. Flutter app with daily scenarios, a choose-and-explain flow, AI feedback, a skill map, 28-day cycles, XP and streaks, challenges, referrals, leaderboards and a certification. 5 Edge Functions and 35 migrations. 35 commits, 27 July to 16 November 2026. Payments are in Razorpay test mode and I have no users to report yet. [add real number here: testers, scenarios completed, or waitlist]

## What I'd do next

Put it in front of ten people who are learning UX and read their answers. Everything above is about protecting scoring from abuse, and none of it tells me whether a score is *right*. I have eight scenarios I reviewed by hand and no evidence yet that a learner trusts the feedback.

I'd also add a human-review path for scores someone disputes, and I'd stop calling the app finished until a stranger has paid for it.
