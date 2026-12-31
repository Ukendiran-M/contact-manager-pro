import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useToastStore } from '../stores/toastStore';

export function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

    const login = useAuthStore((state) => state.login);
    const addToast = useToastStore((state) => state.addToast);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(email, password);
            addToast('Welcome back! 👋', 'success');
            navigate('/dashboard');
        } catch (err) {
            setError((err as Error).message || 'Login failed');
        } finally {
            setLoading(false);
        }
    };

    if (isAuthenticated) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <div className="min-h-screen flex w-full">
            {/* Left Side - Form */}
            <div className="flex-1 flex items-center justify-center p-8 bg-background animate-in slide-in-from-left duration-500">
                <div className="w-full max-w-sm space-y-8">
                    <div className="space-y-2">
                        <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
                        <p className="text-muted-foreground">Enter your credentials to access your account</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70" htmlFor="email">
                                    Email
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    placeholder="name@example.com"
                                    className="flex h-12 w-full rounded-xl border border-input bg-transparent px-4 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70" htmlFor="password">
                                        Password
                                    </label>
                                    <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => setShowHelp(!showHelp)}>
                                        Forgot password?
                                    </button>
                                </div>
                                {showHelp && (
                                    <p className="text-sm text-muted-foreground bg-secondary rounded-lg p-3">
                                        Ask the person who manages Contact Manager to set a new password for you.
                                    </p>
                                )}
                                <input
                                    id="password"
                                    type="password"
                                    placeholder="••••••••"
                                    className="flex h-12 w-full rounded-xl border border-input bg-transparent px-4 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        {error && (
                            <div className="p-3 text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2">
                                <span className="text-lg">⚠️</span> {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="inline-flex items-center justify-center rounded-xl text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-12 w-full shadow-lg shadow-primary/20"
                        >
                            {loading ? (
                                <>
                                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                                    Signing in...
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </button>
                    </form>
                </div>
            </div>

            {/* Right Side - Branding */}
            <div className="hidden lg:flex flex-1 bg-muted relative overflow-hidden bg-zinc-900 border-l border-white/10">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 via-primary/5 to-transparent" />
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20" />

                {/* Abstract shapes */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/20 rounded-full blur-[120px] animate-pulse" />

                <div className="relative z-10 flex flex-col items-center justify-center w-full p-20 text-center space-y-8">
                    <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary to-primary/50 shadow-2xl flex items-center justify-center text-4xl mb-4 border border-white/10">
                        📊
                    </div>

                    <div className="space-y-4">
                        <h2 className="text-4xl font-bold tracking-tight text-white">
                            Manage contacts like a pro
                        </h2>
                        <p className="text-zinc-400 text-lg max-w-md mx-auto leading-relaxed">
                            Automate your outreach, track service gaps, and close more deals with our intelligent CRM platform.
                        </p>
                    </div>

                    {/* Testimonial / Social Proof */}
                    <div className="mt-12 p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md max-w-sm">
                        <div className="flex gap-1 mb-3 justify-center">
                            {[1, 2, 3, 4, 5].map((i) => (
                                <span key={i} className="text-yellow-400">★</span>
                            ))}
                        </div>
                        <p className="text-zinc-300 text-sm italic">
                            "This platform completely transformed how we handle our sales pipeline. The automation features are a game changer."
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
