import { featureTypes } from '../utils/featureTypes.js'

const LocationCard = ({ location, onViewDetails }) => {
  const featureType = featureTypes[location.feature_type] || location.feature_type
  const isVerified = location.verified ? 'Verified' : 'Unverified'
  const ratingClass = location.average_rating >= 4 ? 'text-primary' : location.average_rating >= 3 ? 'text-muted-foreground' : 'text-secondary'
  const ratingWidth = location.average_rating * 20

  return (
    <div className="p-4 border border-border hover:border-primary transition-colors cursor-pointer">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <span className="rounded-md bg-primary/10 text-primary px-2.5 py-1 text-xs">
            {featureType}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-medium truncate">{location.name}</h3>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {location.description || 'No description available'}
          </p>
        </div>

        <div className="flex flex-col gap-1 ml-3">
          <span className="text-xs text-muted-foreground">{isVerified}</span>
          <div className="h-1.5 rounded-full bg-border overflow-hidden">
            <div
              className="
                h-full rounded-full bg-primary
                width: ${location.average_rating * 20}%;
                transition-width: span 0.3s
              "
            />
          </div>
          <span className="text-xs font-medium">{location.average_rating || 0} ({location.total_ratings || 0} ratings)</span>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-border">
        <button
          onClick={() => onViewDetails(location.id)}
          className="text-sm text-primary hover:text-primary-foreground transition-colors"
        >
          View Details
        </button>
      </div>
    </div>
  )
}

export default LocationCard
export { LocationCard }