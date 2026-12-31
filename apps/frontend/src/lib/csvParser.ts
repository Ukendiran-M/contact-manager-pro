import * as XLSX from 'xlsx';
import { parseCompanyStatus, type ServiceStatus } from './companies';
import { toExternalUrl } from './utils';

export interface ParsedCompany {
    name: string;
    industry: string;
    primaryPhone: string;
    primaryEmail: string;
    status: string;
    notes: string;
    city: string | null;
    websiteUrl: string | null;
    googleRating: number | null;
    reviewCount: number | null;
    websiteQuality: string | null;
    socialMediaWeak: boolean | null;
    decisionMaker: string | null;
    nextFollowUpDate: string | null;
    lastContactDate: string | null;
    leadScore: number | null;
    serviceStatus: ServiceStatus;
}

export interface RowMessage {
    row: number;
    message: string;
}

export interface ParseResult {
    companies: ParsedCompany[];
    /** Rows that cannot be imported */
    errors: RowMessage[];
    /** Values that were left out of rows that can be imported */
    warnings: RowMessage[];
}

type Cell = string | number | boolean;

const TEMPLATE_HEADERS = [
    'Company Name', 'Industry', 'Primary Phone', 'Primary Email', 'Status',
    'City', 'Decision Maker', 'Google Rating', 'Review Count', 'Website Quality',
    'Social Media Weak', 'Website URL', 'Lead Score', 'Next Follow Up Date', 'Last Contact Date', 'Notes',
    'Website', 'SEO', 'Social Ads', 'Organic Social', 'Automations',
];

// Headers are compared without spaces, punctuation or capitals
const toKey = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADER_ALIASES: Record<string, string> = {
    company: 'companyname',
    name: 'companyname',
    niche: 'industry',
    phone: 'primaryphone',
    phonenumber: 'primaryphone',
    email: 'primaryemail',
    emailaddress: 'primaryemail',
    rating: 'googlerating',
    reviews: 'reviewcount',
    followupdate: 'nextfollowupdate',
};
const REQUIRED_HEADERS = ['Company Name', 'Industry', 'Primary Phone'];

const EMPTY_VALUES = ['', 'N/A', 'NA', '-', 'NONE', 'NULL', 'TBD', 'UNKNOWN', '?'];
const isEmpty = (value: string) => EMPTY_VALUES.includes(value.toUpperCase());

const parseBoolean = (value: string) => /^(yes|y|true|1)\b/i.test(value);

/** Reads the first number in a text: "4.5/5", "4,5", "1,234 reviews". */
const parseNumber = (value: string): number | null => {
    const match = value.match(/\d[\d.,]*/);
    if (!match) return null;
    const digits = match[0].replace(/[.,]+$/, '');
    const number = Number(/^\d{1,3}([.,]\d{3})+$/.test(digits) ? digits.replace(/[.,]/g, '') : digits.replace(',', '.'));
    return Number.isNaN(number) ? null : number;
};

/** Builds a date in the user's time zone. Returns null if it does not exist, such as 31 February. */
const localDate = (year: number, month: number, day: number, hour = 0, minute = 0): string | null => {
    const date = new Date(year < 100 ? 2000 + year : year, month - 1, day, hour, minute);
    const exists = date.getMonth() === month - 1 && date.getDate() === day;
    return exists && date.getFullYear() >= 1990 && date.getFullYear() <= 2100 ? date.toISOString() : null;
};

const parseDate = (value: Cell): string | null => {
    // Excel stores dates as a number of days
    if (typeof value === 'number') {
        const date = XLSX.SSF.parse_date_code(value);
        return date ? localDate(date.y, date.m, date.d, date.H, date.M) : null;
    }
    const text = String(value).trim();
    const time = '(?:[T ,]+(\\d{1,2}):(\\d{2})(?::\\d{2})?)?$';
    const yearFirst = text.match(new RegExp(`^(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})${time}`));
    if (yearFirst) {
        const [year, month, day, hour, minute] = yearFirst.slice(1).map((part) => Number(part ?? 0));
        return localDate(year, month, day, hour, minute);
    }
    const yearLast = text.match(new RegExp(`^(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4}|\\d{2})${time}`));
    if (yearLast) {
        const [first, second, year, hour, minute] = yearLast.slice(1).map((part) => Number(part ?? 0));
        // Day first, unless only month first is possible
        return second > 12
            ? localDate(year, first, second, hour, minute)
            : localDate(year, second, first, hour, minute);
    }
    const date = new Date(text);
    return Number.isNaN(date.getTime())
        ? null
        : localDate(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes());
};

const readRow = (cell: (header: string) => Cell, warn: (message: string) => void): ParsedCompany | string => {
    const text = (header: string) => String(cell(header)).trim();
    const optional = (header: string) => text(header) || null;

    const name = text('Company Name');
    const industry = text('Industry');
    if (!name) return 'Company Name is required';
    if (!industry) return 'Industry is required';

    /** Reads a cell, and reports a value that cannot be used instead of dropping it silently. */
    const read = <T>(header: string, parse: (value: Cell) => T | null, problem: string): T | null => {
        if (isEmpty(text(header))) return null;
        const value = parse(cell(header));
        if (value === null) warn(`${header} "${text(header).slice(0, 60)}" ${problem}`);
        return value;
    };

    // The first address is used when there are several, or extra text such as "john@abc.com (CEO)"
    const primaryEmail = read(
        'Primary Email',
        (value) => String(value).match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}/)?.[0] ?? null,
        'has no valid email address, so it is left blank'
    );
    const status = read('Status', (value) => parseCompanyStatus(String(value)), 'is not a known status, so it is set to New');
    const leadScore = read('Lead Score', (value) => {
        const score = parseNumber(String(value));
        return score !== null && score <= 100 && !/^\s*-/.test(String(value)) ? Math.round(score) : null;
    }, 'is not a score from 0 to 100, so it is left blank');
    const count = (value: Cell) => {
        const number = parseNumber(String(value));
        return number === null ? null : Math.round(number);
    };
    const number = (value: Cell) => parseNumber(String(value));

    // "Website" is a yes/no column, but some files put the address there
    const website = text('Website');
    const websiteLink = toExternalUrl(website);

    return {
        name,
        industry,
        primaryPhone: text('Primary Phone'),
        primaryEmail: primaryEmail ?? '',
        status: status ?? 'NEW',
        notes: text('Notes'),
        city: optional('City'),
        websiteUrl: optional('Website URL') ?? websiteLink,
        googleRating: read('Google Rating', number, 'is not a number, so it is left blank'),
        reviewCount: read('Review Count', count, 'is not a number, so it is left blank'),
        websiteQuality: optional('Website Quality'),
        socialMediaWeak: text('Social Media Weak') ? parseBoolean(text('Social Media Weak')) : null,
        decisionMaker: optional('Decision Maker'),
        nextFollowUpDate: read('Next Follow Up Date', parseDate, 'is not a valid date, so it is left blank'),
        lastContactDate: read('Last Contact Date', parseDate, 'is not a valid date, so it is left blank'),
        leadScore,
        serviceStatus: {
            hasWebsite: parseBoolean(website) || websiteLink !== null,
            hasSEO: parseBoolean(text('SEO')),
            hasSocialAds: parseBoolean(text('Social Ads')),
            hasOrganicSocial: parseBoolean(text('Organic Social')),
            hasAutomations: parseBoolean(text('Automations')),
        },
    };
};

const failure = (message: string): ParseResult => ({ companies: [], errors: [{ row: 1, message }], warnings: [] });

const parseWorkbook = (workbook: XLSX.WorkBook): ParseResult => {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet?.['!ref']) return failure('The file is empty');

    const range = XLSX.utils.decode_range(sheet['!ref']);
    const cellAt = (row: number, column: number): Cell => {
        const cell: XLSX.CellObject | undefined = sheet[XLSX.utils.encode_cell({ r: row, c: column })];
        if (!cell || cell.v === undefined || cell.t === 'e') return '';
        return cell.v instanceof Date ? cell.v.toISOString() : cell.v;
    };

    const columns = new Map<string, number>();
    for (let column = range.s.c; column <= range.e.c; column++) {
        const key = toKey(String(cellAt(range.s.r, column)));
        const name = HEADER_ALIASES[key] ?? key;
        if (name && !columns.has(name)) columns.set(name, column);
    }
    const missing = REQUIRED_HEADERS.filter((header) => !columns.has(toKey(header)));
    if (missing.length > 0) {
        return failure(`Missing columns: ${missing.join(', ')}. The first row must contain the column names.`);
    }

    const result: ParseResult = { companies: [], errors: [], warnings: [] };
    for (let row = range.s.r + 1; row <= range.e.r; row++) {
        const cell = (header: string): Cell => {
            const column = columns.get(toKey(header));
            if (column === undefined) return '';
            const value = cellAt(row, column);
            // A phone stored as a number can be formatted to show its leading zero or plus sign
            const shown: string = sheet[XLSX.utils.encode_cell({ r: row, c: column })]?.w ?? '';
            return typeof value === 'number' && header === 'Primary Phone' && /^[0+]/.test(shown) ? shown : value;
        };
        if (![...columns.values()].some((column) => String(cellAt(row, column)).trim())) continue;

        const company = readRow(cell, (message) => result.warnings.push({ row: row + 1, message }));
        if (typeof company === 'string') {
            result.errors.push({ row: row + 1, message: company });
        } else {
            result.companies.push(company);
        }
    }
    return result.companies.length + result.errors.length > 0 ? result : failure('The file has no companies');
};

/** Excel separates columns with semicolons in countries that use a decimal comma. */
const detectSeparator = (csv: string): string => {
    const header = csv.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
    const count = (separator: string) => header.split(separator).length;
    return [',', ';', '\t'].reduce((best, separator) => (count(separator) > count(best) ? separator : best));
};

export function parseCSV(csvText: string): ParseResult {
    try {
        const csv = csvText.replace(/^\uFEFF/, '');
        // raw keeps values as written, so phone numbers keep their leading zero
        return parseWorkbook(XLSX.read(csv, { type: 'string', raw: true, FS: detectSeparator(csv) }));
    } catch (error) {
        return failure(`The CSV file could not be read: ${(error as Error).message}`);
    }
}

export function parseExcel(buffer: ArrayBuffer): ParseResult {
    try {
        return parseWorkbook(XLSX.read(buffer, { type: 'array' }));
    } catch (error) {
        return failure(`The Excel file could not be read: ${(error as Error).message}`);
    }
}

export function downloadTemplate() {
    const data = [
        ['Acme Corp', 'Tech', '555-0101', 'contact@acme.com', 'New', 'New York', 'John Doe', '4.5', '120', 'Good', 'No', 'https://acme.com', '80', '2027-06-10', '2027-06-01', 'Sample note', 'Yes', 'No', 'No', 'No', 'No'],
        ['Health Inc', 'Health', '555-0102', 'info@health.com', 'Hot Lead', 'Boston', 'Jane Smith', '4.8', '50', 'Excellent', 'Yes', 'https://healthinc.com', '95', '2027-06-12', '2027-06-05', 'Needs ads', 'Yes', 'Yes', 'No', 'Yes', 'No'],
    ];

    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");

    XLSX.writeFile(wb, "companies_import_template.xlsx");
}
