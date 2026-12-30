# Big Wave Rider

A playable page for **Torvane**, a fictional jet ski brand:
- a rider carves up giant waves, jumps, does tricks and lands, never the same way twice;
- press Play and steer with the arrow keys or by dragging;
- the water, foam, spray and rider are all calculated live, with no video.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/big-wave-rider/"><img src="docs/cover.jpg" width="820" alt="Big Wave Rider: a jet ski rider in front of a giant turquoise wave"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/big-wave-rider/) · [See it on MotionSites](https://motionsites.ai/design/big-wave-rider)

## Run it

```bash
git clone https://github.com/Motionsites-AI/big-wave-rider.git
cd big-wave-rider
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/big-wave-rider/blob/main/PROMPT.md and follow it.

Swap in your own sport, vehicle and spot. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The rider and jet ski as 3D models (GLB), and the sky and coast (WebP) |
| `source/` | The 3D scene again in small, readable files, for reading and learning. The site itself doesn't load them |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) loads from jsDelivr. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Big Wave Rider is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
