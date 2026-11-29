import { CourseFlyoverEmbed } from './course-flyover-embed'
import { InstagramFollowBlock } from './instagram-follow-block'
import { MEET_AND_GREET_VIDEO_URL } from '../../data/site-media-config'

/** Optional Meet & Greet video (hidden until URL set) + Instagram follow when handle is set. */
export function MeetGreetMediaBlock() {
  const hasVideo = Boolean(MEET_AND_GREET_VIDEO_URL.trim())

  return (
    <>
      {hasVideo ? (
        <CourseFlyoverEmbed videoUrl={MEET_AND_GREET_VIDEO_URL} title="Meet & Greet at Málaga Arrivals" />
      ) : null}
      <InstagramFollowBlock />
    </>
  )
}
