# Christmas theme

Seasonal GolfSolirl wordmark (poster-extracted) + **van livery palette**:
white + off-white cream neutrals, deep forest / mid / lime greens, golden yellow
(Christmas red only on Merry ribbon + Santa hat).

| Token | Hex | Source |
| --- | --- | --- |
| White | `#FFFFFF` | Van body / primary sections / header |
| Cream (off-white) | `#F7F4EC` | Alt sections, desk background, soft cards |
| Cream soft | `#FAF8F3` | Hero wash |
| Cream deep | `#EFE8DA` | Borders / chrome-200 |
| Forest deep | `#003814` | GolfSol letters (wordmark sample) |
| Forest | `#0B4D3B` | Primary UI green |
| Mid green | `#3D7A12` | Between forest & lime |
| Lime | `#70A000` | irl lettering (wordmark sample) |
| Lime bright | `#A8CC00` | Middle stripe / swoosh highlight |
| Golden yellow | `#ECB804` | Top stripe (van photo sample) |
| Yellow deep | `#C08D00` | Yellow button shade |
| Red (accent only) | `#C1272D` | Merry ribbon / Santa hat |

### Footer logo + background

Header keeps the colour festive wordmark. Footer uses the **same poster-extracted**
PNG, recoloured for dark green (`golfsolirl-wordmark-festive-footer-on-dark.{webp,png}`):
white letters + tagline, cream swoosh `#F7F4EC`, white ball with soft dimples,
Santa hat kept red/white, with top padding so the hat isn’t clipped.

Footer chrome background is van forest green `#0B4D3B` → `#003814` (not near-black),
so the white logo reads on rich green.

## Turn off after Christmas

1. Set in Vercel (Production + Preview) and local `.env`:
   - `VITE_GSOL_CHRISTMAS_THEME=false`
   - `GSOL_CHRISTMAS_THEME=false` (server emails / PDF chrome)
2. Optional browser override while testing: `localStorage.setItem('gsol-christmas-theme', 'off')` then reload.
3. Favicon: point `index.html` back to `/favicon.svg` (crest) if desired.
4. Redeploy.

Plain (non-Santa) SVG fallbacks:
- `/images/golfsolirl-wordmark.svg`
- `/images/golfsolirl-wordmark-compact.svg`

Festive (poster-extracted, with Santa hat):
- `/images/golfsolirl-wordmark-festive.webp` (+ `.png`)
- `/images/golfsolirl-wordmark-festive-compact.webp` (+ `.png`)

Hero visual hook (van only — never full poster behind text):
- `/images/golfsolirl-christmas-van.webp`

Full poster (framed Christmas-card section only):
- `/images/golfsolirl-christmas-poster.webp`
