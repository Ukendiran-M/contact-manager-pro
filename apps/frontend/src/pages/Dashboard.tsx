import { useState, useEffect } from 'react';
import api from '../lib/api';

interface AnalyticsSummary {
    totals: {
        appointmentsBooked: number;
        callsMade: number;
        emailsSent: number;
        companiesAdded: number;
    };
    rates: {
        emailOpenRate: number;
        emailClickRate: number;
        appointmentRate: number;
    };
}

export function Dashboard() {
    const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        try {
            const response = await api.get('/api/analytics/summary?days=7');
            setAnalytics(response.data.data);
        } catch (error) {
            console.error('Failed to fetch analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    const stats = [
        {
            label: 'Appointments',
            value: analytics?.totals.appointmentsBooked || 0,
            subtext: '+12% from last week',
            icon: '📅',
            color: 'from-emerald-500/20 to-emerald-500/5 text-emerald-600',
            border: 'border-emerald-200/50'
        },
        {
            label: 'Calls Made',
            value: analytics?.totals.callsMade || 0,
            subtext: '45 calls today',
            icon: '📞',
            color: 'from-blue-500/20 to-blue-500/5 text-blue-600',
            border: 'border-blue-200/50'
        },
        {
            label: 'Emails Sent',
            value: analytics?.totals.emailsSent || 0,
            subtext: '98% delivery rate',
            icon: '📧',
            color: 'from-violet-500/20 to-violet-500/5 text-violet-600',
            border: 'border-violet-200/50'
        },
        {
            label: 'New Companies',
            value: analytics?.totals.companiesAdded || 0,
            subtext: '3 added today',
            icon: '🏢',
            color: 'from-amber-500/20 to-amber-500/5 text-amber-600',
            border: 'border-amber-200/50'
        },
    ];

    if (loading) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-end justify-between">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-foreground">Dashboard</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        Good afternoon, here's your performance overview.
                    </p>
                </div>
                <div className="flex gap-2">
                    <select className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/20">
                        <option>Last 7 Days</option>
                        <option>Last 30 Days</option>
                        <option>This Quarter</option>
                    </select>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {stats.map((stat) => (
                    <div
                        key={stat.label}
                        className={`group relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-1 ${stat.border}`}
                    >
                        <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                        <div className="relative flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                                <p className="text-3xl font-bold mt-2 tracking-tight">{stat.value}</p>
                                <p className="text-xs text-muted-foreground mt-1 font-medium">{stat.subtext}</p>
                            </div>
                            <span className={`text-3xl p-3 rounded-xl bg-background/50 backdrop-blur-sm shadow-sm ${stat.color}`}>{stat.icon}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Performance Metrics */}
            <h2 className="text-xl font-semibold tracking-tight mt-8 mb-4">Performance Metrics</h2>
            <div className="grid gap-6 md:grid-cols-3">
                {[
                    { title: 'Email Open Rate', value: `${analytics?.rates.emailOpenRate || 0}%`, color: 'text-blue-600', bg: 'bg-blue-600' },
                    { title: 'Email Click Rate', value: `${analytics?.rates.emailClickRate || 0}%`, color: 'text-violet-600', bg: 'bg-violet-600' },
                    { title: 'Appointment Rate', value: `${analytics?.rates.appointmentRate || 0}%`, color: 'text-emerald-600', bg: 'bg-emerald-600' }
                ].map((metric) => (
                    <div key={metric.title} className="rounded-2xl border border-border bg-card p-6 shadow-sm hover:shadow-md transition-all group">
                        <h3 className="font-semibold text-muted-foreground text-sm uppercase tracking-wider">{metric.title}</h3>
                        <div className="mt-4 flex items-end gap-2">
                            <p className={`text-4xl font-bold ${metric.color}`}>{metric.value}</p>
                            <span className="text-xs text-muted-foreground mb-1.5">avg.</span>
                        </div>
                        <div className="mt-4 h-2 w-full bg-secondary rounded-full overflow-hidden">
                            <div
                                className={`h-full ${metric.bg} rounded-full transition-all duration-1000 ease-out group-hover:opacity-80`}
                                style={{ width: metric.value }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
