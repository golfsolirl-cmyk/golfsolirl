import { useState } from 'react'
import { getHotelMedia } from '../../data/hotel-media'
import { MediaGallery } from './media-gallery'

/** Opens a multi-image gallery for a hotel when more than one asset exists. */
export function HotelPhotosButton({ hotelName }: { readonly hotelName: string }) {
  const media = getHotelMedia(hotelName)
  const [open, setOpen] = useState(false)

  if (!media || media.images.length < 2) return null

  return (
    <>
      <button
        type="button"
        className="font-ge text-[0.72rem] font-bold uppercase tracking-[0.1em] text-brand-700 underline decoration-brand-500/35 underline-offset-4"
        onClick={() => setOpen(true)}
      >
        Photos ({media.images.length})
      </button>
      {open ? (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-white">
          <div className="sticky top-0 z-10 flex justify-end border-b border-chrome-200 bg-white px-4 py-3">
            <button
              type="button"
              className="min-h-11 rounded-full bg-gs-dark px-5 font-ge text-sm font-bold uppercase tracking-[0.1em] text-white"
              onClick={() => setOpen(false)}
            >
              Close photos
            </button>
          </div>
          <MediaGallery
            heading={`${hotelName} photos`}
            images={media.images.map((src, index) => ({
              src,
              alt: `${hotelName} — photo ${index + 1}`,
              caption: hotelName
            }))}
          />
        </div>
      ) : null}
    </>
  )
}
