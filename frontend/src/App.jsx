import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import LoadingSpinner from './components/common/LoadingSpinner';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const ClientDashboard = lazy(() => import('./pages/ClientDashboard'));
const TrainerDashboard = lazy(() => import('./pages/TrainerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-aura-50 flex items-center justify-center">
        <LoadingSpinner size="lg" text="Authenticating with AuraPilates..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const role = user.role?.toLowerCase();

  // If specific roles are required
  if (allowedRoles && !allowedRoles.includes(role)) {
    // Redirect to user's appropriate portal
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'trainer') return <Navigate to="/trainer" replace />;
    return <Navigate to="/client" replace />;
  }

  return children;
};

// Public Route (redirects to dashboard if already logged in)
const PublicRoute = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-aura-50 flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading..." />
      </div>
    );
  }

  if (isAuthenticated && user) {
    const role = user.role?.toLowerCase();
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'trainer') return <Navigate to="/trainer" replace />;
    return <Navigate to="/client" replace />;
  }

  return children;
};

function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-aura-50 flex items-center justify-center">
          <LoadingSpinner size="lg" text="Loading AuraPilates portal..." />
        </div>
      }
    >
      <Routes>
      {/* Public Login Route */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      {/* Role-Based Portals */}
      <Route
        path="/client/*"
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/trainer/*"
        element={
          <ProtectedRoute allowedRoles={['trainer', 'admin']}>
            <TrainerDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      {/* Root Catch-All Redirect */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}
