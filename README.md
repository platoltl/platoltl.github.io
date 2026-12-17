# PlatoLTL project page

Source of <https://platoltl.github.io>, the project page for *PlatoLTL: Scaling LTL-Guided Multi-Task RL* (ICLR 2027). Plain HTML, CSS and JavaScript with no build step or external requests.

## Preview

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

and open <http://localhost:8000>. A URL fragment such as `#tab-x2` opens that rollout tab.

## Layout

- `index.html`: content and section structure.
- `style.css`: palette and layout; colours are in `:root`. Bump the `?v=` query on its link in `index.html` (and on `script.js`) after editing, so browsers do not keep a cached copy.
- `script.js`: on-screen autoplay of rollout clips, rollout tabs, the reach-avoid sequence stepper, the figure lightbox and BibTeX copy. The page stays usable without JavaScript.
- `assets/`: fonts (Noto Sans, SIL OFL, licence beside them), figures, environment stills, rollout videos with first-frame posters, and the social card.
- `assets/tracks/`: one JSON per clip with its LDBA drawing, its reach-avoid sequences and the automaton state at every video frame; `script.js` highlights them in step with the video. Pages that cannot fetch them (opened from `file://`) leave the panels out, so preview through the local server.

## Deployment

GitHub Pages from the `main` branch, root folder. `.nojekyll` serves files as they are.
