import { useToastStore } from '../stores/toastStore';

export function Toast() {
    const toasts = useToastStore((state) => state.toasts);
    const removeToast = useToastStore((state) => state.removeToast);

    if (toasts.length === 0) return null;

    return (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[10000] space-y-3 w-[calc(100vw-2rem)] max-w-md">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className={`rounded-xl px-6 py-4 shadow-2xl border-2 backdrop-blur-sm animate-in slide-in-from-bottom duration-300 ${toast.type === 'success'
                            ? 'bg-green-500/95 border-green-400 text-white'
                            : toast.type === 'error'
                                ? 'bg-red-500/95 border-red-400 text-white'
                                : 'bg-blue-500/95 border-blue-400 text-white'
                        }`}
                >
                    <div className="flex items-center gap-4">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                            <span className="text-xl">
                                {toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}
                            </span>
                        </div>
                        <p className="flex-1 font-semibold text-sm">{toast.message}</p>
                        <button
                            onClick={() => removeToast(toast.id)}
                            className="flex-shrink-0 w-6 h-6 rounded-full hover:bg-white/20 flex items-center justify-center transition-colors"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            ))}
        </div>
    );
}
