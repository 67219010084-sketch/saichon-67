import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const AuthModal: React.FC = () => {
  const {
    firebaseUser,
    isVerified,
    authModalOpen,
    setAuthModalOpen,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    resendVerification,
    refreshVerificationStatus,
    logout,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!authModalOpen) return null;

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code.includes('operation-not-allowed')) {
      return 'โปรเจกต์ saichon-67 ยังไม่ได้เปิดใช้งาน Email/Password Sign-in ใน Firebase Console (Authentication > Sign-in method > Email/Password) หรือสามารถใช้ "เข้าสู่ระบบด้วย Google" ได้ทันที';
    }
    if (code.includes('email-already-in-use')) {
      return 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบแทน';
    }
    if (code.includes('invalid-credential') || code.includes('wrong-password')) {
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    }
    if (code.includes('weak-password')) {
      return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }
    if (code.includes('popup-closed-by-user')) {
      return 'ยกเลิกการเข้าสู่ระบบด้วย Google';
    }
    return err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการยืนยันตัวตน';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email.trim(), password);
      } else {
        await registerWithEmail({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        });
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="bg-white w-full max-w-md rounded-xl border border-[#E4E2DC] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
          <h2 id="auth-modal-title" className="text-lg font-semibold text-[#141815]">
            {firebaseUser && !isVerified
              ? 'ยืนยันอีเมลของคุณ'
              : mode === 'login'
              ? 'เข้าสู่ระบบ WildTrail'
              : 'สมัครสมาชิก WildTrail'}
          </h2>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#575A56] hover:bg-[#F3F1EC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {firebaseUser && !isVerified ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#FDF6EC] border border-[#F0D9B5] space-y-2">
                <div className="flex items-center gap-2 text-[#9A5B13] font-semibold text-sm">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>รอการยืนยันอีเมล</span>
                </div>
                <p className="text-sm text-[#575A56] leading-relaxed">
                  ระบบได้ส่งลิงก์ยืนยันไปยัง{' '}
                  <span className="font-mono font-medium text-[#141815]">
                    {firebaseUser.email}
                  </span>{' '}
                  กรุณากดลิงก์ในอีเมลเพื่อเปิดใช้งานการสั่งซื้อและระบบแจ้งเตือน
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    const ok = await refreshVerificationStatus();
                    setLoading(false);
                    if (ok) setAuthModalOpen(false);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#143326] transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>ฉันยืนยันอีเมลแล้ว (ตรวจสอบสถานะ)</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    try {
                      await resendVerification();
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 border border-[#E4E2DC] text-[#141815] text-sm font-medium rounded-lg hover:bg-[#F3F1EC] transition-colors flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>ส่งอีเมลยืนยันอีกครั้ง</span>
                </button>

                <button
                  type="button"
                  onClick={() => void logout()}
                  className="text-xs text-[#575A56] hover:text-[#141815] underline py-2"
                >
                  สลับบัญชี / ออกจากระบบ
                </button>
              </div>
            </div>
          ) : firebaseUser && isVerified ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="w-10 h-10 text-[#1B4332] mx-auto" />
              <p className="text-sm text-[#141815] font-medium">
                เข้าสู่ระบบในชื่อ {firebaseUser.email} เรียบร้อยแล้ว
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="w-full min-h-[44px] bg-[#1B4332] text-white text-sm font-medium rounded-lg"
              >
                ดำเนินการต่อ
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Tab Switcher */}
              <div className="grid grid-cols-2 p-1 bg-[#F3F1EC] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className={`min-h-[40px] text-sm font-medium rounded-md transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#141815] shadow-xs'
                      : 'text-[#575A56] hover:text-[#141815]'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className={`min-h-[40px] text-sm font-medium rounded-md transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#141815] shadow-xs'
                      : 'text-[#575A56] hover:text-[#141815]'
                  }`}
                >
                  สมัครสมาชิก
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#FDF2EE] border border-[#F3C8B8] text-xs text-[#9C3B19] flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <>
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
                        placeholder="เช่น ธนากร ภูเขา"
                        className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#141815] mb-1">
                        เบอร์โทรศัพท์
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={30}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="081-234-5678"
                        className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    อีเมล
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="explorer@example.com"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    รหัสผ่าน
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  {loading
                    ? 'กำลังดำเนินการ...'
                    : mode === 'login'
                    ? 'เข้าสู่ระบบ'
                    : 'สมัครสมาชิกและส่งอีเมลยืนยัน'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E4E2DC]" />
                <span className="px-3 text-xs text-[#8A8D87]">หรือ</span>
                <div className="flex-grow border-t border-[#E4E2DC]" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full min-h-[44px] px-4 py-2.5 border border-[#E4E2DC] bg-white hover:bg-[#F3F1EC] text-[#141815] text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>เข้าสู่ระบบด้วย Google (ยืนยันอัตโนมัติ)</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
