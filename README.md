# Ciprian's String Theatre: Ciprian-Minodor Mitoceanu's personal website

A shoebox puppet theatre made at the kitchen table: construction paper, cardboard, felt, yarn, popsicle sticks, brass split pins, googly eyes and crayon. The machines and AI agents perform on strings, and I hold the other end.

Your ticket is a punched card. It drops in on two strings in front of the closed felt curtains and a keypunch works across it, column by column. Every hole is the real IBM 029 card code for `10 PRINT "PLACES, PLEASE!"`, the felt shows through the holes, and the chads flutter to the floor. A rubber stamp admits you, the card is flown out, the curtains part (a real cloth simulation) and the cast is lowered onto the stage: a rubber debugging duck with a magnifying glass, an old beige computer whose mouse dangles from its hand, a bug that kicks a paper bit around, and me, working a little cardboard robot on its own strings.

One lamp lights everything: your pointer. On the stage a WebGL shader lights the paper layers so each one casts soft shadows on the layers behind it. On the rest of the page, every loose piece of paper casts its shadow away from the lamp.

Everything on the page can be touched:

- **The stage.** Drag the puppets, pluck their strings, poke and pull the curtains, swing the moon and the stars on their threads, flick the trees, and flip the bug's bit between 1 and 0.
- **The page.** The nav tags hang from a bunting garland and swing. Cut-out letters hop. Cards hang from thumbtacks, and stickers can be picked up and thrown.
- **The footer.** The curtain call ends with paper roses and confetti that flutters down.

No frameworks, no build step: plain HTML, CSS and JavaScript.

## Run it locally

Browsers block fonts loaded from `file://`, so serve the folder:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Deploy

It's a static site with no build step, set up for GitHub Pages at **https://ciprian-mx.github.io/personal-website/**.

**One-time setup:** on GitHub, open the repository's **Settings**, then **Pages**, and under **Build and deployment** set **Source** to **GitHub Actions**. After that, every push to `main` runs `.github/workflows/pages.yml`, which:

1. checks that every file the pages link to exists, spelled with the same upper and lower case (`tools/check_links.py`), and stops the deploy if one doesn't. Windows ignores case in file names, GitHub Pages doesn't, so a link can work on your laptop and break online;
2. publishes just the site: the files tracked by git, without `tools/`, the README or the workflow.

Each deploy shows up on the **Actions** tab, which also has a **Run workflow** button to redeploy by hand. To run the link check yourself before pushing: `python tools/check_links.py`.

A few places know the site's address:

- `index.html` and `websites.html` give their full address in the `canonical`, `og:url` and `og:image` tags, because social networks ignore relative image paths.
- `404.html` works out where the site starts from the repository name (`personal-website`), so it keeps its styling however deep the missing address is.

If you rename the repository or move to a custom domain, update those, and add a `CNAME` file containing the domain. `.nojekyll` stops GitHub running Jekyll over the files if you ever switch the Pages source to "Deploy from a branch".

It works on any other static host too. On **Hostinger**, connect the repo (Git deployment) or upload the files to `public_html`, and set `404.html` as the custom error page.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | The punched-card ticket (loader), the shoebox stage, then the programme: meet the puppeteer, the journey, the repertoire, in rehearsal, intermission games, the TV room teaser, backstage, the stage door, the curtain call |
| `websites.html` | The TV room: 9 sites on a cardboard TV, a cardboard remote with bottle-cap buttons, and a wall of little TVs |
| `404.html` | A cut-scene page in the same style |

## How it's made

| Layer | What it does |
| --- | --- |
| `assets/js/paper.js` | The craft box: hand-cut outlines, construction-paper fills with grain, crayon and marker strokes, tape, brass fasteners, popsicle sticks, thread, googly eyes (with pupil physics), and the cut-out letters for headings |
| `assets/js/physics.js` | 3D Verlet cloth (the felt curtains: a fixed 120 Hz clock, heavy damping, pleats that keep their side, and a remembered drape they spring back to), 2D rope (the bunting), falling-paper aerodynamics (confetti and paper trimmings), the lamp, and the "toys": springs and pendulums for DOM pieces (hover, brush, drag, fling, swing) |
| `assets/js/gl.js` | Two WebGL shaders. The stage compositor lights flat paper layers as a diorama: soft shadows with penumbra from each layer onto the ones behind, lit cut edges, and per-pixel paper fibres, felt fuzz and cardboard grain. The pixel-paper shader turns low-resolution pixel canvases (games, the play-as-me world) into hand-cut paper mosaics |
| `assets/js/paperstage.js` | The diorama engine both stages run on: layers at different heights, hanging and wobbly scenery with physics, cloth curtains, the lamp, a frame-time governor, and a 2D fallback |
| `assets/js/marionette.js` | The puppets: a 14-point Verlet skeleton with six strings each, paper costumes (every limb a separate piece joined with a brass pin), googly eyes, tricks, props (the duck's magnifying glass, the computer's mouse swinging on its cable as a pendulum), the bug's bit, and a plain paper back you see when they spin |
| `assets/js/loader.js` | The punched-card ticket: IBM 029 card code, holes cut out of the canvas, chads with paper aerodynamics, the stamp, and a card that swings on its strings (push it) |

Without WebGL, or with "Lamp and shadows" turned off in Settings, the stages draw in 2D with simple shadows. With reduced motion, everything is still and the journey becomes a plain list.

## Editing content

- **Text:** everything lives in `index.html` as normal HTML, one `<section>` per act. The `data-guide` attribute on each section is the line the little hanging me says when that act comes on stage (on wide screens). Headings with `data-cut` are turned into cut-out paper letters (`data-cut="light"` for light paper, `"dark"` for dark paper).
- **The cast's lines:** `QUIPS` at the top of `assets/js/stage.js`. Each line can carry a button, for example `{ t: 'line', a: { label: 'Take a penalty', game: 'penalty' } }`.
- **Physics on a piece of the page:** add `data-toy="swing"` (hangs from a pin), `"drag"` (pick it up, it springs back), `"wobble"` or `"lift"` to any element.
- **The journey:** each scene in `index.html` is an `<li class="scene">` with a card and a painted set (inline SVG, 400 x 240). Add or remove scenes freely; the knots and the walk adapt.
- **Resume:** `resume/Resume_Mitoceanu_Ciprian_Minodor.pdf`. Replace the file and keep the name, or update the links in `index.html` (search for `resume/`).
- **Websites:** edit `assets/js/sites-data.js`. Each site needs screenshots in `assets/img/sites/` named after its `slug`:
  - `slug.webp` desktop, 800x500
  - `slug-t.webp` thumbnail, 400x250
  - `slug-m.webp` phone, 390 wide
  - `slug-long.webp` (optional) a taller desktop capture that the TV scrolls through. Set `long: true` when you add one.
  - `live: false` shows the channel as off air with a test card.
- **Photos:** `assets/img/photos/ciprian.webp` and `gus.webp`.

## Assets

The pixel sprites (tiny me in the play-as-me world, Gus, the icon grids) are text grids in `tools/sprites_src.py`. The paper textures, the sticker icons cut from those grids, the crayon cursors and the favicon are generated too:

```bash
pip install pillow numpy scipy
python tools/build_assets.py   # assets/js/sprites.js
python tools/build_craft.py    # textures, sticker icons, cursors, favicons
```

## Keyboard

- `T` (or "Play as me") turns you into a tiny paper marionette in the play-as-me world. Arrow keys or A/D walk, Space jumps, E goes through a door, Esc comes back.
- Every puppet on the stage is also a button: Tab to it and press Enter to make it perform.
- `Esc` closes windows.
- Games: `1` to `6` shoot penalties; `A` and `V` approve or veto trades; `1` to `5` pick call moves; arrows move the student flask and Space calls the judge.
- On the websites page, left and right arrows change the channel and the number keys tune directly.

## Secrets (don't tell anyone)

- Type `gus` anywhere.
- The Konami code.
- The trapdoor in the stage floor.
- The burrow at the end of the valley in the play-as-me world.
- Channel 10 on the TV (or 0, 0).
- Click the moon. It has a back.
- Tap the computer. It reboots.

## Accessibility

Every section is real HTML and works without the games or the canvas. Cut-out headings keep their text for screen readers. The cast has keyboard-focusable buttons, windows trap focus and close with Esc, and the journey becomes a plain list when motion is reduced. Motion follows the system's reduced-motion setting, and Settings (the three-dot menu) can turn animation, sound, the paper trimmings, the little hanging me and the WebGL lamp on or off.

## Credits

Code, puppets, paper art and shaders are original. Fonts are self-hosted under the SIL Open Font License (see `assets/fonts/licenses/`): Sniglet and Mali.
