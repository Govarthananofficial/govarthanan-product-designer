# I Wrote 617 Animations, Then Wrote a Court to Stop Them Changing

*SDS Motion Forge: CSS animations you add with one class name. 2,300+ organic npm downloads, zero paid marketing, and a build that fails if I break anything someone already uses.*

---

## The fifth time I wrote the same fade

I kept needing the same animations on different projects: a headline that rises, a card that lifts, a button that presses. Each time I wrote them again, slightly differently, slightly worse. Eventually the honest move was to write them once and put them somewhere I could install.

That was May 2026. The first commits are called "First Commit", "Second Commit" and "changes". Nobody could tell this would turn into a project with a written specification.

## Who I was in this project

Designer first. I designed every effect and the rules they follow. For the logic (the build scripts, the checks, the engines) I used AI, and the commit history is honest about it: some early commits are literally named after the tools. My job turned out to be the part AI can't do for me: deciding what a good animation is, and what must never change.

## The mess

A library of one file doesn't stay a file. Between May and November the count grew past 177 in v4.0.3, then 245 more arrived in v5.0.0, then more again, until it reached 617. Every one of them was a promise: someone has put `sds-fade-up` on a page and expects it to behave the same next year.

That promise is the hard part. Adding animations is easy. Not breaking the ones you already shipped is the whole job.

## How I thought

**One class is the whole API.** If you need JavaScript to use an effect, I have failed. Scripts are optional and only add things. If a script doesn't load, content must still be visible.

**The compositor is the budget.** An animation may move, fade, filter and clip. It may not make the browser re-layout the page. Older effects broke that rule (they animate things like `letter-spacing` and `width`), so they sit in a frozen quarantine file with the exact properties each one is allowed to keep. The list never grows.

**The published tarball is the contract.** I rejected "be careful" as a plan. Care doesn't scale to 600 effects.

**Respect is not optional.** Every animating class must be neutralised under `prefers-reduced-motion`, with content fully visible. A script checks it; I don't.

## The stack, one honest line each

- **Plain CSS with PostCSS.** The product is a stylesheet, so the toolchain is as small as I could make it.
- **A registry (JSON).** It is the single source of truth. Docs, IDE snippets, framework wrappers and the `llms.txt` files are all generated from it, so they can't disagree.
- **W3C design tokens.** One token file generates the CSS variables, a TypeScript module and a Figma export. Editing generated output fails the build.
- **Playwright + GitHub Actions.** Visual baselines, accessibility, performance and size budgets, on a matrix of Node versions.
- **GSAP + Lenis on the docs home page only.** The library itself doesn't need them. The docs site is a place to show motion.

## The plot twist: nothing removed, nothing changed, and a machine to prove it

Version 5 was a big rebuild: a motion token scale, a registry, category bundles, framework wrappers, 245 new effects. And I wanted to promise users "nothing changes for you."

I could not honestly make that promise by looking at the diff. So `verify-against-published.js` takes the real v4.0.3 tarball from npm, committed as a baseline, and compares it to every build: every selector, every keyframe, every computed duration, easing, delay and fill mode, after resolving variables on both sides. Any difference fails the build unless I have written an approval into `approved-deviations.json`.

There is exactly one approved deviation, and it is a bug fix, written down with a reason and a date, and "revert = delete the rule and this entry."

## Smaller fights I won

- **Physics, not guesses.** The 13 physics text effects are generated from equations: damped spring, restitution, damped pendulum, angular momentum, slosh modes. The script samples each system, simplifies it, and writes it as a CSS `linear()` easing curve. The browser plays real physics on the compositor, and browsers without `linear()` get a cubic-bezier fallback.
- **No repeats.** I replaced four candidate effects because they were too close to existing ones. A script plays every effect for 28 frames in Chrome and compares the motion. The nearest existing effect to every new one is at least 0.95 away.
- **Things that were wrong.** An audit file lists them plainly: the canonical URL pointed at a page that returned 404; the README told people to install wrapper packages that aren't on npm; a "2,000+ users" claim was really all-time downloads (2,317 at the time, 13 in the last 30 days), so I removed it as a user claim; the share image advertised classes that don't exist.
- **Cache.** `/dist/*` was cached as immutable for a year on file names that don't change, so everyone would have had stale CSS after each deploy.
- **Honest JavaScript.** Seven cursor-reactive effects need the 7 KB engine. The README stopped saying "zero JavaScript."
- **Findable by people and machines.** Every effect has its own static page, a Markdown twin, and entries in generated `llms.txt` files.

## What shipped

Live on npm. v5.1.1, 617 animations, 117 text effects (13 of them physics), per-category bundles, a motion spec and tokens, packages for Tailwind, React, Angular and Web Components in the repo (not published yet, and the README says so), and IDE snippets.

2,300+ organic npm downloads. Zero paid marketing. 136 commits, 20 May to 19 November 2026.

## What I'd do next

Publish the framework wrappers, since I wrote them and then told users honestly they weren't out. Find out whether anyone uses the physics effects at all, since I'd rather know than assume. [add real number here: a real adopter, site or repo using it]

And decide what "done" means for a library that can always grow. A cap and a style guide might serve users better than effect number 700.
