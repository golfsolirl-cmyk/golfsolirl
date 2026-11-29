/**
 * Optional public media slots. Empty values hide the UI until the client supplies them.
 * Instagram handle matches the existing footer / organisation schema profile.
 */

export const SITE_INSTAGRAM = {
  /** Without @ — empty string hides the follow block. */
  handle: 'golfsolireland',
  profileUrl: 'https://www.instagram.com/golfsolireland/'
} as const

/**
 * Optional Meet & Greet / arrivals video (YouTube or Vimeo URL).
 * Leave empty until the client supplies an official clip.
 */
export const MEET_AND_GREET_VIDEO_URL = '' as string
