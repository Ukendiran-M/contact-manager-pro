import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { EmailEditor, type Email } from '../components/EmailEditor';
import api, { errorMessage } from '../lib/api';
import { useToastStore } from '../stores/toastStore';

interface Campaign {
    id: string;
    companyId: string;
    serviceType: string;
    currentStage: number;
    isActive: boolean;
    createdAt: string;
    companyName: string;
    companyEmail: string | null;
}

const serviceConfig: Record<string, { label: string; icon: string; color: string; bg: string }> = {
    WEBSITE: { label: 'Website', icon: '🌐', color: 'text-blue-500', bg: 'bg-blue-500/10' },
    SEO: { label: 'SEO', icon: '🔍', color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    SOCIAL_ADS: { label: 'Social Ads', icon: '📢', color: 'text-purple-500', bg: 'bg-purple-500/10' },
    ORGANIC_SOCIAL: { label: 'Organic Social', icon: '💬', color: 'text-pink-500', bg: 'bg-pink-500/10' },
    AUTOMATIONS: { label: 'Automations', icon: '⚡', color: 'text-amber-500', bg: 'bg-amber-500/10' },
};

export function CampaignDashboard() {
    const { companyId } = useParams();
    // The company page links to one of its campaigns
    const requestedId = (useLocation().state as { campaignId?: string } | null)?.campaignId;
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
    const [emails, setEmails] = useState<Email[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const addToast = useToastStore((state) => state.addToast);

    useEffect(() => {
        setSelectedCampaign(null);
        fetchCampaigns(true);
    }, [companyId]);

    const fetchCampaigns = async (selectOne = false) => {
        try {
            const response = await api.get('/api/campaigns', { params: { companyId } });
            const list: Campaign[] = response.data.data.campaigns;
            setCampaigns(list);

            const first = list.find(({ id }) => id === requestedId) ?? list[0];
            if (selectOne && first) {
                await fetchCampaignDetails(first.id);
            }
        } catch (error) {
            addToast(errorMessage(error, 'Failed to load campaigns'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchCampaignDetails = async (campaignId: string) => {
        try {
            const response = await api.get(`/api/campaigns/${campaignId}`);
            const campaign = response.data.data.campaign;
            setSelectedCampaign(campaign);
            setEmails(campaign.emails || []);
        } catch (error) {
            addToast(errorMessage(error, 'Failed to load the campaign'), 'error');
        }
    };

    const progressCampaign = async (campaignId: string) => {
        // A second click would add the next email twice
        if (busy) return;
        setBusy(true);
        try {
            await api.post(`/api/campaigns/${campaignId}/progress`);
            await fetchCampaigns();
            await fetchCampaignDetails(campaignId);
            addToast('Campaign progressed to next stage', 'success');
        } catch (error) {
            addToast(errorMessage(error, 'Failed to progress campaign'), 'error');
        } finally {
            setBusy(false);
        }
    };

    const toggleCampaign = async (campaignId: string) => {
        try {
            await api.patch(`/api/campaigns/${campaignId}/toggle`);
            await fetchCampaigns();
            await fetchCampaignDetails(campaignId);
            addToast('Campaign status updated', 'success');
        } catch (error) {
            addToast(errorMessage(error, 'Failed to update campaign status'), 'error');
        }
    };

    const markUnsent = async (email: Email) => {
        try {
            await api.patch(`/api/campaigns/emails/${email.id}/sent`, { sent: false });
            await fetchCampaignDetails(email.campaignId);
        } catch (error) {
            addToast(errorMessage(error, 'Failed to update the email'), 'error');
        }
    };

    if (loading) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    const activeCount = campaigns.filter(c => c.isActive).length;
    const totalCount = campaigns.length;

    return (
        <div className="space-y-8 animate-fade-in max-w-7xl mx-auto pb-12">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Campaign Dashboard</h1>
                    <p className="text-muted-foreground mt-1">
                        Prepare and track six emails per service. You send each one from your own mail app.
                    </p>
                    {companyId && (
                        <p className="text-sm mt-2 flex gap-4">
                            <Link to={`/companies/${companyId}`} className="font-medium text-blue-700 hover:underline">← Back to company</Link>
                            <Link to="/campaigns" className="font-medium text-blue-700 hover:underline">Show all campaigns</Link>
                        </p>
                    )}
                </div>
                <div className="flex gap-3">
                    <div className="px-4 py-2 rounded-xl bg-card border border-border flex items-center gap-3 shadow-sm">
                        <span className="flex h-2 w-2 rounded-full bg-green-500"></span>
                        <span className="text-sm font-medium">{activeCount} Active</span>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-card border border-border flex items-center gap-3 shadow-sm">
                        <span className="flex h-2 w-2 rounded-full bg-muted-foreground"></span>
                        <span className="text-sm font-medium">{totalCount} Total</span>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Sidebar List */}
                <div className="lg:col-span-4 space-y-4">
                    <h2 className="text-lg font-semibold px-1">Campaigns</h2>
                    <div className="space-y-3">
                        {campaigns.map((campaign) => {
                            const config = serviceConfig[campaign.serviceType] || { label: campaign.serviceType, icon: '📧', color: 'text-gray-500', bg: 'bg-gray-500/10' };
                            const isSelected = selectedCampaign?.id === campaign.id;

                            return (
                                <div
                                    key={campaign.id}
                                    onClick={() => fetchCampaignDetails(campaign.id)}
                                    className={`group cursor-pointer rounded-2xl border p-4 transition-all duration-200 hover:shadow-md ${isSelected
                                        ? 'border-primary bg-primary/5 shadow-md scale-[1.02]'
                                        : 'border-border bg-card hover:border-primary/30'
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-xl ${config.bg} ${config.color}`}>
                                                {config.icon}
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="font-semibold text-sm break-words">{campaign.companyName}</h3>
                                                <p className="text-xs text-muted-foreground">
                                                    {config.label} · {new Date(campaign.createdAt).toLocaleDateString()}
                                                </p>
                                            </div>
                                        </div>
                                        <div className={`h-2 w-2 rounded-full ${campaign.isActive ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-gray-300'}`} />
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex justify-between text-xs font-medium text-muted-foreground">
                                            <span>Progress</span>
                                            <span>Stage {campaign.currentStage + 1}/6</span>
                                        </div>
                                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${isSelected ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                                                style={{ width: `${((campaign.currentStage + 1) / 6) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {campaigns.length === 0 && (
                            <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-border bg-muted/20">
                                <div className="text-4xl mb-3">📭</div>
                                <h3 className="text-base font-semibold">No Campaigns</h3>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Open a company and choose "Start email campaign" on a service it is missing.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="lg:col-span-8">
                    {selectedCampaign ? (
                        <div className="space-y-6">
                            {/* Campaign Header Card */}
                            <div className="rounded-3xl border border-border bg-gradient-to-br from-card to-card/50 p-8 shadow-sm relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-8 opacity-5 text-9xl select-none pointer-events-none">
                                    {serviceConfig[selectedCampaign.serviceType]?.icon || '📧'}
                                </div>

                                <div className="relative z-10">
                                    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                                        <div>
                                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                                                {selectedCampaign.isActive ? 'Active Campaign' : 'Paused Campaign'}
                                            </span>
                                            <h2 className="text-3xl font-bold">
                                                {serviceConfig[selectedCampaign.serviceType]?.label || selectedCampaign.serviceType}
                                            </h2>
                                            <Link to={`/companies/${selectedCampaign.companyId}`} className="text-blue-700 font-medium hover:underline">
                                                {selectedCampaign.companyName}
                                            </Link>
                                        </div>
                                        <button
                                            onClick={() => toggleCampaign(selectedCampaign.id)}
                                            className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${selectedCampaign.isActive
                                                ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                                                : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-200'
                                                }`}
                                        >
                                            {selectedCampaign.isActive ? '⏸ Pause Campaign' : '▶ Resume Campaign'}
                                        </button>
                                    </div>

                                    {/* Funnel Visualization */}
                                    <div className="mt-8 relative">
                                        <div className="absolute top-5 left-0 w-full h-0.5 bg-border -z-0" />
                                        <div
                                            className="absolute top-5 left-0 h-0.5 bg-primary -z-0 transition-all duration-500"
                                            style={{ width: `${(selectedCampaign.currentStage / 5) * 100}%` }}
                                        />

                                        <div className="flex justify-between relative z-10">
                                            {[0, 1, 2, 3, 4, 5].map((stage) => {
                                                const isCompleted = stage < selectedCampaign.currentStage;
                                                const isCurrent = stage === selectedCampaign.currentStage;

                                                return (
                                                    <div key={stage} className="flex flex-col items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center border-4 transition-all duration-300 font-bold text-sm ${isCompleted ? 'bg-primary border-primary text-primary-foreground' :
                                                            isCurrent ? 'bg-background border-primary text-primary shadow-lg scale-110' :
                                                                'bg-card border-border text-muted-foreground'
                                                            }`}>
                                                            {isCompleted ? '✓' : stage + 1}
                                                        </div>
                                                        <span className={`hidden sm:block text-xs font-semibold uppercase ${isCurrent ? 'text-primary' : 'text-muted-foreground'
                                                            }`}>
                                                            Stage {stage + 1}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Email Sequence List */}
                            <div className="rounded-3xl border border-border bg-card shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30">
                                    <h3 className="font-bold text-lg flex items-center gap-2">
                                        <span>📨</span> Email Sequence
                                    </h3>
                                    {selectedCampaign.currentStage < 5 && (
                                        <button
                                            onClick={() => progressCampaign(selectedCampaign.id)}
                                            disabled={busy || !selectedCampaign.isActive}
                                            className="text-xs font-medium text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                                        >
                                            {selectedCampaign.isActive ? 'Go to next stage →' : 'Resume the campaign to go on'}
                                        </button>
                                    )}
                                </div>

                                <div className="divide-y divide-border/50">
                                    {[0, 1, 2, 3, 4, 5].map((stage) => {
                                        const email = emails.find(e => e.stage === stage);
                                        const isCompleted = stage < selectedCampaign.currentStage;
                                        const isCurrent = stage === selectedCampaign.currentStage;

                                        return (
                                            <div
                                                key={stage}
                                                className={`p-5 transition-colors ${isCurrent ? 'bg-primary/5' : 'hover:bg-muted/30'
                                                    }`}
                                            >
                                                <div className="flex items-start gap-4">
                                                    <div className={`flex-shrink-0 mt-1 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${isCompleted ? 'bg-green-100 text-green-700' :
                                                        isCurrent ? 'bg-primary text-primary-foreground' :
                                                            'bg-muted text-muted-foreground'
                                                        }`}>
                                                        {stage + 1}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <h4 className={`font-semibold text-sm truncate pr-4 ${isCurrent ? 'text-foreground' : 'text-muted-foreground'
                                                                }`}>
                                                                {email?.subject || `Email ${stage + 1}`}
                                                            </h4>
                                                            <div className="flex-shrink-0">
                                                                {email?.status === 'SENT' ? (
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                                                        Sent
                                                                    </span>
                                                                ) : isCurrent ? (
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                                                                        Ready to send
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-50 text-gray-600 border border-gray-200">
                                                                        {email ? 'Not sent' : 'Later'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <p className="text-xs text-muted-foreground">
                                                            {email?.sentAt
                                                                ? `Marked as sent on ${new Date(email.sentAt).toLocaleString()}`
                                                                : email ? 'Not sent yet' : 'The draft appears when the campaign reaches this stage'
                                                            }
                                                            {email?.status === 'SENT' && (
                                                                <button onClick={() => markUnsent(email)} className="ml-2 font-medium text-blue-700 hover:underline">
                                                                    Undo
                                                                </button>
                                                            )}
                                                        </p>
                                                        {email && email.status !== 'SENT' && (
                                                            <EmailEditor
                                                                key={email.id}
                                                                email={email}
                                                                recipient={selectedCampaign.companyEmail}
                                                                onChange={() => fetchCampaignDetails(selectedCampaign.id)}
                                                            />
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border/60 bg-muted/5 text-center p-8">
                            <div className="w-24 h-24 bg-muted/50 rounded-full flex items-center justify-center text-4xl mb-6">
                                👈
                            </div>
                            <h3 className="text-xl font-bold mb-2">Select a Campaign</h3>
                            <p className="text-muted-foreground max-w-sm">
                                Choose a campaign from the list to view detailed progress, email history, and controls.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
