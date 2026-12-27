# Cylinder Studio

Design an SR410 foam dart cylinder and download it as a Bambu Studio project.

**[Open the app](https://kastner.github.io/mind-cannon-studio/)**, or open [dist/index.html](dist/index.html). It is one file, needs no connection, and keeps your work in your browser.

## The cylinder

| | |
|---|---|
| Length | 73.5 mm for the long printed carrier (default), or 62.1 mm for the stock swing arm |
| Bores | five, straight, 13.00 mm. Adjustable from 12.80 to 13.20 mm in 0.05 mm steps |
| Loading taper | 15.0 mm at the back face down to the bore over 1.2 mm |
| Back | flat, no O-ring grooves |

These come from firing tests. The starting design is the 73.5 mm Mind Cannon that was printed and fired on December 25, 2026, with its flowers turned to match the lettering. The 62.1 mm length was fired with the same bores and flat back, but with an earlier, smaller taper. Printed bores measure about 0.1 mm smaller than modeled. At 13.2 mm some darts fell through.

The 3MF is set up for an A1 with a 0.4 mm nozzle and the smooth plate, using the settings of the printed cylinders: 4 classic walls, 15% gyroid infill, 0.2 mm layers, 0.16 mm layers around the taper and dots, and 0.18 mm layers at the front to land on the exact length.

The print time under the preview is rough: about 2 minutes for each filament swap plus 3.3 minutes per mm of length. Bambu Studio put the printed 73.5 mm Mind Cannon at 12 hours with 248 swaps.

## Using it

- **All** edits the shared design. **1–5** change one chamber, and a dot marks a chamber that differs.
- **Artwork** is the picture on each panel and the frame around it. **Flutes** has the lettering, the symbol between the words and the dots on the back.
- Motifs with a number come in that many versions: Peaks, Bloom, Moon, Paw and Spark. The panel under the motifs shows the artwork on each chamber. Pick a chamber and then its version, or use **1 to 5** to put a different one on each, such as the moon from new to full.
- **Any emoji** can be a motif: type it, or search for it by name. They are the one-color drawings of the Noto Emoji font, at their best around the normal size. The flute text takes 32 emoji that were redrawn in bold, because the font's thin lines would not print that small.
- **Colors** has the filaments that were on hand on December 26, 2026, next to the usual color picker. Pick what to change (Cylinder, Color 2 and so on), then tap a roll. It is a fixed list; to update it, edit `src/filaments.js`, which also says where each color comes from. The preview uses white light, so a part looks close to its swatch.
- **Import SVG** takes filled shapes in one color, up to 512 KB. Turn text into paths first. **Edit shape** changes any drawing, and with All selected each path can be limited to some chambers.
- **Share** puts the whole design in a link. Opening a link moves your own unsaved design to **Designs**.

## Code

| File | |
|---|---|
| `src/model.js` | the design, its limits, and where each drawing goes |
| `src/filaments.js` | the filaments on hand and their colors |
| `src/emoji.js`, `tools/emoji.mjs` | emoji as drawings, and the tool that makes them from the font |
| `src/versions.js` | the motifs that come in several versions |
| `src/symbols.js`, `src/lettering.js` | flute symbols and letters |
| `src/geometry.js` | builds one solid per filament with [Manifold](https://github.com/elalish/manifold) |
| `src/threeMF.js` | the Bambu Studio project and its print settings |
| `src/view.js` | the 3D preview |
| `src/share.js`, `src/importSVG.js`, `src/pathEditor.js` | links, SVG import and the shape editor |
| `src/main.js` | the page |

`npm ci`, `npm run build` and `npm test`, with Node 22 or newer. The page tests need an installed Chromium. Pushing to `main` publishes `dist` to GitHub Pages, so build first. The same page is also at https://mind-cannon-studio.meshedhen2.chatgpt.site/, which is updated separately.

`src/assets/core.bin` is the 62.1 mm body with solid chambers: a vertex count and a triangle count (32-bit), then the vertices (32-bit floats, mm) and the triangles. The first commit holds the older app with stepped bores and O-ring grooves, which made this body.
