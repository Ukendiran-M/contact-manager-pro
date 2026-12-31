import { useState, useEffect } from 'react';
import api, { errorMessage } from '../lib/api';

interface Totals {
    appointmentsBooked: number;
    callsMade: number;
    emailsSent: number;
    companiesAdded: number;
}

interface AnalyticsSummary {
    totals: Totals;
    today: Totals;
    companies: { total: number; contacted: number; clients: number };
    rates: { appointmentRate: number; contactedRate: number; clientRate: number };
}

const PERIODS = [
    { days: 7, label: 'Last 7 Days' },
    { days: 30, label: 'Last 30 Days' },
    { days: 90, label: 'Last 90 Days' },
];

const STATS: { key: keyof Totals; label: string; icon: string; color: string; border: string }[] = [
    { key: 'appointmentsBooked', label: 'Appointments', icon: '📅', color: 'from-emerald-500/20 to-emerald-500/5 text-emerald-600', border: 'border-emerald-200/50' },
    { key: 'callsMade', label: 'Calls Made', icon: '📞', color: 'from-blue-500/20 to-blue-500/5 text-blue-600', border: 'border-blue-200/50' },
    { key: 'emailsSent', label: 'Emails Sent', icon: '📧', color: 'from-violet-500/20 to-violet-500/5 text-violet-600', border: 'border-violet-200/50' },
    { key: 'companiesAdded', label: 'New Companies', icon: '🏢', color: 'from-amber-500/20 to-amber-500/5 text-amber-600', border: 'border-amber-200/50' },
];

const greeting = () => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

/** Midnight in the user's time zone, a number of days ago. */
const startOfDay = (daysAgo: number) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime();
};

export function Dashboard() {
    const [days, setDays] = useState(PERIODS[0].days);
    const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let current = true;
        // Today counts as one of the days
        api.get('/api/analytics/summary', { params: { from: startOfDay(days - 1), today: startOfDay(0) } })
            .then((response) => {
                if (!current) return;
                setAnalytics(response.data.data);
                setError('');
            })
            .catch((err) => {
                if (current) setError(errorMessage(err, 'Failed to load the dashboard'));
            });
        return () => {
            current = false;
        };
    }, [days]);

    if (error) {
        return <p role="alert" className="text-center py-20 text-muted-foreground">{error}</p>;
    }

    if (!analytics) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    const { totals, today, companies, rates } = analytics;
    const metrics = [
        { title: 'Appointment Rate', value: rates.appointmentRate, detail: `${totals.appointmentsBooked} booked from ${totals.callsMade} calls`, color: 'text-emerald-600', bg: 'bg-emerald-600' },
        { title: 'Companies Contacted', value: rates.contactedRate, detail: `${companies.contacted} of ${companies.total}, all time`, color: 'text-blue-600', bg: 'bg-blue-600' },
        { title: 'Clients Won', value: rates.clientRate, detail: `${companies.clients} of ${companies.total}, all time`, color: 'text-violet-600', bg: 'bg-violet-600' },
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-foreground">Dashboard</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        {greeting()}, here's your performance overview.
                    </p>
                </div>
                <select
                    aria-label="Period"
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                >
                    {PERIODS.map((period) => (
                        <option key={period.days} value={period.days}>{period.label}</option>
                    ))}
                </select>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {STATS.map((stat) => (
                    <div
                        key={stat.key}
                        className={`group relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-1 ${stat.border}`}
                    >
                        <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                        <div className="relative flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                                <p className="text-3xl font-bold mt-2 tracking-tight">{totals[stat.key]}</p>
                                <p className="text-xs text-muted-foreground mt-1 font-medium">{today[stat.key]} today</p>
                            </div>
                            <span className={`text-3xl p-3 rounded-xl bg-background/50 backdrop-blur-sm shadow-sm ${stat.color}`}>{stat.icon}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Performance Metrics */}
            <h2 className="text-xl font-semibold tracking-tight mt-8 mb-4">Performance Metrics</h2>
            <div className="grid gap-6 md:grid-cols-3">
                {metrics.map((metric) => (
                    <div key={metric.title} className="rounded-2xl border border-border bg-card p-6 shadow-sm hover:shadow-md transition-all group">
                        <h3 className="font-semibold text-muted-foreground text-sm uppercase tracking-wider">{metric.title}</h3>
                        <p className={`mt-4 text-4xl font-bold ${metric.color}`}>{metric.value}%</p>
                        <p className="text-xs text-muted-foreground mt-1">{metric.detail}</p>
                        <div className="mt-4 h-2 w-full bg-secondary rounded-full overflow-hidden">
                            <div
                                className={`h-full ${metric.bg} rounded-full transition-all duration-1000 ease-out group-hover:opacity-80`}
                                style={{ width: `${metric.value}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
