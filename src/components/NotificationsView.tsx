import React from 'react';
import { Bell, CheckCheck, Package, ShieldAlert } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/firestoreService';

export const NotificationsView: React.FC = () => {
  const {
    firebaseUser,
    notifications,
    unreadNotificationsCount,
    setAuthModalOpen,
    setActiveView,
  } = useStore();

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <Bell className="w-10 h-10 text-[#8A8D87] mx-auto" />
        <h1 className="text-xl font-bold text-[#141815]">เข้าสู่ระบบเพื่อดูการแจ้งเตือน</h1>
        <p className="text-sm text-[#575A56]">
          รับการแจ้งเตือนเมื่อคำสั่งซื้อของคุณมีการยืนยัน แพ็กสินค้า หรืออัปเดตเลขพัสดุ
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[44px] px-6 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg"
        >
          เข้าสู่ระบบ
        </button>
      </div>
    );
  }

  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#141815]">ศูนย์การแจ้งเตือน</h1>
          <p className="text-sm text-[#575A56]">
            แจ้งเตือนคำสั่งซื้อและระบบแบบเรียลไทม์ ({unreadNotificationsCount} รายการยังไม่อ่าน)
          </p>
        </div>

        {unreadIds.length > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead(unreadIds)}
            className="min-h-[40px] px-4 py-2 border border-[#E4E2DC] bg-white hover:bg-[#F3F1EC] rounded-lg text-xs sm:text-sm font-medium text-[#141815] inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-[#1B4332]" />
            <span>ทำเครื่องหมายว่าอ่านแล้วทั้งหมด</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-12 text-center space-y-3">
          <Bell className="w-10 h-10 text-[#8A8D87] mx-auto" />
          <p className="text-base font-medium text-[#141815]">ยังไม่มีการแจ้งเตือนใหม่</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E2DC] rounded-xl divide-y divide-[#E4E2DC] overflow-hidden">
          {notifications.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={async () => {
                if (!notif.read) {
                  await markNotificationRead(notif.id);
                }
                if (notif.targetRole === 'staff') {
                  setActiveView('admin');
                } else if (notif.orderId) {
                  setActiveView('orders');
                }
              }}
              className={`w-full text-left p-4 sm:p-5 flex items-start gap-4 transition-colors hover:bg-[#F8F7F4] ${
                !notif.read ? 'bg-[#F3F7F4]/60' : 'bg-white'
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-[#F3F1EC] flex items-center justify-center shrink-0 text-[#1B4332]">
                {notif.targetRole === 'staff' ? (
                  <ShieldAlert className="w-5 h-5 text-[#C85A32]" />
                ) : (
                  <Package className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#141815]">
                    {notif.title}
                    {!notif.read && (
                      <span className="ml-2 text-xs font-medium text-[#C85A32]">(ใหม่)</span>
                    )}
                  </p>
                  <span className="text-xs text-[#8A8D87] tabular-nums">
                    {new Date(notif.createdAtMillis).toLocaleString('th-TH', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <p className="text-sm text-[#575A56] leading-relaxed">{notif.message}</p>
                <p className="text-xs text-[#8A8D87]">
                  {notif.targetRole === 'staff' ? 'แจ้งเตือนเจ้าหน้าที่' : 'แจ้งเตือนสมาชิก'}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
