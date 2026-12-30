# Future Fashion

A one-screen launch page for **Orbe**, a fictional fashion label:
- a glass figure with a glowing ring for a head turns towards the cursor;
- a giant headline slides past behind it;
- the cursor pulls a trail of liquid glass through the sky;
- a switch pauses all motion.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/future-fashion/"><img src="docs/cover.jpg" width="820" alt="Future Fashion: a blue glass figure with a glowing ring for a head above the clouds"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/future-fashion/) · [See it on MotionSites](https://motionsites.ai/design/future-fashion)

## Run it

```bash
git clone https://github.com/Motionsites-AI/future-fashion.git
cd future-fashion
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/future-fashion/blob/main/PROMPT.md and follow it.

Swap in your own figure or product and headline. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The figure as a 3D model (GLB) and picture, and the sky as a picture and a loop (WebP, MP4) |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) 0.160 loads from jsDelivr. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Future Fashion is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
