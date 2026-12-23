import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { CartProvider } from './CartContext';
import Layout from './components/Layout';

const Home = React.lazy(() => import('./pages/Home'));
const Menu = React.lazy(() => import('./pages/Menu'));
const Cart = React.lazy(() => import('./pages/Cart'));
const Checkout = React.lazy(() => import('./pages/Checkout'));
const MyOrders = React.lazy(() => import('./pages/MyOrders'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
const AIWaiter = React.lazy(() => import('./pages/AIWaiter'));
const Login = React.lazy(() => import('./pages/Login'));
const KitchenDisplay = React.lazy(() => import('./pages/KitchenDisplay'));
const DriverDashboard = React.lazy(() => import('./pages/DriverDashboard'));

const ProtectedRoute = ({ children, roles }: { children: React.ReactNode, roles?: string[] }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090d16] flex flex-col items-center justify-center gap-3 p-6" dir="rtl">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 animate-pulse" />
        <span className="text-xs font-bold text-amber-200/90">جاري فتح منصة المطعم والطلبات...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" />;
  }

  return <>{children}</>;
};

const SsoAdminRedirector = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user || user.role !== 'admin') return;
    if (typeof window !== 'undefined' && (window as any).__TENANT_WANTS_ADMIN__) {
      (window as any).__TENANT_WANTS_ADMIN__ = false;
      const search = window.location.search || '';
      navigate(`/admin${search}`, { replace: true });
    }
  }, [user, loading, navigate]);

  return null;
};

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <SsoAdminRedirector />
          <Suspense fallback={
            <div className="min-h-screen bg-[#090d16] p-6 space-y-5" dir="rtl">
              <div className="h-16 rounded-2xl bg-white/[0.04] border border-amber-400/15 animate-pulse" />
              <div className="h-48 rounded-3xl bg-gradient-to-l from-amber-500/10 to-white/[0.03] border border-amber-400/15 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[0, 1, 2].map(i => (
                  <div key={i} className="h-44 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
                ))}
              </div>
            </div>
          }>
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="menu" element={<Menu />} />
                <Route path="cart" element={<Cart />} />
                <Route path="checkout" element={<Checkout />} />
                <Route path="my-orders" element={<MyOrders />} />
                <Route path="ai-waiter" element={<AIWaiter />} />
                <Route path="login" element={<Login />} />
                <Route path="kitchen" element={<ProtectedRoute roles={['admin', 'employee']}><KitchenDisplay /></ProtectedRoute>} />
                <Route path="driver" element={<ProtectedRoute roles={['admin', 'employee', 'driver']}><DriverDashboard /></ProtectedRoute>} />
                <Route path="admin" element={<ProtectedRoute roles={['admin', 'employee']}><AdminDashboard /></ProtectedRoute>} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
