import { useLocation, useNavigate } from 'react-router-dom'

const BackButton = () => {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (pathname === '/') return null

  // Where to go when there is no earlier page (for example a page opened in a new tab)
  const fallback = pathname.startsWith('/admin/')
    ? '/admin'
    : pathname.startsWith('/locations/')
    ? '/map'
    : '/'

  const handleBack = () => {
    // React Router stores the position in the history; above 0 means there is a page to go back to
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1)
    } else {
      navigate(fallback)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 pt-2">
      <button
        type="button"
        onClick={handleBack}
        className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span aria-hidden="true">&larr;</span> Back
      </button>
    </div>
  )
}

export default BackButton