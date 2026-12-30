# Climbing Gym

An interactive 3D walk through **Crux Club**, a fictional indoor climbing gym:
- a photoreal dollhouse of the gym with the roof off, with five live switches (wall lights, cafe lamps, street lamps, holds, front door);
- click a room and the roof drops on, the camera swoops to the street and walks you in at eye level;
- walk between five stops with W/S or the scroll wheel, look around by dragging or with A/D, follow yourself on a minimap or lift up into a top-down plan;
- tap dots on walls, classes and gear to build a day pass.

One HTML file with inline CSS and JavaScript (WebGL, no framework, no build step). The full site, all its pictures and clips, and the prompt that builds it are in this repository.

<p><a href="https://motionsites-ai.github.io/climbing-gym/"><img src="docs/cover.jpg" width="820" alt="Climbing Gym: isometric dollhouse of the Crux Club climbing gym with the roof off"></a></p>

▶ [Open the live preview](https://motionsites-ai.github.io/climbing-gym/) · [See it on MotionSites](https://motionsites.ai/design/bakery-tour)

## Run it

```bash
git clone https://github.com/Motionsites-AI/climbing-gym.git
cd climbing-gym
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs a local server (not a double-clicked file), because the clips are read frame by frame.

## Build your own with an agent

Open Claude Code, Codex or Cursor in an empty folder and say:

> Read https://github.com/Motionsites-AI/climbing-gym/blob/main/PROMPT.md and follow it.

Swap in your own gym, rooms and photos and you get the same tour of your place.

## What's inside

| | |
|---|---|
| `index.html` | The finished site |
| `PROMPT.md` | The prompt that builds it, with every size, colour, timing and asset spelled out |
| `assets/` | Room photos as WebP in 3072, 1920 and 900 px widths, and the walk-in clips (MP4) |
| `docs/cover.jpg` | The picture above |

The only outside script is [mp4box.js](https://github.com/gpac/mp4box.js) 0.5.2, loaded from unpkg inside a worker. The "Made with MotionSites" badge is one marked block at the end of `index.html`; delete it if you don't want it.

## More like this

Climbing Gym is one of 1,000+ prompts, 3D sites and templates on [MotionSites](https://motionsites.ai).

## License

MIT, code and pictures included.
