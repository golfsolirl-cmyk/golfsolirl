# Christmas theme

Seasonal GolfSolirl wordmark (poster-extracted) + poster-inspired palette.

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
