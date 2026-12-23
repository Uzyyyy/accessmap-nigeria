import { useEffect, useState } from 'react'
import { imageUrl } from '../services/api.js'
import PhotoLightbox from './PhotoLightbox.jsx'

const PhotoThumbnail = ({
  filename,
  src,
  alt,
  width = 80,
  height = 80,
  className = '',
}) => {
  const [failed, setFailed] = useState(false)
  const resolvedSrc = src || imageUrl(filename)

  useEffect(() => {
    setFailed(false)
  }, [resolvedSrc])

  if (!resolvedSrc || failed) {
    return (
      <span
        role="img"
        aria-label={alt || 'Photo unavailable'}
        className={`flex items-center justify-center bg-muted p-1 text-center text-[10px] leading-tight text-muted-foreground ${className}`}
      >
        Photo unavailable
      </span>
    )
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt || 'Location photo'}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

const PhotoGallery = ({ photos = [], onDelete, canDelete }) => {
  const list = Array.isArray(photos) ? photos : []
  const [expanded, setExpanded] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(null)

  const visible = expanded ? list : list.slice(0, 6)
  const hiddenCount = list.length - 6

  return (
    <div>
      <h2 className="mb-3 text-xl font-semibold">Photos ({list.length})</h2>

      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">No photos yet</p>
      ) : (
        <div className="flex flex-wrap items-start gap-2">
          {visible.map((photo, index) => {
            const label = photo.alt_text || `Location photo ${index + 1}`
            const deletable = onDelete && canDelete ? canDelete(photo) : false
            return (
              <div key={photo.id ?? index} className="relative inline-flex">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`View photo: ${label}`}
                  className="h-16 w-16 min-h-[44px] min-w-[44px] overflow-hidden rounded-md border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-20 md:w-20"
                >
                  <PhotoThumbnail
                    filename={photo.filename}
                    src={photo.src}
                    alt={label}
                    width={80}
                    height={80}
                    className="h-full w-full object-cover"
                  />
                </button>
                {deletable && (
                  <button
                    type="button"
                    onClick={() => onDelete(photo)}
                    aria-label={`Delete photo: ${label}`}
                    className="absolute -right-1 -top-1 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background/95 text-sm font-medium text-red-700 shadow hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    &times;
                  </button>
                )}
              </div>
            )
          })}

          {!expanded && hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              +{hiddenCount} more
            </button>
          )}
        </div>
      )}

      {lightboxIndex !== null && list[lightboxIndex] && (
        <PhotoLightbox
          photos={list}
          startIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  )
}

export { PhotoThumbnail }
export default PhotoGallery
