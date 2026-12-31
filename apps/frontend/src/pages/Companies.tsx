import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { BulkImportModal } from '../components/BulkImportModal';
import { AddCompanyModal } from '../components/AddCompanyModal';

interface Company {
    id: string;
    name: string;
    industry: string;
    primaryPhone: string;
    primaryEmail: string;
    notes?: string;
    status: string;
    serviceStatus: {
        hasWebsite: boolean;
        hasSEO: boolean;
        hasSocialAds: boolean;
        hasOrganicSocial: boolean;
        hasAutomations: boolean;
    };
}

export function Companies() {
    const { portfolioId } = useParams();
    const navigate = useNavigate();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [loading, setLoading] = useState(true);
    const [showImportModal, setShowImportModal] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);

    useEffect(() => {
        fetchCompanies();
    }, [portfolioId]);

    const fetchCompanies = async () => {
        try {
            const response = await api.get(`/api/companies?portfolioId=${portfolioId}`);
            setCompanies(response.data.data.companies);
        } catch (error) {
            console.error('Failed to fetch companies:', error);
        } finally {
            setLoading(false);
        }
    };

    const getServiceGaps = (serviceStatus: Company['serviceStatus']) => {
        const gaps = [];
        if (!serviceStatus.hasWebsite) gaps.push({ label: 'Website', color: 'bg-rose-100 text-rose-700 border-rose-200' });
        if (!serviceStatus.hasSEO) gaps.push({ label: 'SEO', color: 'bg-amber-100 text-amber-700 border-amber-200' });
        if (!serviceStatus.hasSocialAds) gaps.push({ label: 'Ads', color: 'bg-blue-100 text-blue-700 border-blue-200' });
        if (!serviceStatus.hasOrganicSocial) gaps.push({ label: 'Social', color: 'bg-purple-100 text-purple-700 border-purple-200' });
        if (!serviceStatus.hasAutomations) gaps.push({ label: 'Auto', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' });
        return gaps;
    };

    if (loading) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Companies</h1>
                    <p className="text-muted-foreground mt-1">Manage your company contacts and service gaps</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setShowImportModal(true)}
                        className="rounded-xl bg-secondary px-5 py-2.5 text-sm font-medium text-secondary-foreground border border-border hover:bg-secondary/80 hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-2"
                    >
                        <span>📥</span> Import Companies
                    </button>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 hover:-translate-y-0.5 transition-all duration-200"
                    >
                        Add Company
                    </button>
                </div>
            </div>

            {/* Bulk Import Modal */}
            <BulkImportModal
                isOpen={showImportModal}
                onClose={() => setShowImportModal(false)}
                portfolioId={portfolioId || '1'}
                onSuccess={fetchCompanies}
            />

            <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted/40">
                                <th className="px-6 py-4 text-left font-semibold text-muted-foreground">Company</th>
                                <th className="px-6 py-4 text-left font-semibold text-muted-foreground">Contact Info</th>
                                <th className="px-6 py-4 text-left font-semibold text-muted-foreground">Service Gaps</th>
                                <th className="px-6 py-4 text-left font-semibold text-muted-foreground">Status</th>
                                <th className="px-6 py-4 text-right font-semibold text-muted-foreground">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {companies.map((company) => {
                                const gaps = getServiceGaps(company.serviceStatus);
                                return (
                                    <tr
                                        key={company.id}
                                        onClick={() => navigate(`/companies/${company.id}`)}
                                        className="group cursor-pointer border-b border-border/50 hover:bg-muted/30 transition-colors"
                                    >
                                        <td className="px-6 py-4">
                                            <div>
                                                <div className="font-semibold text-foreground text-base group-hover:text-primary transition-colors">{company.name}</div>
                                                <div className="text-xs text-muted-foreground mt-0.5">{company.industry}</div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2 text-muted-foreground">
                                                    <span className="text-xs">📞</span>
                                                    <span className="font-medium text-foreground">{company.primaryPhone}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-muted-foreground">
                                                    <span className="text-xs">✉️</span>
                                                    <span className="truncate max-w-[150px]">{company.primaryEmail}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                {gaps.length > 0 ? gaps.map((gap) => (
                                                    <span
                                                        key={gap.label}
                                                        className={`px-2 py-0.5 text-xs font-medium rounded-md border ${gap.color}`}
                                                    >
                                                        {gap.label}
                                                    </span>
                                                )) : (
                                                    <span className="text-muted-foreground text-xs italic">No gaps</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${company.status === 'HOT_LEAD' ? 'bg-red-50 text-red-700 border-red-200' :
                                                company.status === 'FOLLOW_UP' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                                    company.status === 'NEW' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                        company.status === 'CLOSED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                        'bg-gray-50 text-gray-600 border-gray-200'
                                                }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${company.status === 'HOT_LEAD' ? 'bg-red-500' :
                                                    company.status === 'FOLLOW_UP' ? 'bg-yellow-500' :
                                                        company.status === 'NEW' ? 'bg-blue-500' :
                                                            company.status === 'CLOSED' ? 'bg-emerald-500' :
                                                            'bg-gray-400'
                                                    }`}></span>
                                                {company.status === 'CLOSED' ? 'CLIENT' : company.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <span className="text-muted-foreground group-hover:text-primary transition-colors text-lg">→</span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {companies.length === 0 && (
                        <div className="text-center py-20 bg-muted/10">
                            <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">🏢</div>
                            <h3 className="text-lg font-medium text-foreground">No companies found</h3>
                            <p className="text-muted-foreground mt-1 mb-6">Get started by importing companies or adding them manually.</p>
                            <div className="flex gap-3 justify-center">
                                <button
                                    onClick={() => setShowImportModal(true)}
                                    className="rounded-lg bg-secondary border border-border px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/80"
                                >
                                    📥 Import Companies
                                </button>
                                <button
                                    onClick={() => setShowAddModal(true)}
                                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                                >
                                    Add Company
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Add Company Modal */}
            <AddCompanyModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                portfolioId={portfolioId || '1'}
                onSuccess={fetchCompanies}
            />
        </div>
    );
}
