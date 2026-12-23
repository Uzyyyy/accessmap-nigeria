import { useAuth } from '../context/AuthContext'

const Footer = () => {
  const { user } = useAuth()

  return (
    <footer className="border-t border-border py-8 mt-auto pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 break-words">
          <span className="text-sm text-muted-foreground block h-11 leading-8">
            AccessMap Nigeria
          </span>

          <nav className="flex flex-col sm:flex-row gap-4">
            <a href="#"
              className="block h-11 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Home
            </a>
            <a href="#"
              className="block h-11 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Map
            </a>
          </nav>

          <div className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} AccessMap Nigeria. Built for Lagos.
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer