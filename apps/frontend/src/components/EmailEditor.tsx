import { useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { useToastStore } from '../stores/toastStore';

export interface Email {
    id: string;
    campaignId: string;
    stage: number;
    subject: string;
    body: string;
    status: string;
    sentAt: string | null;
}

interface EmailEditorProps {
    email: Email;
    /** The company's address, if it has one */
    recipient: string | null;
    onChange: () => Promise<void>;
}

/** Edits an unsent email. It is sent from the user's own mail app, then marked as sent here. */
export function EmailEditor({ email, recipient, onChange }: EmailEditorProps) {
    const [subject, setSubject] = useState(email.subject);
    const [body, setBody] = useState(email.body);
    const [saving, setSaving] = useState(false);
    const addToast = useToastStore((state) => state.addToast);
    const changed = subject !== email.subject || body !== email.body;

    const run = async (action: () => Promise<void>) => {
        if (saving) return;
        setSaving(true);
        try {
            await action();
        } catch (error) {
            addToast(errorMessage(error, 'Failed to save the email'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const saveDraft = async () => {
        if (changed) await api.put(`/api/campaigns/emails/${email.id}`, { subject, body });
    };

    const save = () => run(async () => {
        await saveDraft();
        await onChange();
        addToast('Draft saved', 'success');
    });

    const markSent = () => run(async () => {
        await saveDraft();
        await api.patch(`/api/campaigns/emails/${email.id}/sent`, { sent: true });
        await onChange();
        addToast('Email marked as sent', 'success');
    });

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(`${subject}\n\n${body}`);
            addToast('Email text copied', 'success');
        } catch {
            addToast('Copying is blocked by the browser. Select the text and copy it instead.', 'error');
        }
    };

    const mailto = `mailto:${encodeURIComponent(recipient ?? '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
    const field = 'w-full bg-background border border-border rounded-xl px-4 py-2 text-sm outline-none focus:border-primary';
    const button = 'px-4 py-2 rounded-xl text-sm font-medium border border-border bg-background hover:bg-secondary transition-colors disabled:opacity-50';

    return (
        <div className="mt-4 space-y-3">
            <p className="text-sm">
                <span className="text-muted-foreground">To: </span>
                {recipient || <span className="text-amber-700">This company has no email address. Add one on its page, or type one in your mail app.</span>}
            </p>
            <div>
                <label htmlFor={`subject-${email.id}`} className="block text-xs font-semibold text-muted-foreground mb-1">Subject</label>
                <input id={`subject-${email.id}`} type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
            </div>
            <div>
                <label htmlFor={`body-${email.id}`} className="block text-xs font-semibold text-muted-foreground mb-1">Message</label>
                <textarea id={`body-${email.id}`} rows={7} value={body} onChange={(e) => setBody(e.target.value)} className={field} />
                <p className="text-xs text-muted-foreground mt-1">This is a short starting point. Finish the text before you send it.</p>
            </div>
            <div className="flex flex-wrap gap-2">
                <a href={mailto} className="px-4 py-2 rounded-xl text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                    Open in mail app
                </a>
                <button type="button" onClick={copy} className={button}>Copy text</button>
                <button type="button" onClick={save} disabled={saving || !changed} className={button}>Save draft</button>
                <button type="button" onClick={markSent} disabled={saving} className={button}>Mark as sent</button>
            </div>
        </div>
    );
}
