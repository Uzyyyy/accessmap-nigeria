import { useEffect, useState } from 'react'
import { imageUrl } from '../services/api.js'

const PhotoImage = ({ filename, src, alt, width = 200, height = 200, className = '', ...props }) => {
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
        className={`flex items-center justify-center bg-muted p-1 text-center text-xs text-muted-foreground ${className}`}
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
      onError={() => setFailed(true)}
      className={className}
      {...props}
    />
  )
}

export default PhotoImage
