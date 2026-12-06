# Christmas theme

Seasonal GolfSolirl wordmark + poster-inspired palette.

## Turn off after Christmas

1. Set in Vercel (Production + Preview) and local `.env`:
   - `VITE_GSOL_CHRISTMAS_THEME=false`
   - `GSOL_CHRISTMAS_THEME=false` (server emails / PDF chrome)
2. Optional browser override while testing: `localStorage.setItem('gsol-christmas-theme', 'off')` then reload.
3. Favicon: point `index.html` back to `/favicon.svg` (crest) if desired.
4. Redeploy.

Plain (non-Santa) wordmarks stay at:
- `/images/golfsolirl-wordmark.svg`
- `/images/golfsolirl-wordmark-compact.svg`

Festive variants:
- `/images/golfsolirl-wordmark-festive.svg`
- `/images/golfsolirl-wordmark-festive-compact.svg`
- `/images/golfsolirl-wordmark-mark.svg`
