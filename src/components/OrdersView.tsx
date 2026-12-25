import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { cancelOwnOrder, fetchOrderItems } from '../services/firestoreService';
import {
  Order,
  OrderItem,
  OrderStatus,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '../types/wildtrail';

const TIMELINE_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
];

export const OrdersView: React.FC = () => {
  const { firebaseUser, orders, setAuthModalOpen, setActiveView, showToast } = useStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [itemsMap, setItemsMap] = useState<Record<string, OrderItem[]>>({});
  const [loadingItemsId, setLoadingItemsId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <Package className="w-10 h-10 text-[#8A8D87] mx-auto" />
        <h1 className="text-xl font-bold text-[#141815]">เข้าสู่ระบบเพื่อติดตามคำสั่งซื้อ</h1>
        <p className="text-sm text-[#575A56]">
          ดูประวัติการสั่งซื้อ สถานะการจัดส่ง และเลขพัสดุแบบเรียลไทม์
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

  const toggleExpand = async (order: Order) => {
    if (expandedId === order.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(order.id);
    if (!itemsMap[order.id]) {
      setLoadingItemsId(order.id);
      try {
        const items = await fetchOrderItems(order.id);
        setItemsMap((prev) => ({ ...prev, [order.id]: items }));
      } finally {
        setLoadingItemsId(null);
      }
    }
  };

  const handleCancel = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelOwnOrder(orderId);
      showToast('ยกเลิกคำสั่งซื้อเรียบร้อยแล้ว', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกคำสั่งซื้อได้',
        'error'
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#141815]">ประวัติและติดตามคำสั่งซื้อ</h1>
          <p className="text-sm text-[#575A56]">
            อัปเดตสถานะการจัดส่งแบบเรียลไทม์จากระบบ WildTrail Outdoor
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveView('catalog')}
          className="min-h-[40px] px-4 py-2 border border-[#E4E2DC] bg-white rounded-lg text-sm font-medium text-[#141815] hover:bg-[#F3F1EC] self-start sm:self-auto"
        >
          เลือกซื้อสินค้าเพิ่ม
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-[#8A8D87] mx-auto" />
          <h2 className="text-base font-semibold text-[#141815]">ยังไม่มีประวัติคำสั่งซื้อ</h2>
          <p className="text-sm text-[#575A56]">
            เมื่อคุณสั่งซื้ออุปกรณ์ รายการและสถานะการขนส่งจะแสดงที่นี่ทันที
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isExpanded = expandedId === order.id;
            const currentStepIdx = TIMELINE_STEPS.indexOf(order.status);
            const isCancelled = order.status === 'cancelled';

            return (
              <div
                key={order.id}
                className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  {/* Top Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#575A56]">
                        <span className="font-mono font-semibold text-[#141815]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(order.createdAtMillis).toLocaleString('th-TH', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                      </div>
                      <p className="text-sm font-medium text-[#141815]">
                        {order.itemsSummary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-left sm:text-right">
                        <p className="text-xs text-[#575A56]">
                          สถานะ:{' '}
                          <span
                            className={`font-semibold ${
                              isCancelled ? 'text-[#C85A32]' : 'text-[#1B4332]'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </p>
                        <p className="text-base font-bold font-mono tabular-nums text-[#141815]">
                          ฿{order.totalAmount.toLocaleString()}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void toggleExpand(order)}
                        aria-label="ดูรายละเอียดคำสั่งซื้อ"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#E4E2DC] rounded-lg hover:bg-[#F3F1EC]"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Visual 5-Stage Tracking Stepper */}
                  {isCancelled ? (
                    <div className="p-3 rounded-lg bg-[#FDF2EE] border border-[#F3C8B8] flex items-center gap-2 text-xs text-[#9C3B19]">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>คำสั่งซื้อนี้ถูกยกเลิกแล้ว</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-1.5 pt-2">
                      {TIMELINE_STEPS.map((step, idx) => {
                        const completed = currentStepIdx >= idx;
                        const active = currentStepIdx === idx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed ? 'bg-[#1B4332]' : 'bg-[#E4E2DC]'
                              }`}
                            />
                            <div className="flex items-center gap-1">
                              {completed && (
                                <Check className="w-3 h-3 text-[#1B4332] shrink-0 hidden sm:inline" />
                              )}
                              <span
                                className={`text-[11px] leading-tight truncate ${
                                  active
                                    ? 'font-semibold text-[#1B4332]'
                                    : completed
                                    ? 'text-[#141815]'
                                    : 'text-[#8A8D87]'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[step]}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {order.trackingNumber && (
                    <div className="p-3 rounded-lg bg-[#F3F7F4] border border-[#DCE7DF] flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 text-[#1B4332]">
                        <Truck className="w-4 h-4 shrink-0" />
                        <span>เลขพัสดุจัดส่ง:</span>
                        <span className="font-mono font-semibold text-[#141815]">
                          {order.trackingNumber}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanded Line Items & Shipping Details */}
                {isExpanded && (
                  <div className="px-5 py-4 bg-[#F8F7F4] border-t border-[#E4E2DC] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-semibold text-[#141815]">ข้อมูลผู้รับและการจัดส่ง</p>
                        <p className="text-[#575A56]">
                          {order.customerName} ({order.customerPhone})
                        </p>
                        <p className="text-[#575A56] leading-relaxed">{order.shippingAddress}</p>
                      </div>
                      <div className="space-y-1 sm:text-right font-mono tabular-nums">
                        <p className="text-[#575A56]">
                          ค่าสินค้า: ฿{order.subtotal.toLocaleString()}
                        </p>
                        <p className="text-[#575A56]">
                          ค่าจัดส่ง: {order.shippingFee === 0 ? 'ฟรี' : `฿${order.shippingFee.toLocaleString()}`}
                        </p>
                        <p className="text-sm font-bold text-[#141815]">
                          รวมทั้งสิ้น: ฿{order.totalAmount.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#141815]">รายการสินค้า</p>
                      {loadingItemsId === order.id ? (
                        <p className="text-xs text-[#575A56]">กำลังโหลดรายการ...</p>
                      ) : (
                        <div className="divide-y divide-[#E4E2DC] bg-white border border-[#E4E2DC] rounded-lg">
                          {(itemsMap[order.id] || []).map((item, idx) => (
                            <div
                              key={item.id || idx}
                              className="p-3 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-9 rounded object-cover bg-[#F3F1EC] shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-[#141815] truncate">{item.name}</p>
                                  <p className="text-[#575A56]">
                                    {item.variant} · จำนวน {item.quantity}
                                  </p>
                                </div>
                              </div>
                              <span className="font-mono tabular-nums font-semibold text-[#141815] shrink-0">
                                ฿{item.lineTotal.toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {order.status === 'pending' && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => void handleCancel(order.id)}
                          className="min-h-[40px] px-4 py-2 border border-[#E4E2DC] bg-white hover:border-[#C85A32] hover:text-[#C85A32] text-xs font-medium rounded-lg transition-colors"
                        >
                          {cancellingId === order.id ? 'กำลังยกเลิก...' : 'ยกเลิกคำสั่งซื้อ'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
