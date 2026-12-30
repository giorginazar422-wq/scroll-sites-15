# Auvane Hearing Aids

A 3D product page for **Auvane**, a fictional hearing aid brand:
- a pearl charging case rises and opens, and scrolling lifts the two hearing aids out;
- they turn, show their touch controls and come apart to reveal a glowing core;
- open the menu, the specs and a small question panel, or switch on the sound;
- the case, the hearing aids and the light are all modelled in code: no images, videos or model files.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/auvane-hearing-aids/"><img src="docs/cover.jpg" width="820" alt="Auvane: two pearl hearing aids in their open charging case on a dark page"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/auvane-hearing-aids/) · [See it on MotionSites](https://motionsites.ai/design/auvane-hearing-aids)

## Run it

```bash
git clone https://github.com/Motionsites-AI/auvane-hearing-aids.git
cd auvane-hearing-aids
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/auvane-hearing-aids/blob/main/PROMPT.md and follow it.

Swap in your own product. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `source/` | The 3D scene again in small, readable files, for reading and learning. The site itself doesn't load them |
| `docs/cover.jpg` | The picture above |

three.js is bundled into the file, so the page loads nothing from other servers. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Auvane Hearing Aids is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
