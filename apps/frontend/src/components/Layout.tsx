import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { Toast } from './Toast'
import { cn } from '../lib/utils'

const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: '📊' },
    { name: 'Portfolios', href: '/portfolios', icon: '📁' },
    { name: 'Campaigns', href: '/campaigns', icon: '📧' },
]

export function Layout() {
    const { user, logout } = useAuthStore()
    const location = useLocation()
    const navigate = useNavigate()

    const handleLogout = () => {
        logout()
        navigate('/login')
    }

    return (
        <div className="min-h-screen bg-background text-foreground flex">
            <Toast />
            {/* Elegant Sidebar */}
            <div className="fixed inset-y-0 left-0 w-72 bg-card border-r border-border/50 shadow-xl z-20 hidden md:flex flex-col backdrop-blur-sm bg-opacity-95">
                <div className="flex px-8 py-8 items-center border-b border-border/50">
                    <div className="h-8 w-8 rounded-lg bg-primary mr-3 flex items-center justify-center text-primary-foreground font-bold shadow-lg shadow-primary/25">
                        CM
                    </div>
                    <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                        Contact Manager
                    </span>
                </div>

                <nav className="flex-1 px-4 py-8 space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 px-4">
                        Main Menu
                    </div>
                    {navigation.map((item) => {
                        const isActive = location.pathname.startsWith(item.href)
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
                                className={cn(
                                    "flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 group relative overflow-hidden",
                                    isActive
                                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                        : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                                )}
                            >
                                <span className={cn(
                                    "mr-3 text-lg transition-transform duration-200 group-hover:scale-110",
                                    isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                                )}>
                                    {item.icon}
                                </span>
                                {item.name}
                                {isActive && (
                                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-white/20 rounded-l-full blur-sm" />
                                )}
                            </Link>
                        )
                    })}
                </nav>

                <div className="p-6 border-t border-border/50 bg-secondary/30">
                    <div className="flex items-center gap-4 mb-4 p-3 rounded-xl bg-background/50 border border-border/50 backdrop-blur-sm">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-indigo-500 flex items-center justify-center text-white shadow-md">
                            {user?.name?.[0]?.toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate">{user?.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-all duration-200 text-sm font-medium shadow-sm active:scale-95"
                    >
                        Sign out
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 min-w-0 md:pl-72 transition-all duration-300">
                {/* The sidebar is hidden on small screens */}
                <header className="md:hidden sticky top-0 z-20 bg-card border-b border-border px-4 pt-3 pb-2">
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-bold tracking-tight">Contact Manager</span>
                        <button onClick={handleLogout} className="text-sm font-medium px-3 py-1.5 rounded-lg border border-border">
                            Sign out
                        </button>
                    </div>
                    <nav className="flex gap-1 mt-2">
                        {navigation.map((item) => (
                            <Link
                                key={item.name}
                                to={item.href}
                                className={cn(
                                    "flex-1 text-center px-2 py-2 text-sm font-medium rounded-lg",
                                    location.pathname.startsWith(item.href) ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                                )}
                            >
                                {item.name}
                            </Link>
                        ))}
                    </nav>
                </header>

                <main className="max-w-7xl mx-auto p-4 md:p-8 animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}
