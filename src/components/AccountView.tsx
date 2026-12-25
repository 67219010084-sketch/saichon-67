import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  MailWarning,
  RefreshCw,
  Send,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { updateOwnProfile } from '../services/firestoreService';

export const AccountView: React.FC = () => {
  const {
    firebaseUser,
    isVerified,
    userProfile,
    isAdmin,
    isStaff,
    setAuthModalOpen,
    setActiveView,
    resendVerification,
    refreshVerificationStatus,
    logout,
    showToast,
  } = useStore();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setDefaultAddress(userProfile.defaultAddress || '');
    }
  }, [userProfile]);

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <UserIcon className="w-10 h-10 text-[#8A8D87] mx-auto" />
        <h1 className="text-xl font-bold text-[#141815]">บัญชีสมาชิก WildTrail</h1>
        <p className="text-sm text-[#575A56]">
          เข้าสู่ระบบหรือสมัครสมาชิกเพื่อบันทึกที่อยู่จัดส่งและติดตามคำสั่งซื้อ
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[44px] px-6 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg"
        >
          เข้าสู่ระบบ / สมัครสมาชิก
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(firebaseUser.uid, {
        displayName,
        phone,
        defaultAddress,
      });
      showToast('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#141815]">ข้อมูลบัญชีสมาชิก</h1>
          <p className="text-sm text-[#575A56] font-mono">{firebaseUser.email}</p>
        </div>

        <div className="flex items-center gap-2.5">
          {isStaff && (
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="min-h-[44px] px-4 py-2 bg-[#1B4332] text-white text-sm font-medium rounded-lg inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>เปิด Admin Dashboard</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[44px] px-4 py-2 border border-[#E4E2DC] bg-white hover:bg-[#F3F1EC] text-sm font-medium text-[#141815] rounded-lg inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>

      {/* Email Verification Status */}
      {isVerified ? (
        <div className="p-4 rounded-xl bg-[#F3F7F4] border border-[#DCE7DF] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#1B4332] shrink-0" />
            <div className="text-sm">
              <p className="font-semibold text-[#1B4332]">อีเมลได้รับการยืนยันแล้ว</p>
              <p className="text-xs text-[#575A56]">
                ระดับสิทธิ์:{' '}
                <span className="font-medium text-[#141815]">
                  {isAdmin ? 'ผู้ดูแลระบบ (Admin)' : isStaff ? 'เจ้าหน้าที่ (Staff)' : 'สมาชิกทั่วไป'}
                </span>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-xl bg-[#FDF6EC] border border-[#F0D9B5] space-y-3">
          <div className="flex items-center gap-2.5 text-[#9A5B13]">
            <MailWarning className="w-5 h-5 shrink-0" />
            <h2 className="text-sm font-semibold">อีเมลของคุณยังไม่ได้ยืนยัน</h2>
          </div>
          <p className="text-xs sm:text-sm text-[#575A56] leading-relaxed">
            กรุณากดลิงก์ยืนยันในอีเมล {firebaseUser.email} เพื่อเปิดใช้งานการสั่งซื้อสินค้า
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void refreshVerificationStatus()}
              className="min-h-[40px] px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ตรวจสอบสถานะการยืนยัน</span>
            </button>
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="min-h-[40px] px-4 py-2 bg-white border border-[#E4E2DC] text-[#141815] text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>ส่งอีเมลยืนยันอีกครั้ง</span>
            </button>
          </div>
        </div>
      )}

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#141815]">ข้อมูลส่วนตัวและที่อยู่เริ่มต้น</h2>

        <div>
          <label className="block text-xs font-medium text-[#141815] mb-1">
            ชื่อ-นามสกุล
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#141815] mb-1">
            เบอร์โทรศัพท์
          </label>
          <input
            type="tel"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="081-234-5678"
            className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#141815] mb-1">
            ที่อยู่จัดส่งเริ่มต้น
          </label>
          <textarea
            rows={3}
            maxLength={400}
            value={defaultAddress}
            onChange={(e) => setDefaultAddress(e.target.value)}
            placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
            className="w-full px-3.5 py-2.5 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-6 py-2.5 bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
        </button>
      </form>
    </div>
  );
};
