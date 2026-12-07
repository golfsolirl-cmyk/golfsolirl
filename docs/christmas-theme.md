# Christmas theme

Seasonal GolfSolirl wordmark (poster-extracted) + **poster palette** (sunny sky,
ice, Christmas red accents, bright green CTAs) with van cream/forest neutrals
kept for breathing room and the footer.

| Token | Hex | Use |
| --- | --- | --- |
| Sky blue | `#42AEF7` | Hero top wash |
| Ocean blue | `#246DA1` | Lead text / soft accents |
| Navy | `#193F6B` | Kickers / headings |
| Snow white | `#FFFFFF` | Cards / header |
| Ice | `#E2F4FE` | Hero mid / alt sections |
| Christmas red | `#DC1613` | Merry ribbon / Santa hat |
| Deep red | `#A10C05` | Ribbon shade |
| Gold | `#F0B652` | Highlight chips / quote CTA |
| Sunshine yellow | `#E9D423` | Stripe / CTA border |
| Lime | `#BCD11B` | Mid stripe / accents |
| Leaf green | `#6EA013` | CTA gradient end |
| Bright green | `#089014` | Primary CTA (poster phone bar) |
| Pine green | `#0B6C12` | Links / hover |
| Forest (poster) | `#013419` | Body text |
| Wood brown | `#A37327` | Gold text / chip border feel |
| Cream | `#F7F4EC` | Breathing sections |
| Footer forest | `#0B4D3B` → `#003814` | Footer chrome |

### Footer logo + background

Header keeps the full-colour festive wordmark. Footer uses the same mark with
**white letters + swoosh + Santa hat**, and the **original full-colour shaded
golf ball** composited from the header festive PNG
(`golfsolirl-wordmark-festive-footer-on-dark.{webp,png}` + compact).

Footer chrome stays van forest green `#0B4D3B` → `#003814`.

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

Footer on dark (white text + original ball):
- `/images/golfsolirl-wordmark-festive-footer-on-dark.webp` (+ `.png`)
- `/images/golfsolirl-wordmark-festive-footer-on-dark-compact.webp` (+ `.png`)

Hero visual hook (van only — never full poster behind text):
- `/images/golfsolirl-christmas-van.webp`

Full poster (framed Christmas-card section only):
- `/images/golfsolirl-christmas-poster.webp`
