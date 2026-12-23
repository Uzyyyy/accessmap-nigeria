import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getCachedUser } from '../services/api.js'
import { clearUser, listItems } from '../utils/offlineQueue.js'

const Button = ({ children, type = 'button', variant = 'primary', disabled, onClick, className = '' }) => {
  const variantClasses = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    subtle: 'bg-background hover:bg-border/30',
    link: 'underline underline-offset-2 hover:text-primary',
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`
        inline-flex items-center justify-center rounded-md h-11 text-base font-medium 
        transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring 
        focus-visible:ring-offset-2 ${variantClasses[variant]}
        ${className}
      `}
    >
      {children}
    </button>
  )
}

const LogoutButton = ({ className = '' }) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    const queueUserId = user?.id ?? getCachedUser()?.id ?? null

    if (queueUserId != null) {
      const saved = await listItems(queueUserId)
      if (saved.length > 0) {
        const confirmed = window.confirm(
          `You have ${saved.length} unsent item(s). Logging out will delete them from this device. Log out anyway?`
        )
        if (!confirmed) return
        await clearUser(queueUserId)
      }
    }

    await logout()
    navigate('/login')
  }

  return (
    <Button variant="subtle" onClick={handleLogout} className={`px-4 py-2.5 ${className}`}>
      Log out
    </Button>
  )
}

export default Button
export { Button, LogoutButton }
