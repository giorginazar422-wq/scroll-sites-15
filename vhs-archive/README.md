# VHS Archive

A film archive for **Leon Vasari**, a fictional director:
- worn VHS tapes stand on a curved shelf that you drag, scroll or step through;
- the tape in the middle turns to show its cover and leans towards the cursor;
- a timeline follows along from 1955 to 1990;
- open a tape for its story. CSS 3D only, no library.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/vhs-archive/"><img src="docs/cover.jpg" width="820" alt="VHS Archive: a curved shelf of worn VHS tapes with one cover facing the viewer"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/vhs-archive/) · [See it on MotionSites](https://motionsites.ai/design/vhs-archive)

## Run it

```bash
git clone https://github.com/Motionsites-AI/vhs-archive.git
cd vhs-archive
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/vhs-archive/blob/main/PROMPT.md and follow it.

Swap in your own films, books, records or projects. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The tape covers and spines (WebP) |
| `docs/cover.jpg` | The picture above |

No outside scripts at all: plain HTML, CSS and JavaScript. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

VHS Archive is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
