export interface ServiceStatus {
    hasWebsite: boolean;
    hasSEO: boolean;
    hasSocialAds: boolean;
    hasOrganicSocial: boolean;
    hasAutomations: boolean;
}

/** Every status a company can have, in the order it is offered. */
export const COMPANY_STATUSES = [
    { id: 'NEW', label: 'New', badge: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
    { id: 'FOLLOW_UP', label: 'Follow Up', badge: 'bg-yellow-50 text-yellow-700 border-yellow-200', dot: 'bg-yellow-500' },
    { id: 'HOT_LEAD', label: 'Hot Lead', badge: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
    { id: 'CLOSED', label: 'Client', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
    { id: 'COLD', label: 'Cold', badge: 'bg-gray-50 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
];

const FALLBACK_STATUS = COMPANY_STATUSES[COMPANY_STATUSES.length - 1];

export function companyStatus(id: string | null | undefined) {
    return COMPANY_STATUSES.find((status) => status.id === id) ?? { ...FALLBACK_STATUS, id: id ?? '', label: id ?? '-' };
}

/** Reads a status as people write it: "Hot Lead", "follow-up", "Client". Returns null if it is not one. */
export function parseCompanyStatus(value: string): string | null {
    const key = value.toUpperCase().replace(/[^A-Z]/g, '').replace(/^(NEW|COLD)LEAD$/, '$1');
    const match = COMPANY_STATUSES.find(
        ({ id, label }) => id.replace('_', '') === key || label.toUpperCase().replace(' ', '') === key
    );
    return match?.id ?? null;
}
