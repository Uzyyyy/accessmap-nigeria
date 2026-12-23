import { useEffect, useState } from 'react'

const QueuedPhotoPreview = ({ blob, alt = 'Queued photo', className = '' }) => {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!blob || typeof Blob === 'undefined' || !(blob instanceof Blob)) {
      setUrl('')
      return undefined
    }
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setUrl('')
      return undefined
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [blob])

  if (!url) {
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
      src={url}
      alt={alt || 'Queued photo'}
      loading="lazy"
      decoding="async"
      className={className}
    />
  )
}

export default QueuedPhotoPreview
