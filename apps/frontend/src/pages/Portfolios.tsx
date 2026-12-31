import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useToastStore } from '../stores/toastStore';
import { AddPortfolioModal } from '../components/AddPortfolioModal';
import { EditPortfolioModal } from '../components/EditPortfolioModal';

interface Portfolio {
    id: string;
    name: string;
    description: string;
    userId: string;
    createdAt: string;
    updatedAt: string;
    _count?: {
        companies: number;
    };
}

export function Portfolios() {
    const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedPortfolio, setSelectedPortfolio] = useState<Portfolio | null>(null);
    const [failed, setFailed] = useState(false);
    const addToast = useToastStore((state) => state.addToast);

    useEffect(() => {
        fetchPortfolios();
    }, []);

    const fetchPortfolios = async () => {
        try {
            const response = await api.get('/api/portfolios');
            setPortfolios(response.data.data.portfolios);
            setFailed(false);
        } catch (error) {
            setFailed(true);
            addToast(errorMessage(error, 'Failed to load portfolios'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (portfolio: Portfolio, e: React.MouseEvent) => {
        e.preventDefault();
        setSelectedPortfolio(portfolio);
        setShowEditModal(true);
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
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-foreground">My Portfolios</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        Manage your client portfolios and companies.
                    </p>
                </div>
                <button
                    onClick={() => setShowAddModal(true)}
                    className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-2"
                >
                    <span>+</span> New Portfolio
                </button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {portfolios.map((portfolio) => (
                    <div
                        key={portfolio.id}
                        className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 hover:border-primary/50"
                    >
                        <Link
                            to={`/portfolios/${portfolio.id}/companies`}
                            className="block p-8"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                            <div className="relative">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center text-3xl">
                                        📁
                                    </div>
                                    <div className="text-2xl group-hover:translate-x-1 transition-transform">
                                        →
                                    </div>
                                </div>

                                <h3 className="text-xl font-bold mb-2 group-hover:text-primary transition-colors">
                                    {portfolio.name}
                                </h3>
                                <p className="text-muted-foreground text-sm mb-4 line-clamp-2">
                                    {portfolio.description || 'No description'}
                                </p>

                                <div className="flex items-center justify-between pt-4 border-t border-border">
                                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                        <span className="text-lg">🏢</span>
                                        <span>{portfolio._count?.companies || 0} companies</span>
                                    </div>
                                    <button
                                        onClick={(e) => handleEdit(portfolio, e)}
                                        className="text-sm text-primary hover:text-primary/80 font-medium transition-colors"
                                    >
                                        Edit
                                    </button>
                                </div>
                            </div>
                        </Link>
                    </div>
                ))}

                {failed && portfolios.length === 0 && (
                    <p className="col-span-full text-center py-20 text-muted-foreground">The portfolios could not be loaded. Reload the page to try again.</p>
                )}

                {!failed && portfolios.length === 0 && (
                    <div className="col-span-full text-center py-20 bg-muted/10 rounded-2xl border border-dashed border-border">
                        <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                            📁
                        </div>
                        <h3 className="text-lg font-medium text-foreground">No portfolios yet</h3>
                        <p className="text-muted-foreground mt-1 mb-4">
                            Create your first portfolio to get started
                        </p>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium shadow-lg shadow-primary/20"
                        >
                            <span>+</span> Create Portfolio
                        </button>
                    </div>
                )}
            </div>

            {/* Add Portfolio Modal */}
            <AddPortfolioModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                onSuccess={fetchPortfolios}
            />

            {/* Edit Portfolio Modal */}
            <EditPortfolioModal
                isOpen={showEditModal}
                onClose={() => {
                    setShowEditModal(false);
                    setSelectedPortfolio(null);
                }}
                portfolio={selectedPortfolio}
                onSuccess={fetchPortfolios}
            />
        </div>
    );
}
