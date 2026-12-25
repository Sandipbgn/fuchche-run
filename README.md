# Fuchche Run

A 3D endless runner for phone and desktop browsers. Fuchche, a cheeky kid in daura suruwal, runs through a Nepali street while his mom chases him with a slipper.

**Play:** <https://fuchche-run.syntaxkitchen.com>

About 10 MB, built with Three.js, with no build step.

## Run it locally

```sh
cd spike
python3 -m http.server 8123
```

Open <http://localhost:8123/>. Add `?fps` to show the frame rate. Serve only the `spike/` folder.

## Controls

| Action | Phone | Keyboard |
|---|---|---|
| Change lane | Swipe left or right | Left / Right, or A / D |
| Jump | Swipe up | Up, W or Space |
| Roll, or drop fast in the air | Swipe down | Down or S |
| Pause or resume | Pause button | P or Esc |
| Start or restart | Tap the button | Enter or Space |

## How it plays

- **Score:** distance times the multiplier, which rises by one every 300 m, up to x9. Each five-rupee note adds 5 points times the multiplier.
- **Speed:** starts at 20 m/s and climbs to 38 m/s. Every obstacle combination leaves a way through.
- **Mom:** clipping a vehicle brings her close; clipping another within 4 seconds means she catches him. After 150 m she also throws the slipper: the target lane flashes red first.

| Obstacle | What to do |
|---|---|
| Striped barrier, parked motorbikes | Jump |
| Welcome banner (स्वागतम्) | Roll |
| Taxi | Change lane, or jump onto the roof |
| Truck, Safa tempo | Change lane, or use the ramp if a truck has one |
| Oncoming bus, auto-rickshaw or motorbike | Change lane |

| Power-up | Effect | Lasts |
|---|---|---|
| Momo | Doubles the multiplier | 10 s |
| Chiya | Speed boost, smashes through obstacles | 5 s |
| Changa (kite) | Flies above the street over a trail of notes | 7 s |
| Dhaka topi | Survives one crash | 25 s, or until used |
| Sel roti | Pulls in nearby notes | 10 s |

## Files

```
spike/                the game; only this folder is served
  index.html          page, menus and score display
  game.js             rules, controls, camera, animation, sound
  art.js              street, vehicles, power-ups, notes and sky, drawn in code
  lines.js            what Mom and the boy say, with English subtitles
  hero.js             loads the characters
  assets/             finished characters, music, effects and voices
  tools/              authoring tools, not needed to play
character/heads/      head, hand and hair models the characters are built from
```

## Characters

Both characters are invented and not based on real people. Heads, hands and hair start from the free MakeHuman models and are shaped in Blender (`character/heads/heads.py`, which needs the MPFB add-on and the MakeHuman system assets). `spike/tools/sculpt.js` adds the clothes, and `bake.mjs` writes compact files to `assets/`, so nothing is built while playing.

To rebuild, serve `spike/` on port 8123, then run this (needs Google Chrome and `playwright-core`):

```sh
cd spike
node tools/bake.mjs
```

`tools/preview.html?c=boy` (or `?c=mom`), `tools/vehicles.html` and `tools/note.html` show the models close up.

## Sound

Voices are made with Gemini text-to-speech; the music is a Nepali folk track made with Gemini (Lyria 3.5). To record lines again, put `GEMINI_API_KEY=...` in `.env` in the project folder (never inside `spike/`) and run this (needs ffmpeg):

```sh
cd spike
node --env-file=../.env tools/voices.mjs scold1 slipper
```

## Credits

- [Three.js](https://threejs.org), MIT licence (`spike/THREE-LICENSE.txt`)
- [MakeHuman](http://www.makehumancommunity.org) system assets, CC0
- Sound effects by [Kenney](https://kenney.nl), CC0 (`spike/assets/sfx/CREDITS.txt`)

The five-rupee note is a hand-drawn game prop, not a reproduction of real currency.
