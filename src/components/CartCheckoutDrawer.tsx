import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  MailWarning,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { placeOrder } from '../services/firestoreService';
import { PaymentMethod, PAYMENT_METHOD_LABELS, Product } from '../types/wildtrail';

export const CartCheckoutDrawer: React.FC = () => {
  const {
    firebaseUser,
    isVerified,
    userProfile,
    products,
    cartItems,
    cartSubtotal,
    shippingFee,
    cartTotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    setAuthModalOpen,
    setActiveView,
    updateCartQty,
    deleteCartItem,
    showToast,
  } = useStore();

  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('promptpay');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState('');

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setShippingAddress((prev) => prev || userProfile.defaultAddress || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!cartDrawerOpen && step === 'success') {
      setStep('cart');
    }
  }, [cartDrawerOpen, step]);

  if (!cartDrawerOpen) return null;

  const freeShippingRemaining = Math.max(0, 2500 - cartSubtotal);

  const handleProceedToCheckout = () => {
    if (!firebaseUser || !isVerified) {
      setCartDrawerOpen(false);
      setAuthModalOpen(true);
      showToast(
        firebaseUser
          ? 'กรุณายืนยันอีเมลก่อนทำการสั่งซื้อสินค้า'
          : 'กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนสั่งซื้อ',
        'info'
      );
      return;
    }
    setStep('checkout');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerified) {
      setAuthModalOpen(true);
      return;
    }
    if (shippingAddress.trim().length < 10) {
      showToast('กรุณาระบุที่อยู่จัดส่งอย่างน้อย 10 ตัวอักษร', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const lookup = new Map<string, Product>();
      products.forEach((p) => lookup.set(p.id, p));

      const res = await placeOrder({
        uid: firebaseUser.uid,
        customerName: customerName.trim(),
        customerEmail: firebaseUser.email || '',
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        items: cartItems,
        productsLookup: lookup,
        subtotal: cartSubtotal,
        shippingFee,
        totalAmount: cartTotal,
        firestoreCartIds: cartItems.map((i) => i.id),
      });
      setCreatedOrderNumber(res.orderNumber);
      setStep('success');
      showToast(`สั่งซื้อสำเร็จ! หมายเลขคำสั่งซื้อ ${res.orderNumber}`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างคำสั่งซื้อได้',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="ตะกร้าสินค้าและการชำระเงิน"
      onClick={() => setCartDrawerOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E4E2DC]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#1B4332]" />
            <h2 className="text-base font-semibold text-[#141815]">
              {step === 'cart' && 'ตะกร้าสินค้า'}
              {step === 'checkout' && 'ข้อมูลการจัดส่งและชำระเงิน'}
              {step === 'success' && 'ยืนยันคำสั่งซื้อสำเร็จ'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="ปิดตะกร้า"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#575A56] hover:bg-[#F3F1EC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'success' ? (
            <div className="py-10 text-center space-y-5">
              <CheckCircle2 className="w-12 h-12 text-[#1B4332] mx-auto" />
              <div className="space-y-1.5">
                <p className="text-xs font-mono text-[#575A56]">ORDER CONFIRMED</p>
                <h3 className="text-xl font-bold text-[#141815]">
                  คำสั่งซื้อ {createdOrderNumber}
                </h3>
                <p className="text-sm text-[#575A56] leading-relaxed">
                  ร้านได้รับคำสั่งซื้อของคุณแล้ว เจ้าหน้าที่จะตรวจสอบยอดและอัปเดตสถานะแบบเรียลไทม์
                </p>
              </div>
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    setActiveView('orders');
                  }}
                  className="w-full min-h-[44px] bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#143326] transition-colors"
                >
                  ติดตามสถานะคำสั่งซื้อ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    setCartDrawerOpen(false);
                  }}
                  className="w-full min-h-[44px] border border-[#E4E2DC] text-[#141815] text-sm font-medium rounded-lg hover:bg-[#F3F1EC]"
                >
                  เลือกซื้อสินค้าต่อ
                </button>
              </div>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 text-[#8A8D87] mx-auto" />
              <div className="space-y-1">
                <p className="text-base font-medium text-[#141815]">ตะกร้าสินค้ายังว่างอยู่</p>
                <p className="text-sm text-[#575A56]">
                  เลือกดูเต็นท์ เป้เดินป่า และอุปกรณ์ปีนเขาเพื่อเตรียมทริปของคุณ
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setActiveView('catalog');
                }}
                className="min-h-[44px] px-5 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#143326]"
              >
                เลือกดูสินค้า
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              {/* Free shipping indicator */}
              <div className="p-3 rounded-lg bg-[#F3F1EC] flex items-center gap-2.5 text-xs text-[#141815]">
                <Truck className="w-4 h-4 text-[#1B4332] shrink-0" />
                {freeShippingRemaining === 0 ? (
                  <span className="font-medium text-[#1B4332]">
                    ยอดครบ ฿2,500 ได้รับสิทธิ์จัดส่งฟรีทั่วประเทศ!
                  </span>
                ) : (
                  <span>
                    สั่งเพิ่มอีก{' '}
                    <strong className="font-mono tabular-nums">
                      ฿{freeShippingRemaining.toLocaleString()}
                    </strong>{' '}
                    เพื่อรับสิทธิ์ส่งฟรี
                  </span>
                )}
              </div>

              {firebaseUser && !isVerified && (
                <div className="p-3 rounded-lg bg-[#FDF6EC] border border-[#F0D9B5] flex items-start gap-2.5 text-xs text-[#9A5B13]">
                  <MailWarning className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">กรุณายืนยันอีเมลก่อนชำระเงิน</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCartDrawerOpen(false);
                        setAuthModalOpen(true);
                      }}
                      className="underline font-medium"
                    >
                      เปิดหน้าต่างยืนยันอีเมล
                    </button>
                  </div>
                </div>
              )}

              <ul className="divide-y divide-[#E4E2DC]">
                {cartItems.map((item) => (
                  <li key={item.id} className="py-4 flex gap-3.5">
                    <div className="w-20 h-16 rounded-lg bg-[#F3F1EC] overflow-hidden shrink-0">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-[#141815] line-clamp-2">
                          {item.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => void deleteCartItem(item.id)}
                          aria-label={`ลบ ${item.name}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8A8D87] hover:text-[#C85A32] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#575A56]">{item.variant}</p>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center border border-[#E4E2DC] rounded-md">
                          <button
                            type="button"
                            onClick={() => void updateCartQty(item.id, -1)}
                            aria-label="ลดจำนวน"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#141815] hover:bg-[#F3F1EC]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-mono tabular-nums font-medium">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => void updateCartQty(item.id, 1)}
                            aria-label="เพิ่มจำนวน"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#141815] hover:bg-[#F3F1EC]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#141815]">
                          ฿{(item.price * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  ชื่อผู้รับสินค้า
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  เบอร์โทรติดต่อ
                </label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={30}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="081-234-5678"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  ที่อยู่จัดส่ง (บ้านเลขที่ / ตำบล / อำเภอ / จังหวัด / รหัสไปรษณีย์)
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={500}
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="ระบุที่อยู่จัดส่งอย่างละเอียด"
                  className="w-full px-3.5 py-2.5 border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#141815]">
                  วิธีชำระเงิน
                </label>
                <div className="space-y-2">
                  {(['promptpay', 'transfer', 'cod'] as PaymentMethod[]).map((method) => (
                    <label
                      key={method}
                      className={`min-h-[44px] px-3.5 py-2.5 rounded-lg border flex items-center gap-3 cursor-pointer text-sm transition-colors ${
                        paymentMethod === method
                          ? 'border-[#1B4332] bg-[#F3F7F4] font-medium text-[#141815]'
                          : 'border-[#E4E2DC] bg-white text-[#575A56]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method}
                        checked={paymentMethod === method}
                        onChange={() => setPaymentMethod(method)}
                        className="accent-[#1B4332]"
                      />
                      <span>{PAYMENT_METHOD_LABELS[method]}</span>
                    </label>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer Totals & CTA */}
        {step !== 'success' && cartItems.length > 0 && (
          <div className="p-5 border-t border-[#E4E2DC] bg-[#F8F7F4] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#575A56]">
                <span>ยอดรวมสินค้า</span>
                <span className="font-mono tabular-nums">฿{cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#575A56]">
                <span>ค่าจัดส่ง</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'ฟรี' : `฿${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#141815] pt-1.5 border-t border-[#E4E2DC]">
                <span>ยอดชำระสุทธิ</span>
                <span className="font-mono tabular-nums text-[#C85A32]">
                  ฿{cartTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={handleProceedToCheckout}
                className="w-full min-h-[44px] px-4 py-3 bg-[#C85A32] hover:bg-[#B24D28] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <span>ดำเนินการสั่งซื้อ</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="min-h-[44px] px-4 py-2.5 border border-[#E4E2DC] bg-white text-[#141815] text-sm font-medium rounded-lg"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 min-h-[44px] px-4 py-2.5 bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {submitting ? 'กำลังบันทึกคำสั่งซื้อ...' : 'ยืนยันคำสั่งซื้อ'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
