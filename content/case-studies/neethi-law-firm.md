# A Law Firm Website That Refuses to Lie About Your Enquiry

*Neethi Law Firm: a five-page site for a Chennai firm of advocates, twelve practice areas explained in plain words, and an enquiry form that is honest about what it can't do yet.*

---

## "Nandambakkam, opposite Chennai Trade Centre"

That phrase is the first thing a stranger needs. Neethi Law Firm is a Chennai firm of advocates acting for individuals, families and businesses, and most people who look it up are not browsing. They have a property dispute, a family matter or a notice in their hand, and they are searching for someone close by.

The site had two jobs: explain twelve areas of law without sounding like a statute, and let a worried person ask for a consultation.

## Who I was in this project

Designer and builder, through my studio, Salkom Design Studio. I designed all five pages and built them; AI wrote the behaviour from my spec. It was a client project, so the brief came from the firm and the decisions about what to say and how to say it came from me. [add real detail here: how the client brief arrived and who you talked to at the firm]

## The mess

Legal websites tend to open with a gavel and close with a disclaimer. A person with a legal problem is already anxious, and then has to decode "Corporate & Commercial" and "Arbitration & ADR" to find out whether this firm can help.

Twelve practice areas is too many for a menu and too useful to hide.

## How I thought

**A docket, not a menu.** The practice areas live in a "docket": a list of rows, like a court list, that expand in place and filter by type of matter. It borrows the shape of something a legal person already recognises, and it lets a visitor skim twelve areas in one column and open only the one that is theirs.

**One list, written once.** The twelve areas live in one array in the script, and every enquiry form on every page builds its dropdown from it. Add a thirteenth area in one place and every form updates.

**A pop-up for the consultation.** Any button marked as a consultation opens the same dialog, and pre-selects the practice area the visitor was looking at.

**Plain-language checks.** The form checks only what a person can fix: a required field, an email shape, a phone number of at least seven digits. The messages say what is wrong in words.

## The stack, one honest line each

- **Static HTML, CSS and one JavaScript file.** Five pages, no framework. The firm needs fast pages and nothing to maintain.
- **Bootstrap 5.** Layout and grid, so the responsive work goes into the design.
- **GSAP + ScrollTrigger.** Text reveals and scroll-linked motion. Values follow the scrollbar rather than playing once. It is all guarded: if the libraries fail to load or the visitor prefers reduced motion, the site shows everything and animates nothing.
- **Fraunces and Inter.** A serif for the voice of a firm, a plain sans for reading.
- **Remix Icon, and an embedded Google Map.** The map sits next to the address, and the pin drops onto the office as it scrolls into view.

## The plot twist: no endpoint, so no "thank you"

A contact form has a hidden requirement: somewhere to send the enquiry. This site is static and has no server, and the form's endpoint setting is empty.

The easy move is to show a green "Thank you, an advocate will respond" and send nothing. It looks finished. For a law firm it is the worst bug there is: a person with a deadline believes they have been heard.

So the form does the opposite. If no endpoint is configured, it checks the fields, then says plainly that it could not send the enquiry online and tells the visitor to come to the office in Nandambakkam. The code comment states the rule: "nothing is sent and success is never claimed." The moment an endpoint is added, the same code posts the form and shows success only on a real response.

## Smaller fights I won

- **Focus.** The consultation dialog moves focus in, traps it, closes on Escape, and returns focus to the button that opened it.
- **Accordion that keeps the page honest.** After a docket row expands, ScrollTrigger is refreshed so the scroll animations below it still line up.
- **Errors that talk to screen readers.** Invalid fields get `aria-invalid` and a described-by message, and focus jumps to the first one.
- **Local search words.** Each page title and description names the area, the firm and the landmark: "advocates in Nandambakkam, opposite Chennai Trade Centre."

## What shipped

A five-page site live on Netlify: Home, About, Team, Careers and Contact, with twelve practice areas, the docket, the consultation pop-up, a map and the enquiry form. It was built in October 2026.

I don't have enquiry numbers for it. [add real number here: enquiries received, or anything the firm has told you]

## What I'd do next

Connect the form to a real endpoint, because the honest error is a stopgap and not a product. It would be the first thing a visitor feels, so it comes first. After that, real photographs for the team page, where there are illustrations at the moment, and a short case-type guide for each practice area, since "what happens next" is what an anxious visitor is really asking.
