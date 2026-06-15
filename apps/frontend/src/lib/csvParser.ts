import * as XLSX from 'xlsx';

interface ParsedCompany {
    name: string;
    industry: string;
    primaryPhone: string;
    primaryEmail?: string | null;
    status: string;
    notes?: string;
    city?: string | null;
    websiteUrl?: string | null;
    googleRating?: number | null;
    reviewCount?: number | null;
    websiteQuality?: string | null;
    socialMediaWeak?: boolean | null;
    decisionMaker?: string | null;
    nextFollowUpDate?: string | null;
    lastContactDate?: string | null;
    leadScore?: number | null;
    serviceStatus: {
        hasWebsite: boolean;
        hasSEO: boolean;
        hasSocialAds: boolean;
        hasOrganicSocial: boolean;
        hasAutomations: boolean;
    };
}

interface ParseResult {
    success: boolean;
    data?: ParsedCompany[];
    errors?: Array<{ row: number; message: string }>;
}

function parseBoolean(value: any): boolean {
    if (typeof value === 'boolean') return value;
    const normalized = String(value).toLowerCase().trim();
    return normalized === 'yes' || normalized === 'true' || normalized === '1' || normalized === 'y';
}

function validateAndMapRow(row: any, rowIndex: number): { data?: ParsedCompany; error?: { row: number; message: string } } {
    try {
        // Validate required fields
        if (!row['Company Name']) return { error: { row: rowIndex, message: 'Company Name is required' } };
        if (!row['Industry']) return { error: { row: rowIndex, message: 'Industry is required' } };
        const cleanEmail = (val: any) => {
            const str = String(val || '').trim();
            if (!str || ['N/A', 'NA', '-', 'NONE', 'NULL', 'TBD', 'UNKNOWN', '?'].includes(str.toUpperCase())) return '';
            
            // Extract the first valid email address if there are multiple or extra text (like 'john@abc.com (CEO)')
            const emailMatch = str.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
            if (emailMatch) {
                return emailMatch[1];
            }
            
            // If the field contains text but absolutely no email address (like a comment or note), we ignore it instead of failing the whole row.
            return '';
        };

        const cleanNumber = (val: any) => {
            const str = String(val || '').trim();
            return !str || ['N/A', 'NA', '-', 'NONE', 'NULL'].includes(str.toUpperCase()) ? null : str;
        };

        const cleanDate = (val: any) => {
            const str = String(val || '').trim();
            return !str || ['N/A', 'NA', '-', 'NONE', 'NULL'].includes(str.toUpperCase()) ? null : str;
        };

        const primaryEmail = cleanEmail(row['Primary Email']);

        // Validate email format only if provided
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (primaryEmail && !emailRegex.test(primaryEmail)) {
            return { error: { row: rowIndex, message: `Invalid email format: "${row['Primary Email']}"` } };
        }

        // Parse status
        const status = (row['Status'] || 'NEW').toUpperCase();
        const validStatuses = ['NEW', 'HOT_LEAD', 'FOLLOW_UP', 'COLD'];
        const finalStatus = validStatuses.includes(status) ? status : 'NEW';

        const rawGRating = cleanNumber(row['Google Rating']);
        const rawReview = cleanNumber(row['Review Count']);
        const rawLead = cleanNumber(row['Lead Score']);

        return {
            data: {
                name: row['Company Name'],
                industry: row['Industry'],
                primaryPhone: row['Primary Phone'] || '',
                primaryEmail: primaryEmail,
                status: finalStatus,
                notes: row['Notes'] || '',
                city: row['City'] || null,
                websiteUrl: row['Website URL'] || row['Website'] || null,
                googleRating: rawGRating ? parseFloat(rawGRating) : null,
                reviewCount: rawReview ? parseInt(rawReview, 10) : null,
                websiteQuality: row['Website Quality'] || null,
                socialMediaWeak: row['Social Media Weak'] !== undefined && row['Social Media Weak'] !== '' ? parseBoolean(row['Social Media Weak']) : null,
                decisionMaker: row['Decision Maker'] || null,
                nextFollowUpDate: cleanDate(row['Next Follow Up Date']),
                lastContactDate: cleanDate(row['Last Contact Date']),
                leadScore: rawLead ? parseInt(rawLead, 10) : null,
                serviceStatus: {
                    hasWebsite: parseBoolean(row['Website']),
                    hasSEO: parseBoolean(row['SEO']),
                    hasSocialAds: parseBoolean(row['Social Ads']),
                    hasOrganicSocial: parseBoolean(row['Organic Social']),
                    hasAutomations: parseBoolean(row['Automations']),
                },
            }
        };
    } catch (error: any) {
        return { error: { row: rowIndex, message: error.message || 'Unknown validation error' } };
    }
}

export function parseCSV(csvText: string): ParseResult {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) {
        return { success: false, errors: [{ row: 0, message: 'File is empty or missing headers' }] };
    }

    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '')); // Basic quote stripping
    const companies: ParsedCompany[] = [];
    const errors: Array<{ row: number; message: string }> = [];

    // Check headers
    const requiredHeaders = ['Company Name', 'Industry', 'Primary Phone'];
    const missing = requiredHeaders.filter(h => !headers.includes(h));
    if (missing.length > 0) {
        return { success: false, errors: [{ row: 0, message: `Missing headers: ${missing.join(', ')}` }] };
    }

    // Parse lines
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Basic CSV splitting (does not handle commas inside quotes well without regex, but sufficient for simple cases)
        // For robust CSV, we could use a library, but sticking to simple split for now or use XLSX.read with type string
        // Actually, XLSX handles CSV too! Let's assume this manual parser is for fallback or specific text handling.
        // But for consistency, let's just stick to this simple logic for now or upgrade to regex split.
        // Regex for CSV split: /,(?=(?:(?:[^"]*"){2})*[^"]*$)/
        const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));

        const row: any = {};
        headers.forEach((h, idx) => row[h] = values[idx] || '');

        const result = validateAndMapRow(row, i + 1);
        if (result.error) errors.push(result.error);
        if (result.data) companies.push(result.data);
    }

    return {
        success: companies.length > 0,
        data: companies,
        errors: errors.length > 0 ? errors : undefined,
    };
}

export function parseExcel(buffer: ArrayBuffer): ParseResult {
    try {
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Convert to JSON with headers provided by first row
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonData.length === 0) {
            return { success: false, errors: [{ row: 0, message: 'Worksheet is empty' }] };
        }

        const companies: ParsedCompany[] = [];
        const errors: Array<{ row: number; message: string }> = [];

        jsonData.forEach((row: any, index) => {
            // Trim keys if needed (XLSX usually handles this but good to be safe?)
            // Actually XLSX keys are verbatim.
            const result = validateAndMapRow(row, index + 2); // +2 because index 0 is row 2 (row 1 is header)
            if (result.error) errors.push(result.error);
            if (result.data) companies.push(result.data);
        });

        return {
            success: companies.length > 0,
            data: companies,
            errors: errors.length > 0 ? errors : undefined,
        };

    } catch (error: any) {
        return { success: false, errors: [{ row: 0, message: `Excel parse failed: ${error.message}` }] };
    }
}

export function downloadTemplate() {
    const headers = [
        'Company Name', 'Industry', 'Primary Phone', 'Primary Email', 'Status', 
        'City', 'Decision Maker', 'Google Rating', 'Review Count', 'Website Quality', 
        'Social Media Weak', 'Website URL', 'Lead Score', 'Next Follow Up Date', 'Last Contact Date', 'Notes', 
        'Website', 'SEO', 'Social Ads', 'Organic Social', 'Automations'
    ];
    const data = [
        ['Acme Corp', 'Tech', '555-0101', 'contact@acme.com', 'NEW', 'New York', 'John Doe', '4.5', '120', 'Good', 'No', 'https://acme.com', '80', '2026-06-10', '2026-06-01', 'Sample note', 'Yes', 'No', 'No', 'No', 'No'],
        ['Health Inc', 'Health', '555-0102', 'info@health.com', 'HOT_LEAD', 'Boston', 'Jane Smith', '4.8', '50', 'Excellent', 'Yes', 'https://healthinc.com', '95', '2026-06-12', '2026-06-05', 'Needs ads', 'Yes', 'Yes', 'No', 'Yes', 'No'],
    ];

    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");

    XLSX.writeFile(wb, "companies_import_template.xlsx");
}
