# Glass Ornaments

**The Wishing Tree**, a fictional shop for glass ornaments:
- a glass Christmas tree turns in falling snow that settles on it and slides off;
- scrolling flies the tree away, then a snowflake, a candy cane and a mandarin tumble in one by one;
- a catalogue, a basket and an order form;
- the cursor is a red mitten that leaves gold dust.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/glass-ornaments/"><img src="docs/cover.jpg" width="820" alt="Glass Ornaments: a glass Christmas tree turning in falling snow on black"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/glass-ornaments/) · [See it on MotionSites](https://motionsites.ai/design/glass-ornaments)

## Run it

```bash
git clone https://github.com/Motionsites-AI/glass-ornaments.git
cd glass-ornaments
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/glass-ornaments/blob/main/PROMPT.md and follow it.

Swap in your own products and prices. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | Pictures (WebP), the turning tree as a video for devices without 3D (MP4), and the 3D shapes of two ornaments (BIN) |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) loads from unpkg. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Glass Ornaments is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
