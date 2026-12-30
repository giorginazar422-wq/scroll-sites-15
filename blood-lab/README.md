# Blood Lab

A landing page for **Sera Lab**, a fictional blood-testing laboratory:
- red blood cells stream past the camera and bump into each other;
- the mouse moves the camera, and one cell carries a live analysis frame;
- scrolling shrinks the scene into the page;
- then a full site: about, 15 blood tests, memberships and questions.

One HTML file with inline CSS and JavaScript, no framework and no build step. The full site, everything it uses and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/blood-lab/"><img src="docs/cover.jpg" width="820" alt="Blood Lab: red blood cells streaming past the camera behind the headline"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/blood-lab/) · [See it on MotionSites](https://motionsites.ai/design/blood-lab)

## Run it

```bash
git clone https://github.com/Motionsites-AI/blood-lab.git
cd blood-lab
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/blood-lab/blob/main/PROMPT.md and follow it.

Swap in your own clinic, lab or service. For a 3D site of your own from one sentence, use the [3D Website Builder](https://github.com/Motionsites-AI/3d-website-builder) skill.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with the sizes, colours, light and timing spelled out |
| `assets/` | The blood test icons (WebP) |
| `docs/cover.jpg` | The picture above |

[three.js](https://threejs.org) 0.187 and [Rapier](https://rapier.rs) (the physics) load from jsDelivr and unpkg. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Blood Lab is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included. Fonts and libraries keep their own open licences.
