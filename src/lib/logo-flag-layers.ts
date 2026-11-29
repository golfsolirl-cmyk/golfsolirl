/** Pixel-perfect flag layer geometry for the crest (1254×1254 master). Auto-extracted; do not hand-edit bbox without re-extract. */

export type LogoFlagLayerMeta = {
  readonly bbox: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  readonly anchor: 'left' | 'right'
  readonly src: string
  readonly srcWebp: string
}

export const LOGO_FLAG_LAYERS = {
  logoSize: {
    width: 1254,
    height: 1254
  },
  irish: {
    bbox: { x: 277, y: 72, w: 284, h: 196 },
    anchor: 'right' as const,
    src: '/images/logo-flags/irish-flag.png',
    srcWebp: '/images/logo-flags/irish-flag.webp'
  },
  spanish: {
    bbox: { x: 672, y: 72, w: 323, h: 201 },
    anchor: 'left' as const,
    src: '/images/logo-flags/spanish-flag.png',
    srcWebp: '/images/logo-flags/spanish-flag.webp'
  },
  clearedPng: '/images/golfsol-crest-flags-cleared.png',
  clearedWebp: '/images/golfsol-crest-flags-cleared.webp'
} as const

export function getLogoFlagLayer(flag: 'irish' | 'spanish'): LogoFlagLayerMeta {
  return LOGO_FLAG_LAYERS[flag]
}
