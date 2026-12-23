import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Button from '../components/Button.jsx'
import Input from '../components/Input.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import { Eye, EyeOff } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'

const Login = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const { login, isAuthenticated } = useAuth()

  if (isAuthenticated) {
    return <Navigate to="/map" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!isOnline) {
      setError('You need an internet connection to log in or register.')
      return
    }

    try {
      setIsLoading(true)
      await login(email, password)
      navigate('/map')
    } catch (err) {
      if (!isOnline || err instanceof TypeError) {
        setError('You need an internet connection to log in or register.')
      } else {
        setError(err.message)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      {/* Themed side panel - beside form on desktop, stacked compact on phones */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 max-w-5xl mx-auto w-full px-6 py-8 lg:py-16">
        <div
          className="lg:w-1/2 flex-col items-start p-8 max-w-md w-full shrink-0 lg:hidden"
          aria-hidden="true"
        >
          <div className="w-full max-w-md mb-6">
            {/* Subtle SVG map grid visual */}
            <svg
              width="280"
              height="196"
              viewBox="0 0 200 140"
              role="img"
              aria-hidden="true"
              className="w-full h-auto"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <style>{`
                  @keyframes accessmap-pulse-ring {
                    0% { transform: scale(1); opacity: 1; }
                    70% { transform: scale(2.5); opacity: 0; }
                    100% { transform: scale(1); opacity: 1; }
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .accessmap-pulse-ring { animation: none !important; }
                  }
                `}</style>
              </defs>
              {/* Map grid */}
              <rect x="20" y="20" width="160" height="100" fill="none" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="100" y1="20" x2="100" y2="120" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="20" y1="70" x2="180" y2="70" stroke="#e2e8f0" strokeWidth="1" />
              {/* Marker 1: Triangle (Ramp) */}
              <g transform="translate(60, 40)">
                <polygon points="0,-6 6,6 -6,6" fill="#16a34a" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite' }} />
              </g>
              {/* Marker 2: Square (Kerb cut) */}
              <g transform="translate(100, 70)">
                <rect x="-5" y="-5" width="10" height="10" fill="#16a34a" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite 1s' }} />
              </g>
              {/* Marker 3: Cross (Accessible entrance) */}
              <g transform="translate(140, 100)">
                <path d="M-4,0 L4,0 M0,-4 L0,4" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite 2s' }} />
              </g>
            </svg>
          </div>
          <div className="w-full max-w-md text-left space-y-2">
            <h2 className="text-lg font-bold text-foreground">Find, report and verify accessibility across Lagos</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Explore ramps, kerb cuts and accessible entrances on a Lagos map.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Report what you find, and add places that are missing.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Confirm or dispute reports and rate locations so the information stays trustworthy.
            </p>
          </div>
        </div>
        <div
          className="hidden lg:flex lg:w-1/2 flex-col items-start p-8 max-w-md w-full shrink-0"
          aria-hidden="true"
        >
          <div className="w-full max-w-md mb-8">
            {/* Subtle SVG map grid visual */}
            <svg
              width="320"
              height="224"
              viewBox="0 0 200 140"
              role="img"
              aria-hidden="true"
              className="w-full h-auto"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <style>{`
                  @keyframes accessmap-pulse-ring {
                    0% { transform: scale(1); opacity: 1; }
                    70% { transform: scale(2.5); opacity: 0; }
                    100% { transform: scale(1); opacity: 1; }
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .accessmap-pulse-ring { animation: none !important; }
                  }
                `}</style>
              </defs>
              {/* Map grid */}
              <rect x="20" y="20" width="160" height="100" fill="none" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="100" y1="20" x2="100" y2="120" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="20" y1="70" x2="180" y2="70" stroke="#e2e8f0" strokeWidth="1" />
              {/* Marker 1: Triangle (Ramp) */}
              <g transform="translate(60, 40)">
                <polygon points="0,-6 6,6 -6,6" fill="#16a34a" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite' }} />
              </g>
              {/* Marker 2: Square (Kerb cut) */}
              <g transform="translate(100, 70)">
                <rect x="-5" y="-5" width="10" height="10" fill="#16a34a" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite 1s' }} />
              </g>
              {/* Marker 3: Cross (Accessible entrance) */}
              <g transform="translate(140, 100)">
                <path d="M-4,0 L4,0 M0,-4 L0,4" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
                <circle cx="0" cy="0" r="6" fill="none" stroke="#16a34a" strokeWidth="2" className="accessmap-pulse-ring" style={{ animation: 'accessmap-pulse-ring 3s ease-in-out infinite 2s' }} />
              </g>
            </svg>
          </div>
          <div className="w-full max-w-md text-left space-y-3">
            <h2 className="text-xl font-bold text-foreground">Find, report and verify accessibility across Lagos</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Explore ramps, kerb cuts and accessible entrances on a Lagos map.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Report what you find, and add places that are missing.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Confirm or dispute reports and rate locations so the information stays trustworthy.
            </p>
          </div>
        </div>

        {/* Login form */}
        <div className="w-full max-w-md lg:w-1/2 lg:max-w-none">
          <div className="rounded-2xl bg-gradient-to-br from-primary/5 to-background/50 border border-border p-6 md:p-12 max-w-md mx-auto lg:mx-0 break-words">
          <h2 className="text-2xl font-bold mb-6">Welcome back</h2>

          {error && <ErrorMessage message={error} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              required
              className="text-base"
            />

            {/* Password field with show/hide toggle */}
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
                className="text-base"
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoading}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-r-md disabled:opacity-50 h-11"
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-md bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 h-11 text-base font-medium transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

<p className="mt-4 text-sm text-muted-foreground">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="underline underline-offset-2 hover:text-primary"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
    </section>
  )
}

export default Login