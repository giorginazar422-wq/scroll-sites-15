# Feather Atlas

**Feather Atlas**, an interactive 3D bird field guide:
- turn a hoopoe and a kingfisher freely, zoom in to the feathers or spin them 360°;
- switch birds and the facts, close-up and caption change with them;
- day and dusk light, and a view with nothing but the bird;
- works with mouse, touch and keyboard.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/feather-atlas/"><img src="docs/cover.jpg" width="820" alt="Feather Atlas: a 3D kingfisher with open wings beside its field notes"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/feather-atlas/) · [See it on MotionSites](https://motionsites.ai/design/feathers-atlas)

## Run it

```bash
git clone https://github.com/Motionsites-AI/feather-atlas.git
cd feather-atlas
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/feather-atlas/blob/main/PROMPT.md and follow it.

Swap in your own models and facts. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The two birds as 3D models (GLB) and pictures (WebP) |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) loads from jsDelivr and the fonts from Google Fonts. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Feather Atlas is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
