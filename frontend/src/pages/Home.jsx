
import Button from '../components/Button.jsx'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import api from '../services/api.js'
import PhotoImage from '../components/PhotoImage.jsx'
import { featureTypes } from '../utils/featureTypes.js'

const steps = [
  { title: 'Explore', text: 'Browse accessibility locations on the interactive map of Lagos.' },
  { title: 'Discover', text: 'Find ramps, kerb cuts, and accessible entrances near you.' },
  { title: 'Contribute', text: 'Report new accessibility features to help the community.' },
]

const Home = () => {
  const navigate = useNavigate()

  const [locations, setLocations] = useState([])
  const [categoryImages, setCategoryImages] = useState({})
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true)
      try {
        const [locsRes, catRes] = await Promise.all([
          api.getLocations({ page: 1, limit: 6 }),
          api.getCategoryImages(),
        ])
        setLocations(locsRes.data.locations || [])
        // Build a map of feature_type -> image
        const catMap = {}
        catRes.data?.images?.forEach((img) => {
          catMap[img.feature_type] = img
        })
        setCategoryImages(catMap)
      } catch (err) {
        console.error('Failed to load home data:', err)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  if (isLoading) {
    return (
      <section className="bg-background text-foreground">
        
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="flex items-center justify-center h-64">
            <p>Loading...</p>
          </div>
        </main>
      </section>
    )
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      

      <main className="max-w-7xl mx-auto py-12 px-6 break-words">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-block rounded-full bg-primary/20 px-3 py-1 text-xs font-medium text-primary mb-4">
              Civic Tech for Lagos
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
              Make Lagos Accessible
            </h1>

            <p className="text-lg text-muted-foreground mb-8 max-w-lg">
              Discover accessibility features across Lagos. Find ramps, kerb cuts, and accessible entrances that help everyone move around the city more easily.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => navigate('/map')}
                className="w-full sm:w-auto rounded-md bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 px-5 py-3 text-base font-medium"
              >
                Explore the Map
              </button>

              <button
                onClick={() => navigate('/report')}
                className="w-full sm:w-auto rounded-md border border-border px-5 py-3 text-base font-medium hover:bg-background transition-colors"
              >
                Report an Accessibility Feature
              </button>
            </div>
          </div>

          <div className="relative h-64 w-full rounded-lg overflow-hidden border border-border">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-background/50"></div>
            <div className="absolute top-4 left-4 flex items-center gap-2">
              {Object.values(featureTypes).map((type) => {
                const catImg = categoryImages[type.label]
                return (
                  <span
                    key={type.label}
                    className="relative rounded-md bg-primary/20 px-3 py-1 text-xs font-medium text-primary"
                  >
                    {catImg && (
                      <PhotoImage
                        filename={catImg.filename}
                        alt={type.label}
                        width={16}
                        height={16}
                        className="mr-1.5 rounded object-cover"
                      />
                    )}
                    {type.label}
                  </span>
                )
              })}
            </div>
            <svg
              className="absolute bottom-4 right-4 w-32 h-32 text-primary/20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <h2 className="text-2xl font-bold mb-6">How It Works</h2>

            <ol className="space-y-4">
              {steps.map((step) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <svg
                      className="w-4 h-4 text-primary"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="font-medium mb-1">{step.title}</h3>
                    <p className="text-muted-foreground text-sm">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-6">Featured Accessibility Features</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 fade-in">
              {locations.map((location) => (
                <div
                  key={location.id}
                  className="rounded-md border border-border p-4 hover:border-primary transition-colors cursor-pointer flex flex-col min-h-[280px]"
                >
                  <span className="self-start rounded-md bg-primary/10 text-primary px-2.5 py-1 text-xs font-medium mb-3">
                    {location.feature_type}
                  </span>

                  <h3 className="font-medium truncate">{location.name}</h3>

                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {location.description || 'No description available'}
                  </p>

                  <div className="mt-auto">
                    <Button
                      variant="link"
                      onClick={() => navigate(`/locations/${location.id}`)}
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              ))}

              {locations.length === 0 && (
                <div className="col-span-2 text-center py-8">
                  <svg
                    className="mx-auto mb-4 w-12 h-12 text-muted-foreground"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  <h3 className="text-lg font-medium mb-2">No locations found</h3>
                  <p className="text-muted-foreground">
                    Try exploring the map to discover accessibility features.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </section>
  )
}

export default Home