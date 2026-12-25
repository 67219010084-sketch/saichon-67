import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { StorefrontHome } from './components/StorefrontHome';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { AuthModal } from './components/AuthModal';
import { OrdersView } from './components/OrdersView';
import { NotificationsView } from './components/NotificationsView';
import { AccountView } from './components/AccountView';
import { AdminDashboard } from './components/AdminDashboard';
import { StoreProvider, useStore } from './context/StoreContext';

const AppShell: React.FC = () => {
  const { activeView, toast } = useStore();

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#141815]">
      <Navbar />

      <main>
        {activeView === 'home' && <StorefrontHome />}
        {activeView === 'catalog' && <StorefrontHome catalogOnly />}
        {activeView === 'orders' && <OrdersView />}
        {activeView === 'notifications' && <NotificationsView />}
        {activeView === 'account' && <AccountView />}
        {activeView === 'admin' && <AdminDashboard />}
      </main>

      <ProductDetailModal />
      <CartCheckoutDrawer />
      <AuthModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-xl border text-sm font-medium shadow-md transition-all ${
            toast.tone === 'error'
              ? 'bg-[#FDF2EE] border-[#F3C8B8] text-[#9C3B19]'
              : toast.tone === 'success'
              ? 'bg-[#1B4332] border-[#143326] text-white'
              : 'bg-[#141815] border-[#242925] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
