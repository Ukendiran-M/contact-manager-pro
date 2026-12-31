import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api, { errorMessage } from '../lib/api';
import { useToastStore } from '../stores/toastStore';

interface EditPortfolioModalProps {
    isOpen: boolean;
    onClose: () => void;
    portfolio: {
        id: string;
        name: string;
        description: string;
    } | null;
    onSuccess: () => void;
}

export function EditPortfolioModal({ isOpen, onClose, portfolio, onSuccess }: EditPortfolioModalProps) {
    const [formData, setFormData] = useState({
        name: '',
        description: '',
    });
    const [loading, setLoading] = useState(false);
    const addToast = useToastStore((state) => state.addToast);

    useEffect(() => {
        if (portfolio) {
            setFormData({
                name: portfolio.name,
                description: portfolio.description,
            });
        }
    }, [portfolio]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!portfolio) return;

        setLoading(true);

        try {
            await api.put(`/api/portfolios/${portfolio.id}`, formData);

            addToast('Portfolio updated successfully!', 'success');
            onSuccess();
            onClose();
        } catch (error) {
            addToast(errorMessage(error, 'Failed to update portfolio'), 'error');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen || !portfolio) return null;

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
            <div className="w-full max-w-lg bg-card border border-border rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
                {/* Header */}
                <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-card">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Edit Portfolio</h2>
                        <p className="text-muted-foreground mt-1">Update portfolio details</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="h-9 w-9 rounded-full bg-muted/50 hover:bg-muted flex items-center justify-center transition-colors"
                    >
                        ✕
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-8 space-y-6">
                    <div>
                        <label className="block text-sm font-medium mb-2">Portfolio Name *</label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                            placeholder="My Portfolio"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-2">Description</label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            rows={3}
                            className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none"
                            placeholder="Describe this portfolio..."
                        />
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 justify-end pt-4 border-t border-border">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-2.5 rounded-xl border border-border bg-background hover:bg-muted transition-colors font-medium"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium shadow-lg shadow-primary/20 disabled:opacity-50"
                        >
                            {loading ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
