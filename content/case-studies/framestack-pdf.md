# The PDF Whose Words You Can Still Copy

*FrameStack PDF: a Figma plugin that exports many frames as one PDF, picks the settings for you, and keeps the text selectable and in reading order. 49 users and 7 releases since May 2026.*

---

## The same questions, every export

Exporting several Figma frames into one PDF meant choosing a page size, a compression level and a padding, every single time. And then wondering whether the text survived, or whether the recruiter's software would see a stack of pictures.

I kept answering the same questions with the same answers. So the plugin should answer them first.

## Who I was in this project

Designer of the plugin and builder of its interface. AI wrote the logic from my spec, and the repo says so. The interesting design question was never "what should the buttons look like." It was "what should the plugin already know."

## The mess

A designer's frames are pictures. A hiring system wants words. A PDF made from images looks perfect and reads as blank. And Figma has no reading order for text: layer order is how you built the frame, not how a person reads it.

There is also a size problem. Job portals often cap uploads (2 MB is common), and a retina export of five A4 pages does not fit.

## How I thought

**A settings screen.** Page size, quality, padding, links, cover: every export starts with a pile of decisions. The code shows I started there. The saved-settings loader still maps older names (compression modes, goals called "client-deck", "email-ready", "full-quality") onto the current ones, so people who used the old version don't lose their settings. [add real detail here: what made you drop the old settings screen]

**Goals by name.** The plugin now has four: Job application, Client, Email and Print. Each one sets page size, quality, padding and a size limit together.

**Guess the goal from the pages.** On top of that, if every page is shaped like A4 or US Letter, the plugin assumes a job application, sets A4, no margin and a 2 MB limit, and lowers image quality only if it needs to. You can change everything, but the first click is already right.

## The stack, one honest line each

- **Figma plugin API (two halves).** `code.js` can touch the document but has no UI. `ui.html` has the UI but can't touch the document. They talk through messages.
- **pdf-lib.** Builds the PDF in the browser: pages, hidden text, link areas, bookmarks, page numbers. It is loaded from a CDN, which is why the manifest names two allowed domains and nothing else.
- **Noto Sans, only when needed.** A PDF's built-in font can't draw every character (₹ for example). Embedding a Unicode font for every export would add weight, so it's loaded only when a page has a symbol the plain font can't hold.
- **AES-256, with RC4 as a fallback.** Password-protected PDFs use the stronger encryption where the browser allows it.

## The plot twist: layer order is not reading order

A PDF made from pictures looks right and reads as blank, so every page gets a real, invisible text layer on top of the image. The catch is the order. Figma exposes text boxes with their bounds, but layer order is how you built the frame, not how someone reads it. Paste a two-column resume in layer order and the lines interleave. [add real detail here: the page that first showed you the problem]

So the plugin works the order out itself: find the widest gap, split the page into columns there, then rows, and repeat inside each part. A two-column page reads down the left, then down the right, the way a person reads it.

There is a second, quieter trap in the sandbox. The code comment says large typed arrays freeze the plugin's runtime (QuickJS), so image data is sent in 16 KB slices. Large selections are also exported one frame at a time above a set count, to avoid memory spikes. Both only matter with big files, which is exactly when you don't want to find out.

## Smaller fights I won

- **Links keep working.** Text links and prototype clicks that open a URL become clickable areas. A prototype click that goes to another frame becomes a jump to that page. On a single line of text, only the linked words are clickable, not the whole line.
- **Checks before and after.** Each page shows how many text layers and links it has, and warns about pages with no text, icon fonts that copy as odd symbols, text outside the frame and text under 6 px. After export, the result screen previews the exact text a reader will copy.
- **Passwords done properly.** You type it twice, and the rules tick off as you type (8 characters, a capital, a number, a symbol). The result screen shows it for locked PDFs, so you can see what you just locked the file with.
- **Messy input accepted.** A typed ".pdf" and illegal characters in the file name are cleaned up for you.
- **Memory.** Pages, order and settings are remembered per Figma file, so the second export is one click. The last 15 exports are kept and can be downloaded again.
- **Page numbers** print at the bottom right, as a small "1 / 3". That got its own fix commit.

## What shipped

Live in Figma Community. 7 releases since May 2026 and 49 users. 16 commits, 21 May to 15 November 2026. There is no build step: it runs from `code.js` and `ui.html` as they are.

## What I'd do next

Find out what the 49 users actually export. If most of it is resumes, the Job application mode should become the whole product and the rest should hide. If it is client decks, it should be the other way round. [add real number here: Figma Community install or run counts, and any user feedback]

I'd also test reading order against the ugly cases: overlapping columns, text on top of images, right-to-left text. I haven't verified those, so I won't claim the widest-gap rule handles them.
