import { useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { fromDateTimeLocal } from '../lib/utils';
import { useToastStore } from '../stores/toastStore';
import { ConfirmationDialog } from './ConfirmationDialog';

export interface Activity {
    id: string;
    type: 'CALL' | 'APPOINTMENT';
    notes: string | null;
    scheduledAt: string | null;
    createdAt: string;
    userName: string | null;
}

const TYPES = {
    CALL: { label: 'Call', icon: '📞', button: 'Log call', saved: 'Call logged' },
    APPOINTMENT: { label: 'Appointment', icon: '📅', button: 'Log appointment', saved: 'Appointment logged' },
};

interface ActivityCardProps {
    companyId: string;
    activities: Activity[];
    onChange: () => Promise<void>;
}

export function ActivityCard({ companyId, activities, onChange }: ActivityCardProps) {
    const [adding, setAdding] = useState<Activity['type'] | null>(null);
    const [notes, setNotes] = useState('');
    const [scheduledAt, setScheduledAt] = useState('');
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState<Activity | null>(null);
    const addToast = useToastStore((state) => state.addToast);

    const close = () => {
        setAdding(null);
        setNotes('');
        setScheduledAt('');
    };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!adding || saving) return;
        setSaving(true);
        try {
            await api.post(`/api/companies/${companyId}/activities`, {
                type: adding,
                notes,
                scheduledAt: adding === 'APPOINTMENT' ? fromDateTimeLocal(scheduledAt) : null,
            });
            await onChange();
            addToast(TYPES[adding].saved, 'success');
            close();
        } catch (error) {
            addToast(errorMessage(error, 'Failed to save'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (activity: Activity) => {
        try {
            await api.delete(`/api/companies/${companyId}/activities/${activity.id}`);
            await onChange();
            addToast('Entry removed', 'success');
        } catch (error) {
            addToast(errorMessage(error, 'Failed to remove the entry'), 'error');
        }
    };

    return (
        <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h3 className="text-lg font-bold flex items-center gap-2">
                    <span className="p-2 rounded-lg bg-blue-50 text-blue-600">📞</span>
                    Calls & Appointments
                </h3>
                <div className="flex gap-2">
                    {(['CALL', 'APPOINTMENT'] as const).map((type) => (
                        <button
                            key={type}
                            onClick={() => setAdding(type)}
                            className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${adding === type
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-secondary text-foreground border-border hover:bg-secondary/80'
                                }`}
                        >
                            {TYPES[type].button}
                        </button>
                    ))}
                </div>
            </div>

            {adding && (
                <form onSubmit={save} className="mb-6 p-4 rounded-2xl bg-secondary/30 space-y-4">
                    {adding === 'APPOINTMENT' && (
                        <div>
                            <label htmlFor="appointment-time" className="block text-sm font-medium mb-1">Date and time</label>
                            <input
                                id="appointment-time"
                                type="datetime-local"
                                required
                                value={scheduledAt}
                                onChange={(e) => setScheduledAt(e.target.value)}
                                className="w-full sm:w-auto bg-background border border-border rounded-xl px-4 py-2 outline-none focus:border-primary"
                            />
                        </div>
                    )}
                    <div>
                        <label htmlFor="activity-notes" className="block text-sm font-medium mb-1">Notes (optional)</label>
                        <textarea
                            id="activity-notes"
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full bg-background border border-border rounded-xl px-4 py-2 outline-none focus:border-primary resize-none"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                            {saving ? 'Saving...' : `Save ${TYPES[adding].label.toLowerCase()}`}
                        </button>
                        <button type="button" onClick={close} className="px-5 py-2 rounded-xl bg-background border border-border text-sm font-medium">
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {activities.length === 0 ? (
                <p className="text-sm text-muted-foreground">No calls or appointments yet.</p>
            ) : (
                <ul className="space-y-2 max-h-80 overflow-y-auto">
                    {activities.map((activity) => (
                        <li key={activity.id} className="flex items-start gap-3 p-3 rounded-xl border border-border/50">
                            <span className="text-lg">{TYPES[activity.type].icon}</span>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold">
                                    {TYPES[activity.type].label}
                                    {activity.scheduledAt && ` for ${new Date(activity.scheduledAt).toLocaleString()}`}
                                </p>
                                {activity.notes && <p className="text-sm whitespace-pre-wrap break-words">{activity.notes}</p>}
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Logged {new Date(activity.createdAt).toLocaleString()}
                                    {activity.userName && ` by ${activity.userName}`}
                                </p>
                            </div>
                            <button
                                onClick={() => setDeleting(activity)}
                                aria-label={`Remove ${TYPES[activity.type].label.toLowerCase()}`}
                                className="p-1 opacity-60 hover:opacity-100"
                            >
                                🗑️
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <ConfirmationDialog
                isOpen={deleting !== null}
                onClose={() => setDeleting(null)}
                onConfirm={() => deleting && remove(deleting)}
                title="Remove this entry?"
                message="It will also be removed from the dashboard figures."
                confirmLabel="Remove"
                isDestructive
            />
        </div>
    );
}
