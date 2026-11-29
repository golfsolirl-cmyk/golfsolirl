/**
 * Irish society trip stories. Do not invent groups — leave empty until the client
 * supplies real trip narratives with permissioned photos.
 */

export interface TripStoryPhoto {
  readonly src: string
  readonly alt: string
  readonly caption?: string
}

export interface TripStory {
  readonly id: string
  readonly groupName: string
  readonly seasonLabel: string
  readonly hotel: string
  readonly courses: readonly string[]
  readonly quote: string
  readonly photos: readonly TripStoryPhoto[]
}

/** Populated only with client-approved stories. Empty → coming-soon UI, no nav link. */
export const TRIP_STORIES: readonly TripStory[] = []

export function hasTripStories(): boolean {
  return TRIP_STORIES.length > 0
}
