# Hot Sauce

A 3D landing page for **Helio & Co**, a fictional hot sauce brand:
- one glass bottle stays pinned while four sections scroll behind it;
- the text, chillies and photo behind it bend through the sauce;
- the flavour switches with a liquid wipe that drags the giant word along;
- a separate phone layout.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/hot-sauce/"><img src="docs/cover.jpg" width="820" alt="Hot Sauce: a glass bottle of hot sauce lying in front of giant black letters on yellow"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/hot-sauce/) · [See it on MotionSites](https://motionsites.ai/design/hot-sauce)

## Run it

```bash
git clone https://github.com/Motionsites-AI/hot-sauce.git
cd hot-sauce
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/hot-sauce/blob/main/PROMPT.md and follow it.

Swap in your own bottle, flavours and photo. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The label, the chillies and peppercorns, and the tacos (WebP) |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) 0.160 and [Lenis](https://github.com/darkroomengineering/lenis) 1.1.13 load from jsDelivr. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Hot Sauce is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
