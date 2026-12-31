import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { parseCSV, parseExcel, downloadTemplate, type ParsedCompany, type RowMessage } from '../lib/csvParser';
import { companyStatus } from '../lib/companies';
import { useToastStore } from '../stores/toastStore';
import api, { errorMessage } from '../lib/api';

// The API runs on the Cloudflare Workers free plan, which limits CPU time per
// request, so large files are sent in several smaller requests.
const IMPORT_BATCH_SIZE = 100;

interface BulkImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    portfolioId: string;
    onSuccess: () => void;
}

export function BulkImportModal({ isOpen, onClose, portfolioId, onSuccess }: BulkImportModalProps) {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<ParsedCompany[]>([]);
    const [errors, setErrors] = useState<RowMessage[]>([]);
    const [warnings, setWarnings] = useState<RowMessage[]>([]);
    const [rejected, setRejected] = useState<string[]>([]);
    const [importing, setImporting] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const addToast = useToastStore((state) => state.addToast);

    if (!isOpen) return null;

    const reset = () => {
        setFile(null);
        setPreview([]);
        setErrors([]);
        setWarnings([]);
        setRejected([]);
        // Otherwise choosing the same file again does nothing
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // A file that was already imported must not still be there when the window opens again
    const close = () => {
        if (importing) return;
        reset();
        onClose();
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFile(e.dataTransfer.files[0]);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
        }
    };

    const handleFile = (selectedFile: File) => {
        // Validate Extension
        const isCSV = selectedFile.name.toLowerCase().endsWith('.csv');
        const isExcel = selectedFile.name.toLowerCase().match(/\.(xlsx|xls)$/);

        if (!isCSV && !isExcel) {
            addToast('Please upload a valid .csv, .xlsx, or .xls file', 'error');
            return;
        }

        reset();
        setFile(selectedFile);

        const reader = new FileReader();

        reader.onload = (event) => {
            const result = event.target?.result;

            let parsed;

            if (isCSV && typeof result === 'string') {
                parsed = parseCSV(result);
            } else if (isExcel && result instanceof ArrayBuffer) {
                parsed = parseExcel(result);
            } else {
                addToast('Failed to read file format', 'error');
                return;
            }

            setPreview(parsed.companies);
            setErrors(parsed.errors);
            setWarnings(parsed.warnings);
            if (parsed.companies.length === 0) {
                addToast('No companies could be read from this file', 'error');
            } else if (parsed.errors.length > 0) {
                addToast(`${parsed.errors.length} rows have errors`, 'error');
            } else {
                addToast(`Loaded ${parsed.companies.length} companies`, 'success');
            }
        };

        if (isCSV) {
            reader.readAsText(selectedFile);
        } else {
            reader.readAsArrayBuffer(selectedFile);
        }
    };

    const handleImport = async () => {
        if (!file) return;

        setImporting(true);
        let imported = 0;
        const failures: string[] = [];

        try {
            for (let i = 0; i < preview.length; i += IMPORT_BATCH_SIZE) {
                const response = await api.post('/api/import/bulk-import', {
                    companies: preview.slice(i, i + IMPORT_BATCH_SIZE), // Use parsed data
                    portfolioId,
                });
                imported += response.data.data.imported;
                for (const { error, data } of response.data.data.results.errors) {
                    failures.push(`${data?.name ?? 'Unnamed company'}: ${error}`);
                }
            }

            if (imported > 0) {
                addToast(`Successfully imported ${imported} companies!`, 'success');
                onSuccess();
            }
            if (failures.length === 0) {
                close();
            } else {
                // Everything else is saved: show what is left, with nothing to import twice
                reset();
                setRejected(failures);
            }
        } catch (error) {
            const message = errorMessage(error, 'Import failed');
            if (imported > 0) {
                // Earlier batches are already saved: drop them so a retry does not duplicate them
                setPreview(preview.slice(imported + failures.length));
                addToast(`${message}. The first ${imported} companies were imported; retry to import the rest.`, 'error');
                onSuccess();
            } else {
                addToast(message, 'error');
            }
        } finally {
            setImporting(false);
        }
    };

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
            <div className="w-full max-w-4xl bg-card border border-border rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-hidden">

                {/* Header */}
                <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-card">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Import Companies</h2>
                        <p className="text-muted-foreground mt-1">Bulk upload using CSV or Excel format</p>
                    </div>
                    <button
                        onClick={close}
                        className="h-9 w-9 rounded-full bg-muted/50 hover:bg-muted flex items-center justify-center transition-colors"
                    >
                        ✕
                    </button>
                </div>

                {/* Scrollable Content */}
                <div className="p-8 overflow-y-auto custom-scrollbar">

                    {/* Template Download Card */}
                    <div className="mb-8 p-6 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-100 dark:border-blue-900 flex items-start sm:items-center gap-5 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl group-hover:bg-blue-500/10 transition-colors" />

                        <div className="h-12 w-12 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center text-2xl flex-shrink-0">
                            📊
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-foreground">Need the correct format?</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                                Download our template to prevent formatting errors. Write dates as 2027-06-10 or day/month/year.
                            </p>
                        </div>
                        <button
                            onClick={downloadTemplate}
                            className="px-5 py-2.5 bg-background border border-border hover:bg-secondary/80 hover:border-blue-200 dark:hover:border-blue-800 transition-all rounded-xl text-sm font-semibold shadow-sm flex items-center gap-2 whitespace-nowrap z-10"
                        >
                            <span>📥</span> Download Template
                        </button>
                    </div>

                    <div className="grid lg:grid-cols-12 gap-8">
                        {/* Upload Zone */}
                        <div className="lg:col-span-12">
                            <label
                                className={`group relative flex flex-col items-center justify-center w-full h-64 rounded-3xl border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden ${dragActive
                                    ? 'border-primary bg-primary/5 scale-[1.02]'
                                    : file
                                        ? 'border-green-500/50 bg-green-50/50 dark:bg-green-950/10'
                                        : 'border-border hover:border-primary/50 hover:bg-muted/30'
                                    }`}
                                onDragEnter={handleDrag}
                                onDragLeave={handleDrag}
                                onDragOver={handleDrag}
                                onDrop={handleDrop}
                            >
                                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none" />

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv, .xlsx, .xls"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                />

                                <div className="text-center relative z-10 p-6">
                                    {file ? (
                                        <div className="animate-in zoom-in duration-300">
                                            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-green-400 to-emerald-600 rounded-2xl flex items-center justify-center text-4xl shadow-lg shadow-green-200 dark:shadow-none mb-4">
                                                📄
                                            </div>
                                            <p className="text-lg font-bold text-foreground">
                                                {file.name}
                                            </p>
                                            <p className="text-sm text-muted-foreground mt-1">
                                                {(file.size / 1024).toFixed(1)} KB{preview.length > 0 && ' • Ready to import'}
                                            </p>
                                            <button
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    reset();
                                                }}
                                                className="mt-4 text-sm text-red-500 hover:text-red-600 font-medium hover:underline"
                                            >
                                                Remove file
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className={`w-20 h-20 mx-auto rounded-2xl flex items-center justify-center text-4xl transition-transform duration-300 group-hover:scale-110 ${dragActive ? 'bg-primary/20' : 'bg-muted'}`}>
                                                ☁️
                                            </div>
                                            <div>
                                                <p className="text-xl font-bold text-foreground">
                                                    {dragActive ? 'Drop file here' : 'Click to upload CSV or Excel'}
                                                </p>
                                                <p className="text-sm text-muted-foreground mt-1">
                                                    Drag and drop .csv, .xlsx, or .xls files
                                                </p>
                                            </div>
                                            <div className="flex gap-2 justify-center mt-2">
                                                <span className="px-2 py-1 rounded-md bg-muted text-xs font-medium text-muted-foreground">.CSV</span>
                                                <span className="px-2 py-1 rounded-md bg-muted text-xs font-medium text-muted-foreground">.XLSX</span>
                                                <span className="px-2 py-1 rounded-md bg-muted text-xs font-medium text-muted-foreground">.XLS</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </label>
                        </div>
                    </div>

                    {/* Validation Errors */}
                    {errors.length > 0 && (
                        <div className="mt-8 animate-in slide-in-from-bottom-2 fade-in duration-300">
                            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg text-red-600">
                                        ⚠️
                                    </div>
                                    <h3 className="font-bold text-red-900 dark:text-red-100">
                                        {errors.length} row{errors.length > 1 ? 's' : ''} cannot be imported
                                    </h3>
                                </div>
                                <div className="max-h-40 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
                                    {errors.map((error, idx) => (
                                        <div key={idx} className="flex gap-2 text-sm text-red-700 dark:text-red-300 bg-white/50 dark:bg-black/20 p-2 rounded-lg">
                                            <span className="font-mono font-bold">Row {error.row}:</span>
                                            <span>{error.message}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Rows the server refused */}
                    {rejected.length > 0 && (
                        <div className="mt-8 p-4 rounded-2xl bg-red-50 border border-red-200">
                            <h3 className="font-bold text-red-900 mb-3">
                                {rejected.length} compan{rejected.length > 1 ? 'ies were' : 'y was'} not imported
                            </h3>
                            <ul className="max-h-40 overflow-y-auto space-y-1 text-sm text-red-700">
                                {rejected.map((message, idx) => <li key={idx}>{message}</li>)}
                            </ul>
                        </div>
                    )}

                    {/* Values that were left out */}
                    {warnings.length > 0 && (
                        <div className="mt-8 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                            <h3 className="font-bold text-amber-900 mb-3">
                                Check {warnings.length} value{warnings.length > 1 ? 's' : ''} before importing
                            </h3>
                            <ul className="max-h-40 overflow-y-auto space-y-1 text-sm text-amber-800">
                                {warnings.map((warning, idx) => (
                                    <li key={idx}><span className="font-semibold">Row {warning.row}:</span> {warning.message}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Data Preview Table */}
                    {preview.length > 0 && (
                        <div className="mt-8 animate-in slide-in-from-bottom-4 fade-in duration-500">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-lg">Preview Data</h3>
                                <span className="text-sm text-muted-foreground">
                                    Showing first {Math.min(preview.length, 5)} of {preview.length} rows
                                </span>
                            </div>

                            <div className="border border-border rounded-2xl overflow-hidden shadow-sm">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="bg-muted/50 border-b border-border">
                                                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Company Name</th>
                                                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Industry</th>
                                                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Email</th>
                                                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {preview.slice(0, 5).map((row, i) => (
                                                <tr key={i} className="hover:bg-muted/20 transition-colors">
                                                    <td className="px-4 py-3 font-medium">{row.name}</td>
                                                    <td className="px-4 py-3 text-muted-foreground">{row.industry}</td>
                                                    <td className="px-4 py-3 text-muted-foreground">{row.primaryEmail}</td>
                                                    <td className="px-4 py-3">
                                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                            {companyStatus(row.status).label}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {preview.length > 5 && (
                                    <div className="bg-muted/20 px-4 py-2 text-center text-xs text-muted-foreground border-t border-border">
                                        + {preview.length - 5} more companies
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="px-8 py-5 border-t border-border bg-muted/20 flex items-center justify-end gap-3 shrink-0">
                    <button
                        onClick={close}
                        className="px-6 py-2.5 rounded-xl border border-border font-medium hover:bg-muted transition-colors"
                    >
                        Cancel
                    </button>

                    <button
                        onClick={handleImport}
                        disabled={!file || importing || preview.length === 0}
                        className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/25 hover:bg-primary/90 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none flex items-center gap-2"
                    >
                        {importing ? (
                            <>
                                <div className="animate-spin h-4 w-4 border-2 border-white/30 border-t-white rounded-full" />
                                Processing...
                            </>
                        ) : (
                            <>🚀 Import {preview.length} {errors.length > 0 ? 'Valid ' : ''}Companies</>
                        )}
                    </button>
                </div>

            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
