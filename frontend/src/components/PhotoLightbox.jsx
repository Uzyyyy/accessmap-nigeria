import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { imageUrl } from '../services/api.js'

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

const PhotoLightbox = ({ photos = [], startIndex = 0, onClose }) => {
  const list = Array.isArray(photos) ? photos : []
  const count = list.length
  const [index, setIndex] = useState(() => {
    const safe = Number(startIndex) || 0
    return Math.min(Math.max(0, safe), Math.max(0, count - 1))
  })
  const [dialogId] = useState(() => `photo-lightbox-caption-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  const dialogRef = useRef(null)
  const closeButtonRef = useRef(null)
  const previousFocusRef = useRef(null)

  const photo = list[index] || list[0]
  const resolvedSrc = photo ? (photo.src || imageUrl(photo.filename)) : ''

  useEffect(() => {
    previousFocusRef.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    return () => {
      document.body.style.overflow = previousOverflow
      const previous = previousFocusRef.current
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus()
      }
    }
  }, [])

  useEffect(() => {
    if (!onClose) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (count > 1 && e.key === 'ArrowLeft') {
        e.preventDefault()
        setIndex((current) => (current - 1 + count) % count)
        return
      }
      if (count > 1 && e.key === 'ArrowRight') {
        e.preventDefault()
        setIndex((current) => (current + 1) % count)
        return
      }
      if (e.key === 'Tab') {
        const dialog = dialogRef.current
        if (!dialog) return
        const focusable = dialog.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (focusable.length === 0) {
          e.preventDefault()
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first || !dialog.contains(document.activeElement)) {
            e.preventDefault()
            last.focus()
          }
        } else if (document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [count, onClose])

  if (!photo || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-black/80 backdrop-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogId}
        tabIndex={-1}
        className="sheet-up relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl outline-none"
      >
        <div className="relative flex items-center justify-center bg-black p-2">
          {resolvedSrc ? (
            <img
              src={resolvedSrc}
              alt={photo.alt_text || 'Location photo'}
              className="max-h-[80dvh] max-w-full object-contain"
            />
          ) : (
            <span className="flex min-h-[40dvh] items-center justify-center p-6 text-sm text-white">
              Photo unavailable
            </span>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-md bg-background/90 text-2xl leading-none text-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            &times;
          </button>
        </div>

        <div className="flex flex-col gap-2 border-t border-border p-4">
          {count > 1 && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIndex((current) => (current - 1 + count) % count)}
                aria-label="Previous photo"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Previous
              </button>
              <span className="text-xs text-muted-foreground">
                {index + 1} of {count}
              </span>
              <button
                type="button"
                onClick={() => setIndex((current) => (current + 1) % count)}
                aria-label="Next photo"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Next
              </button>
            </div>
          )}

          <div id={dialogId} className="text-sm">
            <p className="break-words font-medium">
              {photo.alt_text || 'Location photo'}
            </p>
            {(photo.uploader_name || photo.created_at) && (
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {photo.uploader_name ? `Uploaded by ${photo.uploader_name}` : ''}
                {photo.uploader_name && photo.created_at ? ' · ' : ''}
                {photo.created_at ? new Date(photo.created_at).toLocaleDateString() : ''}
              </p>
            )}
          </div>

          {resolvedSrc && (
            <a
              href={resolvedSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center self-start text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              Open full size
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

export default PhotoLightbox
