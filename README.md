# Piyush Gupta — Portfolio

A static, responsive portfolio for Piyush Gupta, a machine learning engineer. It highlights Akshaa, selected projects, experience, skills, research references, and contact links. Each project has a small demo that runs in the browser.

Live at <https://guptapiyush.is-a.dev>, served by GitHub Pages from the `main` branch. `CNAME` holds the custom domain, so keep that file.

## Run locally

Open `index.html` in a browser, or serve this directory with:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`. No build step is required.

## Structure

- `index.html` — page content and links.
- `assets/css/` and `assets/js/` — styles and interactions.
- `assets/images/` — images used on the current site.
- `assets/fonts/` — the three fonts and their licence: Hubot Sans for headings, Red Hat Text for reading, JetBrains Mono for code.
- `favicon.svg` — the tab icon for current browsers. `favicon.ico` is the fallback.
- `assets/legacy/` — older images and project covers kept for reference, not used by the current page.
- `PiyushGupta.pdf` and `favicon.ico` remain at the root to preserve their existing URLs.
- `vercel.json` — deploys the root directory as a static site without an install or build step.

The legacy images and covers have moved, so any external links to their old root paths need updating.

## Update content

- Edit `index.html` for project descriptions, experience, skills, links, and contact information.
- The résumé buttons link to the shared Google Drive résumé. Update both links in `index.html` when the résumé location changes; check its sharing permissions before publishing.
- Edit `assets/css/styles.css` for the responsive layout. The four colour themes at the top of that file are matplotlib colormaps, and `gray_r` is the light one. The visitor's choice is saved in browser storage when available.
- To change a font, replace its file in `assets/fonts/`, then update its `@font-face` rule and the `--display`, `--text` or `--mono` variable at the top of `assets/css/styles.css`, and the preload list near the top of `index.html`. The files are Google's Latin subsets, so they cover English and Western European characters.
- Any element with a `data-live` attribute gets the heading effect: it arrives as coarse cells, sharpens into type, and turns back into cells near the pointer. The real text always stays in the page underneath.
- Animations follow the device's reduced-motion setting. The `animate` switch in the header overrides it. On Windows, that setting is Settings > Accessibility > Visual effects > Animation effects.
- The Akshaa boxes are drawn live over `akshaa-gates.webp` and `akshaa-b52s.webp`. Those are `akshaa-detection-03.webp` and `akshaa-detection-02.webp` with their labels painted out, and the coordinates and scores in `assets/js/detect.js` were read from the originals. A clean, unlabelled export would be a better background if you have one.
- The outlines in `assets/js/compare.js` come from Akshaa's own change map. The ones in `assets/js/segment.js` were traced by hand from `akshaa-railway.webp`, so the counts and areas on the page are approximate. The model's own numbers would be better if you have them.
- `glaucfusion-pipeline.webp` is the original pipeline diagram with a few cut-off or misspelt labels repaired.
- The photography gallery uses `photography-01.webp` through `photography-04.webp`, `hackathon-01.webp`, `hackathon-02.webp`, `hackathon-04.webp`, and `swaraksha-event.webp` in `assets/images/`. To update them, replace the images or edit their paths, alt text, and captions in `index.html`. The event badge QR code is obscured.
- The Discord entry shows a username rather than a profile link; add a profile URL if you have one.

## Demos

| Section | Script | What runs |
| --- | --- | --- |
| Portrait | `portrait.js`, `portrait-data.js` | A 3 × 3 convolution over a 56 × 73 pixel portrait |
| Headings | `headings.js` | Each heading averaged into 16, 8, 4 and 2 pixel cells |
| Akshaa, detection | `detect.js` | A confidence threshold over saved model output |
| Akshaa, change detection | `compare.js` | A wipe between two dates, with the outlines from Akshaa's change map |
| Akshaa, the hard parts | `boxes.js` | Rotated box to upright box, and inverse-count class weights for 140 made-up classes |
| Akshaa, infrastructure | `segment.js` | Count and pixel area per class on one exported frame |
| Clinical RAG | `retrieve.js` | BM25 over eight made-up notes, then the project's reranking rules for each part of a SOAP note |
| GlaucFusion | `quality.js` | The Laplacian-variance blur check, threshold 15, on a retina drawn by code |
| Terahertz, the network | `unet.js` | Dilated convolution on a 16 × 16 grid of made-up values |
| Terahertz, the result | `masks.js` | A threshold and live Dice score on one real prediction |
| Photos | `photos.js` | Resolution slider and full-size viewer |

`core.js` holds the colormaps and the shared slider. `page.js` handles the header, the menu, and the contact button.

## Deploy on Vercel

1. Commit and push your changes to the GitHub repository connected to Vercel, including `vercel.json`.
2. On the [Vercel dashboard](https://vercel.com/dashboard), open your existing project, or import the GitHub repository as a new project.
3. In **Settings → Build and Deployment**, set the root directory to the repository root (`.`). The project configuration selects the **Other** framework preset, skips installation and building, and serves the repository root.
4. Deploy the new commit. If a deployment was already triggered by the push, open that deployment; otherwise, use **Deployments** to redeploy the new commit. Redeploying the older failed commit will not include the new configuration.
5. Once ready, open the Vercel URL and check the images, navigation, portrait animation, and résumé link on desktop and mobile.

If the output-directory error persists, confirm Vercel is building the new commit and that the root directory points to the folder containing `vercel.json` and `index.html`. The files in that directory, including legacy assets and the root PDF, may be publicly accessible. Before sharing the site, review those files, résumé permissions, contact details, project claims, and company confidentiality requirements.
