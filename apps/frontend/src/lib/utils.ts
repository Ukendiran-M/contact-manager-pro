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
