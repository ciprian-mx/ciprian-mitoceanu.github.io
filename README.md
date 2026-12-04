# Ciprian's String Theatre: Ciprian-Minodor Mitoceanu's personal website

A marionette theatre where the machines and AI agents perform on strings and I hold the other end. The show starts after a rehearsal: the site "trains" for 100 epochs on a board hung in front of the closed curtain while a pixel portrait denoises out of static. Then the board flies out, the curtain parts and the cast is lowered onto the stage: a wizard, a chef, a footballer and me, holding the control bar of a little AI agent. You can drag them around by the body, poke them to make them perform, and find out who is under the trapdoor.

The rest of the page is the programme: the journey so far as a scroll-driven walk through nine painted scenes, the repertoire of projects, the research in rehearsal, five intermission games, a TV wall for the websites, and a curtain call at the end where you can throw roses.

No frameworks, no build step: plain HTML, CSS and JavaScript. The puppets are real physics (Verlet integration with string constraints).

## Run it locally

Browsers block fonts loaded from `file://`, so serve the folder:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Deploy

It's a static site, so any static host works.

- **GitHub Pages:** Settings, then Pages, then deploy from the `main` branch, root folder. `404.html` is picked up automatically.
- **Hostinger:** connect the repo (Git deployment) or upload the files to `public_html`. Set `404.html` as the custom error page if you want the cut-scene joke.

After deploying, change the `og:image` meta tags in `index.html` and `websites.html` to absolute URLs (for example `https://your-domain/og.png`). Social networks ignore relative image paths.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Rehearsal (loader), the stage, meet the puppeteer, the journey, the repertoire, in rehearsal, intermission games, the TV wall teaser, backstage, the stage door, the curtain call |
| `websites.html` | The TV wall: 9 sites as channels, with a remote control |
| `404.html` | A cut-scene page in the same style |

## Editing content

- **Text:** everything lives in `index.html` as normal HTML, one `<section>` per act. The `data-guide` attribute on each section is the line the little hanging me says when that act comes on stage (on wide screens).
- **The cast's lines:** `QUIPS` at the top of `assets/js/stage.js`. Each line can carry a button, for example `{ t: 'line', a: { label: 'Take a penalty', game: 'penalty' } }`.
- **The journey:** each scene in `index.html` is an `<li class="scene">` with a card and a painted set (inline SVG, 400 x 240). Add or remove scenes freely; the knots and the walk adapt.
- **Resume:** `resume/Resume_Mitoceanu_Ciprian_Minodor.pdf`. Replace the file and keep the name, or update the links in `index.html` (search for `resume/`).
- **Websites:** edit `assets/js/sites-data.js`. Each site needs screenshots in `assets/img/sites/` named after its `slug`:
  - `slug.webp` desktop, 800x500
  - `slug-t.webp` thumbnail, 400x250
  - `slug-m.webp` phone, 390 wide
  - `slug-long.webp` (optional) a taller desktop capture that the TV scrolls through. Set `long: true` when you add one.
  - `live: false` shows the channel as off air with a test card.
- **Photos:** `assets/img/photos/ciprian.webp` and `gus.webp`.

## The marionettes

`assets/js/marionette.js` holds the puppets: a skeleton of 14 jointed points, sticks between them, six strings to a control bar, costumes for each character and their tricks (wave, hop, bow, conduct, cast, flip, kick). The stage (`stage.js`), the journey walk (`journey.js`), the curtain call (`curtaincall.js`), the guide (`guide.js`) and the headshot all use the same engine.

## Pixel art

The machines (rehearsal board, games, pixel mode, icons, cursors) are pixel art. All sprites are text grids in `tools/sprites_src.py`. After editing them, rebuild:

```bash
pip install pillow
python tools/build_assets.py
```

This regenerates `assets/js/sprites.js`, the PNG icons and cursors, and the favicons. The pixel scenery is drawn in code in `assets/js/scene.js`.

## Code map

| File | Role |
| --- | --- |
| `assets/js/core.js` | Settings, pixel helpers, animation ticker, sound, windows that fly in on ropes, toasts, curtain transitions, cursor effects |
| `assets/js/header.js` | The batten: hanging nav signs that swing, menus, sound, the Bucharest clock |
| `assets/js/marionette.js` | Puppet physics, costumes and tricks |
| `assets/js/stage.js` | The hero stage: backdrop, footlights, the cast, dragging, the trapdoor |
| `assets/js/loader.js` | The 100-epoch rehearsal and the curtain opening |
| `assets/js/journey.js` | The scroll-driven walk through the journey |
| `assets/js/guide.js` | The little hanging me on the right |
| `assets/js/curtaincall.js` | The footer: bows, applause and roses |
| `assets/js/world.js` | The pixel play (press T) |
| `assets/js/gus.js` | Gus |
| `assets/js/games/*.js` | Penalty kick, Risk gate, Call grader, Distillery, Sort race |
| `assets/js/main.js` | Wiring for the home page |
| `assets/js/tv.js` | The TV wall |

## Keyboard

- `T` (or "Play as me") turns you into a 24-pixel marionette in the pixel play. Arrow keys or A/D walk, Space jumps, E goes through a door, Esc comes back.
- Every puppet on the stage is also a button: Tab to it and press Enter to make it perform.
- `Esc` closes windows.
- Games: `1` to `6` shoot penalties; `A` and `V` approve or veto trades; `1` to `5` pick call moves; arrows move the student flask and Space calls the judge.
- On the websites page, left and right arrows change the channel and the number keys tune directly.

## Secrets (don't tell anyone)

- Type `gus` anywhere.
- The Konami code.
- The trapdoor in the stage floor.
- The burrow at the end of the valley in the pixel play.
- Channel 10 on the TV (or 0, 0).

## Accessibility

Every section is real HTML and works without the games or the canvas. The cast has keyboard-focusable buttons, windows trap focus and close with Esc, and the journey becomes a plain list when motion is reduced. Motion follows the system's reduced-motion setting, and Settings (the three-dot menu) can turn animation, sound, the cursor trail and the little hanging me on or off.

## Credits

Code, puppets and pixel art are original. Fonts are self-hosted under the SIL Open Font License (see `assets/fonts/licenses/`): Rye, Alegreya, VT323 and Pixelify Sans.
