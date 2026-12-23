
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api.js'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'

const Register = () => {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Password visibility states
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/map" replace />
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const validate = () => {
    const newErrors = {}

    if (!form.name.trim()) {
      newErrors.name = 'Full name is required'
    }

    if (!form.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      newErrors.email = 'Enter a valid email address'
    }

    if (!form.password) {
      newErrors.password = 'Password is required'
    } else if (form.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters'
    } else if (!/[A-Z]/.test(form.password)) {
      newErrors.password = 'Password needs at least one uppercase letter'
    } else if (!/[a-z]/.test(form.password)) {
      newErrors.password = 'Password needs at least one lowercase letter'
    } else if (!/[0-9]/.test(form.password)) {
      newErrors.password = 'Password needs at least one number'
    }

    if (!form.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password'
    } else if (form.password !== form.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match'
    }

    return newErrors
  }

  const handleSubmit = async (e) => {
  e.preventDefault()
  setServerError('')

  const newErrors = validate()
  setErrors(newErrors)

  if (Object.keys(newErrors).length > 0) return

  if (!isOnline) {
    setServerError('You need an internet connection to log in or register.')
    return
  }

  setIsLoading(true)

  let accountCreated = false

  try {
    // Create the account
    await api.register(
      form.name.trim(),
      form.email.trim(),
      form.password
    )

    accountCreated = true

    // Automatically log in the newly registered user
    await login(form.email.trim(), form.password)

    // Redirect to the map homepage
    navigate('/map', { replace: true })

  } catch (err) {
    if (!accountCreated && (!isOnline || err instanceof TypeError)) {
      setServerError('You need an internet connection to log in or register.')
    } else {
      setServerError(
        accountCreated
          ? 'Your account was created, but automatic login failed. Please log in manually.'
          : err.message || 'Registration failed. Please try again.'
      )
    }
  } finally {
    setIsLoading(false)
  }
}

  const inputClass =
    'w-full rounded-md border border-border px-3 py-2 text-base ring-1 ring-inset ring-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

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

        {/* Registration form */}
        <div className="w-full max-w-md lg:w-1/2 lg:max-w-none">
          <div className="rounded-2xl bg-gradient-to-br from-primary/5 to-background/50 border border-border p-6 md:p-12 max-w-md mx-auto lg:mx-0 break-words">
          <Link
            to="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            &larr; Back to home
          </Link>

          <h1 className="text-2xl font-bold mt-6 mb-1">
            Create your account
          </h1>

          <p className="text-sm text-muted-foreground mb-8">
            Join AccessMap Nigeria and help map accessibility across Lagos.
          </p>

          {success && (
            <div
              role="status"
              className="mb-6 rounded-md border border-border bg-secondary p-4 text-sm"
            >
              Account created. Redirecting you to log in...
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mb-6 rounded-md border border-red-200 p-4 text-sm text-red-800"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Full name */}
          <div>
            <label
              htmlFor="name"
              className="block text-sm font-medium mb-1"
            >
              Full name
            </label>

            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              disabled={isLoading}
              className={inputClass}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'name-error' : undefined}
            />

            {errors.name && (
              <p id="name-error" className="text-sm text-red-700 mt-1">
                {errors.name}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium mb-1"
            >
              Email
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              disabled={isLoading}
              className={inputClass}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />

            {errors.email && (
              <p id="email-error" className="text-sm text-red-700 mt-1">
                {errors.email}
              </p>
            )}
          </div>

          {/* Password with visibility toggle */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium mb-1"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                disabled={isLoading}
                className={`${inputClass} pr-10`}
                aria-invalid={!!errors.password}
                aria-describedby="password-help"
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoading}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-r-md disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            <p
              id="password-help"
              className="text-xs text-muted-foreground mt-1"
            >
              At least 8 characters, with an uppercase letter, a lowercase
              letter and a number.
            </p>

            {errors.password && (
              <p className="text-sm text-red-700 mt-1">
                {errors.password}
              </p>
            )}
          </div>

          {/* Confirm password with separate visibility toggle */}
          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium mb-1"
            >
              Confirm password
            </label>

            <div className="relative">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={handleChange}
                disabled={isLoading}
                className={`${inputClass} pr-10`}
                aria-invalid={!!errors.confirmPassword}
                aria-describedby={
                  errors.confirmPassword ? 'confirm-error' : undefined
                }
              />

              <button
                type="button"
                onClick={() =>
                  setShowConfirmPassword((prev) => !prev)
                }
                disabled={isLoading}
                aria-label={
                  showConfirmPassword ? 'Hide password' : 'Show password'
                }
                aria-pressed={showConfirmPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-r-md disabled:opacity-50"
              >
                {showConfirmPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            {errors.confirmPassword && (
              <p id="confirm-error" className="text-sm text-red-700 mt-1">
                {errors.confirmPassword}
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading || success}
            className="w-full rounded-md bg-primary text-primary-foreground h-11 py-2.5 px-4 text-base font-medium hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {isLoading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

<p className="mt-6 text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link
            to="/login"
            className="underline underline-offset-2 hover:text-primary"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
    </div>
    </section>
  )
}

export default Register
