/**
 * Society organiser hub copy — generic outlines only, no prices.
 * Competition formats are educational; Golf Sol does not claim to run prize nights.
 */

export interface SampleWeekDay {
  readonly day: string
  readonly title: string
  readonly detail: string
}

export const SOCIETY_SAMPLE_WEEK: readonly SampleWeekDay[] = [
  {
    day: 'Day 1',
    title: 'Travel & settle',
    detail:
      'Málaga arrival, Meet & Greet, private transfer to the hotel, bags checked in, light evening near the base.'
  },
  {
    day: 'Day 2',
    title: 'Opening round',
    detail:
      'Morning tee time on a welcoming course, hotel-to-tee transfer, afternoon free for the pool or a walk into town.'
  },
  {
    day: 'Day 3',
    title: 'Signature course',
    detail:
      'The week’s headline layout for the stronger players — or a second fair course if the group prefers a gentler day.'
  },
  {
    day: 'Day 4',
    title: 'Rest or twilight',
    detail:
      'Optional recovery morning, shopping or beach time, twilight golf if the group still wants a hit.'
  },
  {
    day: 'Day 5',
    title: 'Society competition day',
    detail:
      'Stableford or Texas scramble on a course that suits mixed handicaps. We can help arrange a competition-night room — ask us.'
  },
  {
    day: 'Day 6',
    title: 'Final round & dinner',
    detail:
      'Last 18 holes, group dinner, and a quiet pack-down evening before the airport run.'
  },
  {
    day: 'Day 7',
    title: 'Homebound',
    detail: 'Private transfer back to Málaga Airport timed to your flight.'
  }
] as const

export const SOCIETY_PACKING_CHECKLIST: readonly string[] = [
  'Passport (and EHIC / GHIC if you carry one)',
  'Flight confirmations and hotel booking refs',
  'Golf clubs or club-hire note from us',
  'Golf shoes and spare soft spikes',
  'Waterproofs and a light layer for cooler mornings',
  'Sun cream, cap, and sunglasses',
  'Tee gifts / nearest-the-pin markers if your society uses them',
  'Medication and a small first-aid pouch',
  'Phone charger and a European plug adaptor',
  'Cash or card for tips and incidentals',
  'Competition scorecards or a printed sheet from this hub',
  'Smart-casual kit for one group dinner'
] as const

export interface CompetitionFormat {
  readonly name: string
  readonly summary: string
  readonly scoringHint: string
}

export const SOCIETY_COMPETITION_FORMATS: readonly CompetitionFormat[] = [
  {
    name: 'Stableford',
    summary:
      'Points for each hole against your handicap — forgiving for mixed societies and keeps the round moving.',
    scoringHint: 'Record Stableford points per hole; highest total wins.'
  },
  {
    name: 'Texas scramble',
    summary:
      'Team format: everyone tees off, the best ball is chosen, and all play from there until holed.',
    scoringHint: 'One team score per hole; note whose drive was used if your society awards a prize for that.'
  },
  {
    name: 'Four-ball better ball',
    summary:
      'Pairs play their own ball; the better nett score on each hole counts for the side.',
    scoringHint: 'Mark both scores; circle the counting score.'
  },
  {
    name: 'Nearest the pin / longest drive',
    summary:
      'Optional side games on designated par-3s and a fairway hole — we can help arrange markers if you ask.',
    scoringHint: 'Note the hole and the winner’s name on the night sheet.'
  }
] as const
