# Fisiopasion website

Static site plus a small Node server for the booking form. No build step, no npm dependencies.

## Run it

```bash
cd fisio-pasion
npm start            # http://localhost:4173   (PORT=5000 npm start to change the port)
npm run bookings     # list the requests received so far
```

Needs Node 18 or newer. Open `index.html` directly and everything works except sending the form, which needs the server.

## Structure

```
index.html            all sections and the booking form markup
css/styles.css        the whole design (colours and type are variables at the top)
js/config.js          clinic details: WhatsApp, phone, links, API url   <- edit first
js/data.js            services, prices, team, opening hours             <- single source of truth
js/i18n.js            all Albanian and English text, plus the intake question lists
js/main.js            language switch, services list, team, open/closed badge, hero spine drawing
js/motion.js          all GSAP animation (load intro, scroll reveals, needle, header). Skipped for reduced motion
js/booking.js         the four-step form: validation, slots, review, submit, fallbacks
server.js             static files + POST /api/booking (validates, stores, optional webhook)
assets/img/           clinic photos go here (see assets/img/README.md)
assets/vendor/        GSAP and ScrollTrigger, bundled so the site works offline
assets/fonts/         Sora (headings, nav, buttons) and Hanken Grotesk (text), self-hosted (the Newsreader files are no longer used and can be deleted)
data/bookings.jsonl   created on first request, ignored by git
```

`server.js` reads `js/data.js` and `js/i18n.js`, so the form and the server validate against the same services, hours and answer lists. Change a price or an opening hour in `data.js` only.

## Booking form

1. Service and therapist
2. Date and a start time. Times are generated from the opening hours and the service length, never in the past, never on Sunday.
3. Intake: urgent-signs screen, areas, duration, intensity, triggers, scans, earlier physio, conditions, goal
4. Contact details, preferred channel, consent, and a review of the request

If any of the urgent-signs boxes is ticked the form shows a warning to call 112 and flags the request (`"flagged": true`). It does not block sending.
It is a request, not a confirmed appointment: the clinic confirms by phone or message. If the server cannot be reached the visitor gets a fallback panel with retry, copy, WhatsApp (when configured) and Easybook.

### Getting requests to the clinic

Requests are written to `data/bookings.jsonl`. To be notified, set a webhook that accepts `{"text": "..."}` (Slack, Make, Zapier, ntfy):

```bash
NOTIFY_WEBHOOK_URL="https://..." npm start
```

For email, add a mail library in `notify()` in `server.js`.

## Before it goes live

- [ ] Real photos in `assets/img/` (at least `hero.jpg`) and permission to use them
- [ ] Phone and WhatsApp in `js/config.js`
- [ ] Clinic approves the service descriptions and the intro text (marked TODO on the page)
- [ ] Confirm the 3,200 L package price: per session or for the whole package
- [ ] Therapist specialties and photos
- [ ] Privacy policy link and a decision on how long booking data is kept. The intake answers are health information: store them somewhere private, not on a public host, and delete them when no longer needed.
- [ ] Hosting: the server needs a Node host (or move `/api/booking` to a serverless function). Serve over HTTPS.
- [ ] Remove the TODO notes (search for `class="todo"` in `index.html`)

## Design notes

Clinical but warm. Sora for headings, navigation and buttons, Hanken Grotesk for body text. Palette from the logo: navy `#17306b` for text and structure, orange `#f28c28` reserved for the main action, a cool off-white page and a pale blue "mist" for alternate sections. Colours and radii are variables at the top of `css/styles.css`.

The logo is redrawn as vector in the header (`.brand` in `index.html`): navy wordmark with the gold dotted spine in the "I" slot and the teal shoulder arcs above it, as in the original. The original `assets/logo.jpg` is only 150 x 150 px, so it blurs on retina screens; ask the clinic for the source file and approval of this redraw. `assets/logo-mark.svg` is the favicon.

The hero figure is a line-drawn spine inside a goniometer dial, built in `buildSpine()` in `js/main.js` (no image needed). Its needle sweeps as you scroll the hero, like measuring range of motion.

Motion (`js/motion.js`, GSAP + ScrollTrigger): the load intro builds the logo, headline, spine and facts panel; on scroll the service bars grow, the four steps connect one by one, package dots fill, team avatars pop in; the header shows a scroll-progress line, hides on scroll down and marks the current section. Everything is visible without JavaScript and switched off for visitors who prefer reduced motion.

Other structure carries information: service rows show session length as a bar, packages show sessions as dots, the four steps are a real sequence, and the pain slider's track runs from calm to strong.
