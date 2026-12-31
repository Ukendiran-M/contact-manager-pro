import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

/** Formats an ISO timestamp for a datetime-local input, which works in the user's own time zone. */
export function toDateTimeLocal(iso: string | null | undefined): string {
    if (!iso) return '';
    const date = new Date(iso);
    const pad = (value: number, length = 2) => String(value).padStart(length, '0');
    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Reads a datetime-local input back into an ISO timestamp. */
export function fromDateTimeLocal(value: string): string | null {
    return value ? new Date(value).toISOString() : null;
}

/** Turns "example.com" into a full link. Returns null for text that is not a web address, such as "No". */
export function toExternalUrl(value: string | null | undefined): string | null {
    const text = value?.trim();
    if (!text) return null;
    if (/^https?:\/\/\S+$/i.test(text)) return text;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text) ? `https://${text}` : null;
}

/** Reads a number input. An empty box means no value. */
export function toNumber(value: string): number | null {
    const number = Number(value);
    return value.trim() === '' || Number.isNaN(number) ? null : number;
}
