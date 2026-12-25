import React from 'react';
import {
  Bell,
  Compass,
  Package,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react';
import { ActiveView, useStore } from '../context/StoreContext';

export const Navbar: React.FC = () => {
  const {
    firebaseUser,
    userProfile,
    isStaff,
    cartCount,
    unreadNotificationsCount,
    activeView,
    setActiveView,
    setCartDrawerOpen,
    setAuthModalOpen,
  } = useStore();

  const navItems: { id: ActiveView; label: string; show: boolean }[] = [
    { id: 'home', label: 'หน้าแรก', show: true },
    { id: 'catalog', label: 'สินค้าทั้งหมด', show: true },
    { id: 'orders', label: 'คำสั่งซื้อ', show: true },
    { id: 'notifications', label: 'แจ้งเตือน', show: true },
    { id: 'admin', label: 'จัดการระบบ', show: isStaff },
  ];

  const handleNavClick = (id: ActiveView) => {
    if ((id === 'orders' || id === 'notifications' || id === 'account') && !firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    setActiveView(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Desktop & Mobile Top Bar (<= 56px mobile height, 3-zone contract) */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E4E2DC]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="text-lg md:text-xl font-bold tracking-tight text-[#141815] whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#1B4332] rounded"
          >
            <Compass className="w-5 h-5 text-[#1B4332]" />
            <span>WildTrail Outdoor</span>
          </button>

          {/* Zone 2: 4-5 Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#575A56]">
            {navItems
              .filter((item) => item.show)
              .map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#141815] ${
                      isActive
                        ? 'text-[#1B4332] font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1B4332]'
                        : ''
                    }`}
                  >
                    {item.label}
                    {item.id === 'notifications' && unreadNotificationsCount > 0 && (
                      <span className="ml-1.5 text-xs font-mono tabular-nums text-[#C85A32]">
                        ({unreadNotificationsCount})
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>

          {/* Zone 3: Primary Action Cluster */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('notifications')}
              aria-label="การแจ้งเตือน"
              className="md:hidden relative min-h-[44px] min-w-[44px] flex items-center justify-center text-[#141815] hover:bg-[#F3F1EC] rounded-lg transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 text-[10px] font-mono tabular-nums font-bold text-white bg-[#C85A32] rounded px-1 leading-tight">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="เปิดตะกร้าสินค้า"
              className="relative min-h-[44px] px-3 py-2 flex items-center gap-2 text-sm font-medium text-[#141815] hover:bg-[#F3F1EC] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-[#1B4332]" />
              <span className="hidden sm:inline">ตะกร้า</span>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#C85A32]">
                {cartCount}
              </span>
            </button>

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => handleNavClick('account')}
                className="min-h-[44px] px-3.5 py-2 bg-[#1B4332] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-[#143326] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4" />
                <span className="max-w-[110px] truncate">
                  {userProfile?.displayName || firebaseUser.displayName || 'บัญชีผู้ใช้'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[44px] px-4 py-2 bg-[#1B4332] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-[#143326] transition-colors whitespace-nowrap shrink-0"
              >
                เข้าสู่ระบบ
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (h-16, total sticky height = 56 + 64 = 120px < 15% mobile viewport) */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E4E2DC] grid grid-cols-4 items-center px-1"
      >
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
            activeView === 'home' || activeView === 'catalog'
              ? 'text-[#1B4332] font-semibold'
              : 'text-[#575A56]'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[11px] leading-none">สำรวจสินค้า</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('orders')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
            activeView === 'orders' ? 'text-[#1B4332] font-semibold' : 'text-[#575A56]'
          }`}
        >
          <Package className="w-5 h-5" />
          <span className="text-[11px] leading-none">คำสั่งซื้อ</span>
        </button>

        {isStaff ? (
          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeView === 'admin' ? 'text-[#1B4332] font-semibold' : 'text-[#575A56]'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span className="text-[11px] leading-none">แอดมิน</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#575A56] transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="text-[11px] leading-none tabular-nums">
              ตะกร้า ({cartCount})
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleNavClick('account')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
            activeView === 'account' ? 'text-[#1B4332] font-semibold' : 'text-[#575A56]'
          }`}
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-[11px] leading-none">
            {firebaseUser ? 'บัญชี' : 'เข้าสู่ระบบ'}
          </span>
        </button>
      </nav>
    </>
  );
};
