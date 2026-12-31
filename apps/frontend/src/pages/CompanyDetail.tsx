import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ActivityCard, type Activity } from '../components/ActivityCard';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import api, { errorMessage } from '../lib/api';
import type { ServiceStatus } from '../lib/companies';
import { useToastStore } from '../stores/toastStore';
import { fromDateTimeLocal, toDateTimeLocal, toExternalUrl, toNumber } from '../lib/utils';

interface Company {
    id: string;
    name: string;
    industry: string;
    portfolioId: string;
    primaryPhone: string;
    primaryEmail: string | null;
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
    notes: string | null;
    status: string;
    serviceStatus: ServiceStatus | null;
}

interface CampaignLink {
    id: string;
    serviceType: string;
}

interface TeamMember {
    id: string;
    companyId: string;
    name: string;
    role: string;
    email: string | null;
    phone: string | null;
}

const serviceConfig: { key: keyof ServiceStatus; campaign: string; label: string; icon: string; description: string }[] = [
    { key: 'hasWebsite', campaign: 'WEBSITE', label: 'Website', icon: '🌐', description: 'Core digital presence' },
    { key: 'hasSEO', campaign: 'SEO', label: 'SEO', icon: '🔍', description: 'Search engine visibility' },
    { key: 'hasSocialAds', campaign: 'SOCIAL_ADS', label: 'Social Ads', icon: '📢', description: 'Paid social campaigns' },
    { key: 'hasOrganicSocial', campaign: 'ORGANIC_SOCIAL', label: 'Organic Social', icon: '💬', description: 'Community engagement' },
    { key: 'hasAutomations', campaign: 'AUTOMATIONS', label: 'Automations', icon: '⚡', description: 'Efficiency workflows' },
];

const NO_SERVICES: ServiceStatus = {
    hasWebsite: false,
    hasSEO: false,
    hasSocialAds: false,
    hasOrganicSocial: false,
    hasAutomations: false,
};

// COLD is not a step on the way to becoming a client, so it is shown separately
const statusSteps = [
    { id: 'NEW', label: 'New Lead' },
    { id: 'FOLLOW_UP', label: 'Follow Up' },
    { id: 'HOT_LEAD', label: 'Hot Lead' },
    { id: 'CLOSED', label: 'Client' },
];

export function CompanyDetail() {
    const { companyId } = useParams();
    const navigate = useNavigate();
    const addToast = useToastStore((state) => state.addToast);
    const [company, setCompany] = useState<Company | null>(null);
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
    const [activities, setActivities] = useState<Activity[]>([]);
    const [campaigns, setCampaigns] = useState<CampaignLink[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [startingCampaign, setStartingCampaign] = useState(false);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState<Partial<Company>>({});

    // Team Member State
    const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
    const [isAddingMember, setIsAddingMember] = useState(false);
    const [memberFormData, setMemberFormData] = useState<Partial<TeamMember>>({});
    const [savingMember, setSavingMember] = useState(false);
    const [deletingMember, setDeletingMember] = useState<TeamMember | null>(null);

    useEffect(() => {
        fetchCompany();
        fetchTeamMembers();
        fetchActivities();
        fetchCampaigns();
    }, [companyId]);

    const fetchCompany = async () => {
        try {
            const response = await api.get(`/api/companies/${companyId}`);
            const data = response.data.data.company;
            setCompany(data);
            setFormData(data);
            setLoadError('');
        } catch (error) {
            setLoadError(errorMessage(error, 'Failed to load company details'));
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            // Flatten serviceStatus fields for API
            const { serviceStatus, ...companyData } = formData;
            const updateData = {
                ...companyData,
                ...(serviceStatus && {
                    hasWebsite: serviceStatus.hasWebsite,
                    hasSEO: serviceStatus.hasSEO,
                    hasSocialAds: serviceStatus.hasSocialAds,
                    hasOrganicSocial: serviceStatus.hasOrganicSocial,
                    hasAutomations: serviceStatus.hasAutomations,
                }),
            };

            await api.put(`/api/companies/${companyId}`, updateData);
            await fetchCompany();
            setEditing(false);
            addToast('Company updated successfully!', 'success');
        } catch (error) {
            addToast(errorMessage(error, 'Failed to update company'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const toggleService = (service: keyof ServiceStatus) => {
        const services = formData.serviceStatus ?? NO_SERVICES;
        setFormData({ ...formData, serviceStatus: { ...services, [service]: !services[service] } });
    };

    const fetchActivities = async () => {
        try {
            const response = await api.get(`/api/companies/${companyId}/activities`);
            setActivities(response.data.data.activities);
        } catch (error) {
            console.error('Failed to fetch calls and appointments:', error);
        }
    };

    const fetchCampaigns = async () => {
        try {
            const response = await api.get('/api/campaigns', { params: { companyId } });
            setCampaigns(response.data.data.campaigns);
        } catch (error) {
            console.error('Failed to fetch campaigns:', error);
        }
    };

    const startCampaign = async (serviceType: string) => {
        if (startingCampaign) return;
        setStartingCampaign(true);
        try {
            const response = await api.post('/api/campaigns', { companyId, serviceType });
            navigate(`/campaigns/${companyId}`, { state: { campaignId: response.data.data.campaign.id } });
        } catch (error) {
            addToast(errorMessage(error, 'Failed to start the campaign'), 'error');
            fetchCampaigns();
        } finally {
            setStartingCampaign(false);
        }
    };

    const fetchTeamMembers = async () => {
        try {
            const response = await api.get(`/api/companies/${companyId}/team-members`);
            setTeamMembers(response.data.data.members);
        } catch (error) {
            console.error('Failed to fetch team members:', error);
        }
    };

    const handleSaveMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (savingMember) return;
        setSavingMember(true);
        try {
            if (selectedMember) {
                await api.put(`/api/companies/${companyId}/team-members/${selectedMember.id}`, memberFormData);
                addToast('Contact updated', 'success');
            } else {
                await api.post(`/api/companies/${companyId}/team-members`, memberFormData);
                addToast('Contact added', 'success');
            }
            fetchTeamMembers();
            setIsAddingMember(false);
            setSelectedMember(null);
            setMemberFormData({});
        } catch (error) {
            addToast(errorMessage(error, 'Failed to save contact'), 'error');
        } finally {
            setSavingMember(false);
        }
    };

    const handleDeleteMember = async (memberId: string) => {
        try {
            await api.delete(`/api/companies/${companyId}/team-members/${memberId}`);
            addToast('Contact removed', 'success');
            if (selectedMember?.id === memberId) {
                setSelectedMember(null);
            }
            fetchTeamMembers();
        } catch (error) {
            addToast(errorMessage(error, 'Failed to remove contact'), 'error');
        }
    };

    if (loadError && !company) {
        return (
            <div role="alert" className="text-center py-20">
                <p className="text-muted-foreground mb-4">{loadError}</p>
                <Link to="/portfolios" className="text-primary font-medium hover:underline">Back to portfolios</Link>
            </div>
        );
    }

    if (loading || !company) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    // Calculate Service Score
    const activeServicesCount = serviceConfig.filter(
        s => formData.serviceStatus?.[s.key]
    ).length;
    const serviceScore = Math.round((activeServicesCount / serviceConfig.length) * 100);

    const currentStatus = editing ? formData.status : company.status;
    const currentStep = statusSteps.findIndex(s => s.id === currentStatus);
    const isCold = currentStatus === 'COLD';

    const websiteLink = toExternalUrl(company.websiteUrl);
    const lastContact = [company.lastContactDate, activities[0]?.createdAt]
        .filter((date): date is string => Boolean(date))
        .sort()
        .at(-1);

    return (
        <div className="max-w-7xl mx-auto space-y-8 animate-fade-in pb-20">
            {/* Top Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                    onClick={() => navigate(`/portfolios/${company.portfolioId}/companies`)}
                    className="group flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                    <div className="h-8 w-8 rounded-full bg-background border border-border flex items-center justify-center group-hover:border-primary/50 transition-colors">
                        ←
                    </div>
                    Back to Companies
                </button>

                <div className="flex gap-3">
                    {editing && (
                        <button
                            onClick={() => {
                                setEditing(false);
                                setFormData(company);
                            }}
                            className="px-6 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        onClick={() => (editing ? handleSave() : setEditing(true))}
                        disabled={saving}
                        className="group px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium shadow-lg shadow-primary/25 hover:bg-primary/90 hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-2"
                    >
                        {saving ? (
                            <>
                                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Saving...
                            </>
                        ) : editing ? (
                            <>💾 Save Changes</>
                        ) : (
                            <>✏️ Edit Company</>
                        )}
                    </button>
                </div>
            </div>

            {/* Hero Section */}
            <div className="grid lg:grid-cols-3 gap-8">
                {/* Main Info Card */}
                <div className="lg:col-span-2 rounded-3xl border border-border/60 bg-gradient-to-br from-card to-secondary/10 p-8 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-5">
                        <span className="text-9xl">🏢</span>
                    </div>

                    <div className="relative z-10">
                        <div className="flex flex-wrap items-center gap-2 mb-6">
                            {!editing && (
                                <div className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider">
                                    {company.industry}
                                </div>
                            )}
                            {isCold && !editing && (
                                <div className="inline-flex items-center px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold uppercase tracking-wider">
                                    ❄️ Cold
                                </div>
                            )}
                        </div>
                        {editing ? (
                            <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label htmlFor="company-name" className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Company Name</label>
                                    <input id="company-name" type="text" value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                </div>
                                <div>
                                    <label htmlFor="company-niche" className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Niche</label>
                                    <input id="company-niche" type="text" value={formData.industry || ''} onChange={(e) => setFormData({ ...formData, industry: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                </div>
                            </div>
                        ) : (
                            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground mb-4 break-words">{company.name}</h1>
                        )}

                        {/* Funnel Stepper */}
                        <div className="mt-12">
                            <div className="flex items-center justify-between relative">
                                {/* Progress Line */}
                                <div className="absolute top-1/2 left-0 w-full h-1 bg-secondary -z-0 rounded-full" />
                                <div
                                    className="absolute top-1/2 left-0 h-1 bg-primary -z-0 rounded-full transition-all duration-500"
                                    style={{
                                        width: `${(Math.max(currentStep, 0) / (statusSteps.length - 1)) * 100}%`
                                    }}
                                />

                                {statusSteps.map((step, idx) => {
                                    const isActive = idx <= currentStep;
                                    const isCurrent = idx === currentStep;

                                    return (
                                        <button
                                            key={step.id}
                                            disabled={!editing}
                                            onClick={() => setFormData({ ...formData, status: step.id })}
                                            className={`relative z-10 flex flex-col items-center gap-3 group ${!editing && 'cursor-default'}`}
                                        >
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center border-4 transition-all duration-300 ${isActive
                                                ? 'bg-primary border-primary text-primary-foreground shadow-lg shadow-primary/20 scale-110'
                                                : 'bg-card border-border text-muted-foreground'
                                                } ${editing && 'group-hover:scale-125 cursor-pointer'}`}>
                                                {isActive ? '✓' : idx + 1}
                                            </div>
                                            <span className={`text-xs font-bold uppercase tracking-wider transition-colors duration-300 ${isCurrent ? 'text-primary' : 'text-muted-foreground'
                                                }`}>
                                                {step.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            {editing && (
                                <button
                                    onClick={() => setFormData({ ...formData, status: isCold ? 'NEW' : 'COLD' })}
                                    aria-pressed={isCold}
                                    className={`mt-6 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${isCold
                                        ? 'bg-sky-100 text-sky-800 border-sky-300'
                                        : 'bg-background text-muted-foreground border-border hover:text-foreground'
                                        }`}
                                >
                                    {isCold ? '❄️ Cold (pick a stage above to change)' : '❄️ Mark as cold'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Service Score Card */}
                <div className="rounded-3xl border border-border/60 bg-card p-8 shadow-sm flex flex-col items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
                    <div className="relative z-10 text-center">
                        <div className="w-40 h-40 rounded-full border-8 border-secondary flex items-center justify-center mb-6 relative">
                            <svg className="absolute inset-0 w-full h-full -rotate-90 text-primary transition-all duration-1000" viewBox="0 0 100 100">
                                <circle
                                    className="text-primary transition-all duration-1000 ease-out"
                                    strokeWidth="8"
                                    strokeDasharray={251.2}
                                    strokeDashoffset={251.2 - (251.2 * serviceScore) / 100}
                                    strokeLinecap="round"
                                    stroke="currentColor"
                                    fill="transparent"
                                    r="40"
                                    cx="50"
                                    cy="50"
                                />
                            </svg>
                            <div className="text-center">
                                <span className="text-4xl font-bold block">{serviceScore}%</span>
                                <span className="text-xs text-muted-foreground uppercase font-semibold">Coverage</span>
                            </div>
                        </div>
                        <h3 className="text-lg font-bold">Service Health</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                            {5 - activeServicesCount} opportunities identified
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
                {/* Left Column - Contact Details & Metrics */}
                <div className="lg:col-span-1 space-y-8">
                    <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
                        <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-900/30">👤</span>
                            Profile
                        </h3>

                        <div className="space-y-4">
                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Phone</label>
                                {editing ? (
                                    <input type="tel" value={formData.primaryPhone || ''} onChange={(e) => setFormData({ ...formData, primaryPhone: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                ) : (
                                    <div className="font-medium">{company.primaryPhone || '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Email</label>
                                {editing ? (
                                    <input type="email" value={formData.primaryEmail || ''} onChange={(e) => setFormData({ ...formData, primaryEmail: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                ) : (
                                    <div className="font-medium truncate">{company.primaryEmail || '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">City</label>
                                {editing ? (
                                    <input type="text" value={formData.city || ''} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                ) : (
                                    <div className="font-medium">{company.city || '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Website</label>
                                {editing ? (
                                    <input type="text" inputMode="url" value={formData.websiteUrl || ''} onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                ) : (
                                    <div className="font-medium truncate">{websiteLink ? <a href={websiteLink} target="_blank" rel="noreferrer" className="text-primary hover:underline">{company.websiteUrl}</a> : company.websiteUrl || '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Decision Maker</label>
                                {editing ? (
                                    <>
                                        <input type="text" list="decision-makers" value={formData.decisionMaker || ''} onChange={(e) => setFormData({ ...formData, decisionMaker: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                        <datalist id="decision-makers">
                                            <option value="Owner" />
                                            <option value="Manager" />
                                            <option value="Unknown" />
                                        </datalist>
                                    </>
                                ) : (
                                    <div className="font-medium">{company.decisionMaker || '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Next Follow-up</label>
                                {editing ? (
                                    <input type="datetime-local" value={toDateTimeLocal(formData.nextFollowUpDate)} onChange={(e) => setFormData({ ...formData, nextFollowUpDate: fromDateTimeLocal(e.target.value) })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                ) : (
                                    <div className="font-medium">{company.nextFollowUpDate ? new Date(company.nextFollowUpDate).toLocaleString() : '-'}</div>
                                )}
                            </div>

                            <div className="group">
                                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Last Contact</span>
                                <div className="font-medium">{lastContact ? new Date(lastContact).toLocaleString() : '-'}</div>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
                        <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/30">📊</span>
                            Metrics
                        </h3>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="group">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Google Rating</label>
                                    {editing ? (
                                        <input type="number" step="0.1" min="0" max="5" value={formData.googleRating ?? ''} onChange={(e) => setFormData({ ...formData, googleRating: toNumber(e.target.value) })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                    ) : (
                                        <div className="font-medium">{company.googleRating ?? '-'} / 5</div>
                                    )}
                                </div>
                                <div className="group">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Reviews</label>
                                    {editing ? (
                                        <input type="number" min="0" value={formData.reviewCount ?? ''} onChange={(e) => setFormData({ ...formData, reviewCount: toNumber(e.target.value) })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                    ) : (
                                        <div className="font-medium">{company.reviewCount ?? '-'}</div>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="group">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Lead Score</label>
                                    {editing ? (
                                        <input type="number" min="0" max="100" value={formData.leadScore ?? ''} onChange={(e) => setFormData({ ...formData, leadScore: toNumber(e.target.value) })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                    ) : (
                                        <div className="font-medium">{company.leadScore ?? '-'} / 100</div>
                                    )}
                                </div>
                                <div className="group">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Social Weak?</label>
                                    {editing ? (
                                        <select value={formData.socialMediaWeak !== undefined && formData.socialMediaWeak !== null ? formData.socialMediaWeak.toString() : ''} onChange={(e) => setFormData({ ...formData, socialMediaWeak: e.target.value === '' ? null : e.target.value === 'true' })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium">
                                            <option value="">Select...</option>
                                            <option value="true">Yes</option>
                                            <option value="false">No</option>
                                        </select>
                                    ) : (
                                        <div className="font-medium">{company.socialMediaWeak === true ? 'Yes' : company.socialMediaWeak === false ? 'No' : '-'}</div>
                                    )}
                                </div>
                            </div>

                            <div className="group">
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Website Quality</label>
                                {editing ? (
                                    <>
                                        <input type="text" list="website-qualities" value={formData.websiteQuality || ''} onChange={(e) => setFormData({ ...formData, websiteQuality: e.target.value })} className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-4 py-2 transition-all outline-none font-medium" />
                                        <datalist id="website-qualities">
                                            <option value="Poor" />
                                            <option value="Average" />
                                            <option value="Good" />
                                        </datalist>
                                    </>
                                ) : (
                                    <div className="font-medium break-words">{company.websiteQuality || '-'}</div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Service Matrix & Notes */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="rounded-3xl border border-border/60 bg-card p-8 shadow-sm">
                        <h3 className="text-lg font-bold mb-8 flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-green-50 text-green-600 dark:bg-green-900/30">⚡</span>
                            Service Matrix
                        </h3>

                        <div className="grid sm:grid-cols-2 gap-4">
                            {serviceConfig.map((service) => {
                                const isActive = formData.serviceStatus?.[service.key];
                                const campaign = campaigns.find(({ serviceType }) => serviceType === service.campaign);
                                return (
                                    <div
                                        key={service.key}
                                        onClick={() => editing && toggleService(service.key)}
                                        className={`group relative overflow-hidden rounded-2xl border-2 p-5 transition-all duration-300 ${editing ? 'cursor-pointer hover:scale-[1.02] hover:shadow-lg' : ''
                                            } ${isActive
                                                ? 'border-primary bg-primary/5'
                                                : 'border-border bg-card hover:border-border/80'
                                            }`}
                                    >
                                        <div className="flex items-start gap-4 z-10 relative">
                                            <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-2xl transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground group-hover:bg-secondary/80'
                                                }`}>
                                                {service.icon}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center justify-between mb-1">
                                                    <h4 className={`font-bold transition-colors ${isActive ? 'text-primary' : 'text-foreground'}`}>
                                                        {service.label}
                                                    </h4>
                                                    {isActive && (
                                                        <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground font-medium">
                                                    {service.description}
                                                </p>
                                                {!editing && campaign && (
                                                    <Link
                                                        to={`/campaigns/${companyId}`}
                                                        state={{ campaignId: campaign.id }}
                                                        className="inline-block mt-2 text-xs font-semibold text-blue-700 hover:underline"
                                                    >
                                                        View email campaign →
                                                    </Link>
                                                )}
                                                {!editing && !campaign && !isActive && (
                                                    <button
                                                        onClick={() => startCampaign(service.campaign)}
                                                        disabled={startingCampaign}
                                                        className="mt-2 text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
                                                    >
                                                        Start email campaign →
                                                    </button>
                                                )}
                                            </div>

                                            {/* Custom Toggle for editing mode */}
                                            {editing && (
                                                <div className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ${isActive ? 'bg-primary' : 'bg-input'
                                                    }`}>
                                                    <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ${isActive ? 'translate-x-6' : 'translate-x-0'
                                                        }`} />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <ActivityCard companyId={company.id} activities={activities} onChange={fetchActivities} />

                    <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
                        <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-yellow-50 text-yellow-600 dark:bg-yellow-900/30">📝</span>
                            Call Notes
                        </h3>
                        {editing ? (
                            <textarea
                                value={formData.notes || ''}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                className="w-full h-40 bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl p-4 transition-all outline-none font-medium resize-none"
                                placeholder="Add important notes here..."
                            />
                        ) : (
                            <div className="text-muted-foreground whitespace-pre-wrap break-words">
                                {company.notes || 'No notes available.'}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Business Contacts Section */}
            <div className="grid lg:grid-cols-3 gap-8">
                {/* Left Column: Interactive List & Edit View */}
                <div className="lg:col-span-1 rounded-3xl border border-border/60 bg-card p-6 shadow-sm flex flex-col h-[500px]">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-900/30">👥</span>
                            Business Contacts
                        </h3>
                        <button
                            onClick={() => {
                                setIsAddingMember(true);
                                setSelectedMember(null);
                                setMemberFormData({ name: '', role: '', email: '', phone: '' });
                            }}
                            aria-label="Add contact"
                            className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors"
                        >
                            +
                        </button>
                    </div>

                    {(isAddingMember || selectedMember) ? (
                        <form onSubmit={handleSaveMember} className="space-y-4 animate-fade-in flex-1 overflow-y-auto pr-2">
                            <div>
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Name *</label>
                                <input
                                    type="text"
                                    required
                                    value={memberFormData.name || ''}
                                    onChange={e => setMemberFormData({...memberFormData, name: e.target.value})}
                                    className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-3 py-2 text-sm outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Role *</label>
                                <input
                                    type="text"
                                    required
                                    value={memberFormData.role || ''}
                                    onChange={e => setMemberFormData({...memberFormData, role: e.target.value})}
                                    className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-3 py-2 text-sm outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Email (Internal)</label>
                                <input
                                    type="email"
                                    value={memberFormData.email || ''}
                                    onChange={e => setMemberFormData({...memberFormData, email: e.target.value})}
                                    className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-3 py-2 text-sm outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Phone (Internal)</label>
                                <input
                                    type="tel"
                                    value={memberFormData.phone || ''}
                                    onChange={e => setMemberFormData({...memberFormData, phone: e.target.value})}
                                    className="w-full bg-secondary/50 border border-transparent focus:border-primary focus:bg-background rounded-xl px-3 py-2 text-sm outline-none"
                                />
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button
                                    type="submit"
                                    disabled={savingMember}
                                    className="flex-1 bg-primary text-white text-sm font-medium py-2 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50"
                                >
                                    {savingMember ? 'Saving...' : 'Save'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsAddingMember(false);
                                        setSelectedMember(null);
                                    }}
                                    className="flex-1 bg-secondary text-foreground text-sm font-medium py-2 rounded-xl hover:bg-secondary/80 transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="space-y-3 overflow-y-auto flex-1 pr-2">
                            {teamMembers.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-8">No contacts added yet.</p>
                            ) : (
                                teamMembers.map(member => (
                                    <div
                                        key={member.id}
                                        onClick={() => {
                                            setSelectedMember(member);
                                            setMemberFormData(member);
                                            setIsAddingMember(false);
                                        }}
                                        className="p-3 rounded-xl border border-border/50 hover:border-primary/30 hover:bg-primary/5 cursor-pointer transition-all flex justify-between items-center group"
                                    >
                                        <div>
                                            <p className="font-semibold text-sm">{member.name}</p>
                                            <p className="text-xs text-muted-foreground">{member.role}</p>
                                        </div>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); setDeletingMember(member); }}
                                            aria-label={`Remove ${member.name}`}
                                            className="md:opacity-0 group-hover:opacity-100 focus:opacity-100 text-red-500 hover:text-red-700 transition-opacity p-1"
                                        >
                                            🗑️
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* Right Column: Table View */}
                <div className="lg:col-span-2 rounded-3xl border border-border/60 bg-card p-6 shadow-sm overflow-hidden flex flex-col h-[500px]">
                    <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                        <span className="p-2 rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-900/30">📋</span>
                        Contact Directory
                    </h3>
                    <div className="overflow-x-auto overflow-y-auto flex-1">
                        <table className="w-full text-sm text-left relative">
                            <thead className="text-xs text-muted-foreground uppercase bg-secondary/30 sticky top-0 backdrop-blur-md">
                                <tr>
                                    <th className="px-4 py-3 rounded-tl-xl">Name</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Email</th>
                                    <th className="px-4 py-3 rounded-tr-xl">Phone</th>
                                </tr>
                            </thead>
                            <tbody>
                                {teamMembers.map(member => (
                                    <tr key={member.id} className="border-b border-border/50 hover:bg-secondary/10 transition-colors">
                                        <td className="px-4 py-3 font-medium">{member.name}</td>
                                        <td className="px-4 py-3 text-muted-foreground">{member.role}</td>
                                        <td className="px-4 py-3">
                                            {member.email ? <a href={`mailto:${member.email}`} className="text-primary hover:underline">{member.email}</a> : <span className="text-muted-foreground/50">-</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            {member.phone ? <a href={`tel:${member.phone}`} className="text-primary hover:underline">{member.phone}</a> : <span className="text-muted-foreground/50">-</span>}
                                        </td>
                                    </tr>
                                ))}
                                {teamMembers.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                                            No directory entries found. Add contacts on the left.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <ConfirmationDialog
                isOpen={deletingMember !== null}
                onClose={() => setDeletingMember(null)}
                onConfirm={() => deletingMember && handleDeleteMember(deletingMember.id)}
                title={`Remove ${deletingMember?.name ?? 'this contact'}?`}
                message="This contact will be deleted from the company."
                confirmLabel="Remove"
                isDestructive
            />
        </div>
    );
}
