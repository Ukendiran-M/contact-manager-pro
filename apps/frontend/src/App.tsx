import { Routes, Route, Navigate } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Portfolios } from './pages/Portfolios'
import { Companies } from './pages/Companies'
import { CompanyDetail } from './pages/CompanyDetail'
import { CampaignDashboard } from './pages/CampaignDashboard'

function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />

        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="portfolios" element={<Portfolios />} />
          <Route path="portfolios/:portfolioId/companies" element={<Companies />} />
          <Route path="companies/:companyId" element={<CompanyDetail />} />
          <Route path="campaigns" element={<CampaignDashboard />} />
          <Route path="campaigns/:companyId" element={<CampaignDashboard />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  )
}

export default App
