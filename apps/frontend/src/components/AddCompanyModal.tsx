import { useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../lib/api';
import { useToastStore } from '../stores/toastStore';

interface AddCompanyModalProps {
    isOpen: boolean;
    onClose: () => void;
    portfolioId: string;
    onSuccess: () => void;
}

export function AddCompanyModal({ isOpen, onClose, portfolioId, onSuccess }: AddCompanyModalProps) {
    const [formData, setFormData] = useState({
        name: '',
        industry: '',
        primaryPhone: '',
        primaryEmail: '',
        city: '',
        websiteUrl: '',
        notes: '',
        status: 'NEW' as 'NEW' | 'HOT_LEAD' | 'FOLLOW_UP' | 'COLD',
    });
    const [loading, setLoading] = useState(false);
    const addToast = useToastStore((state) => state.addToast);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            await api.post('/api/companies', {
                ...formData,
                portfolioId,
            });

            addToast('Company added successfully!', 'success');
            onSuccess();
            onClose();
            setFormData({
                name: '',
                industry: '',
                primaryPhone: '',
                primaryEmail: '',
                city: '',
                websiteUrl: '',
                notes: '',
                status: 'NEW',
            });
        } catch (error: any) {
            addToast(error.response?.data?.message || 'Failed to add company', 'error');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
            <div className="w-full max-w-2xl bg-card border border-border rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
                {/* Header */}
                <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-card">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Add New Company</h2>
                        <p className="text-muted-foreground mt-1">Create a new company contact</p>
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
                    <div className="grid grid-cols-2 gap-6">
                        <div className="col-span-2">
                            <label className="block text-sm font-medium mb-2">Company Name *</label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="Acme Corporation"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Niche *</label>
                            <input
                                type="text"
                                required
                                value={formData.industry}
                                onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="Technology"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Status</label>
                            <select
                                value={formData.status}
                                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                            >
                                <option value="NEW">New</option>
                                <option value="HOT_LEAD">Hot Lead</option>
                                <option value="FOLLOW_UP">Follow Up</option>
                                <option value="COLD">Cold</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Phone *</label>
                            <input
                                type="tel"
                                required
                                value={formData.primaryPhone}
                                onChange={(e) => setFormData({ ...formData, primaryPhone: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="(555) 123-4567"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Email *</label>
                            <input
                                type="email"
                                required
                                value={formData.primaryEmail}
                                onChange={(e) => setFormData({ ...formData, primaryEmail: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="contact@company.com"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">City</label>
                            <input
                                type="text"
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="London"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Website URL</label>
                            <input
                                type="url"
                                value={formData.websiteUrl}
                                onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                placeholder="https://example.co.uk"
                            />
                        </div>

                        <div className="col-span-2">
                            <label className="block text-sm font-medium mb-2">Notes</label>
                            <textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                rows={3}
                                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none"
                                placeholder="Additional notes about this company..."
                            />
                        </div>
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
                            {loading ? 'Adding...' : 'Add Company'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
