import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Shield,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATALOG_IMAGES } from '../data/seedCatalog';
import {
  deleteProduct,
  fetchOrderItems,
  ProductInput,
  saveProduct,
  updateOrderFulfillment,
  updateUserRoleAndPermissions,
} from '../services/firestoreService';
import {
  CATEGORY_LABELS,
  Order,
  OrderItem,
  OrderStatus,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  Product,
  ProductCategory,
  UserProfile,
} from '../types/wildtrail';

type AdminTab = 'reports' | 'products' | 'orders' | 'users';

function getRecentMonths(count: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    result.push(`${yyyy}-${mm}`);
  }
  return result;
}

function formatMonthThai(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
}

export const AdminDashboard: React.FC = () => {
  const {
    firebaseUser,
    isAdmin,
    isStaff,
    permissions,
    allProducts,
    allOrders,
    allUsers,
    allStaffRoles,
    runSeedCatalog,
    showToast,
  } = useStore();

  const defaultTab: AdminTab = permissions.canViewReports
    ? 'reports'
    : permissions.canManageOrders
    ? 'orders'
    : permissions.canManageProducts
    ? 'products'
    : 'users';

  const [activeTab, setActiveTab] = useState<AdminTab>(defaultTab);

  // Reports State
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);

  // Products State
  const [prodSearch, setProdSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState<ProductInput>({
    name: '',
    sku: '',
    category: 'tents',
    price: 0,
    compareAtPrice: undefined,
    stock: 10,
    weightGrams: 500,
    specs: '',
    description: '',
    imageUrl: CATALOG_IMAGES[0].url,
    variants: ['Standard'],
    featured: false,
    active: true,
  });
  const [variantsText, setVariantsText] = useState('Standard');
  const [savingProduct, setSavingProduct] = useState(false);

  // Orders State
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<OrderItem[]>([]);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('confirmed');
  const [trackingInput, setTrackingInput] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(false);

  // Users & Staff RBAC State
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [roleDraft, setRoleDraft] = useState<'customer' | 'staff' | 'admin'>('customer');
  const [permDraft, setPermDraft] = useState({
    canManageProducts: false,
    canManageOrders: true,
    canManageUsers: false,
    canViewReports: true,
  });
  const [savingRole, setSavingRole] = useState(false);

  // Monthly Sales Analytics (Real-time from allOrders)
  const monthOptions = useMemo(() => {
    const set = new Set<string>(getRecentMonths(6));
    allOrders.forEach((o) => {
      if (o.orderMonth) set.add(o.orderMonth);
    });
    return Array.from(set).sort().reverse();
  }, [allOrders]);

  const monthlyStats = useMemo(() => {
    const nonCancelled = allOrders.filter((o) => o.status !== 'cancelled');
    const monthOrders =
      selectedMonth === 'all'
        ? allOrders
        : allOrders.filter((o) => o.orderMonth === selectedMonth);
    const validMonthOrders = monthOrders.filter((o) => o.status !== 'cancelled');

    const totalRevenue = validMonthOrders.reduce((s, o) => s + o.totalAmount, 0);
    const orderCount = validMonthOrders.length;
    const avgOrderValue = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;
    const lowStockCount = allProducts.filter((p) => p.active && p.stock <= 5).length;

    const chartMonths = getRecentMonths(6).map((ym) => {
      const mOrders = nonCancelled.filter((o) => o.orderMonth === ym);
      return {
        month: ym,
        label: formatMonthThai(ym),
        revenue: mOrders.reduce((s, o) => s + o.totalAmount, 0),
        count: mOrders.length,
      };
    });
    const maxRevenue = Math.max(1000, ...chartMonths.map((c) => c.revenue));

    return {
      monthOrders,
      totalRevenue,
      orderCount,
      avgOrderValue,
      lowStockCount,
      chartMonths,
      maxRevenue,
    };
  }, [allOrders, allProducts, selectedMonth]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return allProducts.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [allProducts, prodSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return allOrders.filter((o) => {
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [allOrders, orderStatusFilter, orderSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter(
      (u) =>
        !q ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

  if (!isStaff) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <Shield className="w-10 h-10 text-[#C85A32] mx-auto" />
        <h1 className="text-xl font-bold text-[#141815]">เฉพาะเจ้าหน้าที่และผู้ดูแลระบบ</h1>
        <p className="text-sm text-[#575A56]">
          บัญชีของคุณยังไม่ได้รับสิทธิ์เข้าถึงระบบจัดการ WildTrail Outdoor
        </p>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode; allowed: boolean }[] = [
    {
      id: 'reports',
      label: 'รายงานยอดขายรายเดือน',
      icon: <BarChart3 className="w-4 h-4" />,
      allowed: permissions.canViewReports,
    },
    {
      id: 'orders',
      label: 'จัดการคำสั่งซื้อ',
      icon: <ShoppingCart className="w-4 h-4" />,
      allowed: permissions.canManageOrders,
    },
    {
      id: 'products',
      label: 'จัดการสินค้า',
      icon: <Package className="w-4 h-4" />,
      allowed: permissions.canManageProducts,
    },
    {
      id: 'users',
      label: 'ผู้ใช้และสิทธิ์เจ้าหน้าที่',
      icon: <Users className="w-4 h-4" />,
      allowed: permissions.canManageUsers || isAdmin,
    },
  ];

  const handleExportCsv = () => {
    const headers = [
      'OrderNumber',
      'Month',
      'Date',
      'Customer',
      'Email',
      'PaymentMethod',
      'Status',
      'TotalTHB',
    ];
    const rows = monthlyStats.monthOrders.map((o) => [
      o.orderNumber,
      o.orderMonth,
      new Date(o.createdAtMillis).toISOString(),
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerEmail,
      o.paymentMethod,
      o.status,
      String(o.totalAmount),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wildtrail-sales-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      sku: `WT-${Math.floor(100 + Math.random() * 900)}`,
      category: 'tents',
      price: 1990,
      compareAtPrice: undefined,
      stock: 15,
      weightGrams: 650,
      specs: '',
      description: '',
      imageUrl: CATALOG_IMAGES[0].url,
      variants: ['Standard'],
      featured: false,
      active: true,
    });
    setVariantsText('Standard');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProductForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      stock: p.stock,
      weightGrams: p.weightGrams,
      specs: p.specs || '',
      description: p.description,
      imageUrl: p.imageUrl,
      variants: p.variants,
      featured: p.featured,
      active: p.active,
    });
    setVariantsText(p.variants.join(', '));
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const variants = variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      await saveProduct(
        { ...productForm, variants },
        editingProduct?.createdAtMillis
      );
      showToast(editingProduct ? 'อัปเดตสินค้าเรียบร้อยแล้ว' : 'เพิ่มสินค้าใหม่เรียบร้อยแล้ว', 'success');
      setProductModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกสินค้าได้', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    try {
      await deleteProduct(p.id);
      showToast(`ลบสินค้า "${p.name}" แล้ว`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้', 'error');
    }
  };

  const openOrderModal = async (order: Order) => {
    setSelectedOrder(order);
    setNextStatus(order.status);
    setTrackingInput(order.trackingNumber || '');
    const items = await fetchOrderItems(order.id);
    setSelectedOrderItems(items);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingOrder(true);
    try {
      await updateOrderFulfillment(selectedOrder, nextStatus, trackingInput);
      showToast(`อัปเดตคำสั่งซื้อ ${selectedOrder.orderNumber} เรียบร้อยแล้ว`, 'success');
      setSelectedOrder(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะได้', 'error');
    } finally {
      setUpdatingOrder(false);
    }
  };

  const openRoleEditor = (u: UserProfile) => {
    const staffDoc = allStaffRoles.find((s) => s.uid === u.uid);
    setEditingUser(u);
    setRoleDraft(u.role);
    setPermDraft({
      canManageProducts: staffDoc?.canManageProducts ?? false,
      canManageOrders: staffDoc?.canManageOrders ?? true,
      canManageUsers: staffDoc?.canManageUsers ?? false,
      canViewReports: staffDoc?.canViewReports ?? true,
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !firebaseUser) return;
    setSavingRole(true);
    try {
      const existingStaff = allStaffRoles.find((s) => s.uid === editingUser.uid);
      await updateUserRoleAndPermissions({
        targetUser: editingUser,
        role: roleDraft,
        permissions: permDraft,
        adminUid: firebaseUser.uid,
        existingStaffCreatedAt: existingStaff?.createdAtMillis,
      });
      showToast(`อัปเดตสิทธิ์ของ ${editingUser.displayName} แล้ว`, 'success');
      setEditingUser(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสิทธิ์ได้', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar Navigation (Desktop) + Horizontal Tabs (Mobile) */}
        <aside className="lg:w-64 shrink-0 space-y-2">
          <div className="px-1 pb-2 border-b border-[#E4E2DC] lg:border-b-0">
            <p className="text-xs text-[#575A56]">Admin Console</p>
            <h1 className="text-lg font-bold text-[#141815]">ระบบจัดการ WildTrail</h1>
          </div>

          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1">
            {tabs
              .filter((t) => t.allowed)
              .map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#1B4332] text-white'
                        : 'bg-white border border-[#E4E2DC] text-[#575A56] hover:text-[#141815] hover:bg-[#F3F1EC]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
          </div>
        </aside>

        {/* Main Admin Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* TAB 1: MONTHLY SALES REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#141815]">รายงานยอดขายรายเดือน</h2>
                  <p className="text-xs sm:text-sm text-[#575A56]">
                    คำนวณแบบเรียลไทม์จากคำสั่งซื้อทั้งหมดในฐานข้อมูล
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    aria-label="เลือกเดือน"
                    className="min-h-[40px] px-3 py-2 bg-white border border-[#E4E2DC] rounded-lg text-sm font-mono focus:outline-none focus:border-[#1B4332]"
                  >
                    <option value="all">ทุกเดือนรวมกัน</option>
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {m} ({formatMonthThai(m)})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="min-h-[40px] px-4 py-2 bg-white border border-[#E4E2DC] hover:bg-[#F3F1EC] rounded-lg text-xs sm:text-sm font-medium text-[#141815] inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#1B4332]" />
                    <span>Download CSV</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
                  <p className="text-xs text-[#575A56]">ยอดขายสุทธิ</p>
                  <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#141815]">
                    ฿{monthlyStats.totalRevenue.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
                  <p className="text-xs text-[#575A56]">คำสั่งซื้อที่ใช้งานได้</p>
                  <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#1B4332]">
                    {monthlyStats.orderCount.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
                  <p className="text-xs text-[#575A56]">ยอดเฉลี่ยต่อบิล</p>
                  <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#141815]">
                    ฿{monthlyStats.avgOrderValue.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
                  <p className="text-xs text-[#575A56]">สินค้าใกล้หมด (≤5)</p>
                  <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#C85A32]">
                    {monthlyStats.lowStockCount}
                  </p>
                </div>
              </div>

              {/* 6-Month Revenue Bar Chart */}
              <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#141815]">
                    กราฟเปรียบเทียบยอดขาย 6 เดือนล่าสุด
                  </h3>
                  <span className="text-xs text-[#575A56]">คลิกแท่งกราฟเพื่อดูข้อมูลเดือนนั้น</span>
                </div>

                <div className="grid grid-cols-6 gap-3 items-end h-52 pt-6 pb-2">
                  {monthlyStats.chartMonths.map((item) => {
                    const heightPct = Math.max(
                      6,
                      Math.round((item.revenue / monthlyStats.maxRevenue) * 100)
                    );
                    const isSelected = selectedMonth === item.month;
                    return (
                      <button
                        key={item.month}
                        type="button"
                        onClick={() => setSelectedMonth(item.month)}
                        className="h-full flex flex-col items-center justify-end gap-2 group focus-visible:outline-2 focus-visible:outline-[#1B4332]"
                      >
                        <span className="text-[11px] font-mono tabular-nums text-[#575A56] truncate max-w-full">
                          ฿{item.revenue > 0 ? (item.revenue / 1000).toFixed(1) + 'k' : '0'}
                        </span>
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full max-w-[44px] rounded-t-md transition-colors ${
                              isSelected
                                ? 'bg-[#C85A32]'
                                : 'bg-[#1B4332]/85 group-hover:bg-[#1B4332]'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-xs font-mono ${
                            isSelected ? 'font-bold text-[#C85A32]' : 'text-[#575A56]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Monthly Orders Table */}
              <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E4E2DC] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#141815]">
                    รายการคำสั่งซื้อในช่วงที่เลือก ({monthlyStats.monthOrders.length})
                  </h3>
                </div>
                {monthlyStats.monthOrders.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#575A56]">
                    ยังไม่มีคำสั่งซื้อในช่วงเวลาที่เลือก
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E2DC] bg-[#F8F7F4] text-xs text-[#575A56]">
                          <th className="py-2.5 px-4 font-medium">เลขที่บิล</th>
                          <th className="py-2.5 px-4 font-medium">ลูกค้า</th>
                          <th className="py-2.5 px-4 font-medium">สถานะ</th>
                          <th className="py-2.5 px-4 font-medium text-right">ยอดสุทธิ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E2DC]">
                        {monthlyStats.monthOrders.slice(0, 20).map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#F8F7F4]">
                            <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#141815]">
                              {ord.orderNumber}
                            </td>
                            <td className="py-2.5 px-4 text-[#141815]">{ord.customerName}</td>
                            <td className="py-2.5 px-4 text-xs text-[#575A56]">
                              {ORDER_STATUS_LABELS[ord.status]}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-[#141815]">
                              ฿{ord.totalAmount.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS MANAGEMENT */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#141815]">จัดการสินค้าในคลัง</h2>
                  <p className="text-xs sm:text-sm text-[#575A56]">
                    เพิ่ม แก้ไข ปรับสต็อก และเปิด/ปิดการแสดงผลสินค้าแบบเรียลไทม์
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void runSeedCatalog()}
                    className="min-h-[40px] px-3.5 py-2 border border-[#E4E2DC] bg-white hover:bg-[#F3F1EC] rounded-lg text-xs font-medium text-[#141815] whitespace-nowrap"
                  >
                    นำเข้าสินค้าตัวอย่าง
                  </button>
                  <button
                    type="button"
                    onClick={openCreateProduct}
                    className="min-h-[40px] px-4 py-2 bg-[#1B4332] hover:bg-[#143326] text-white rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มสินค้าใหม่</span>
                  </button>
                </div>
              </div>

              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-[#8A8D87] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="ค้นหาชื่อสินค้า หรือ SKU..."
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-white border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
                {filteredProducts.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm text-[#575A56]">ยังไม่มีสินค้าในฐานข้อมูล</p>
                    <button
                      type="button"
                      onClick={() => void runSeedCatalog()}
                      className="min-h-[40px] px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg"
                    >
                      เพิ่มสินค้าตัวอย่าง 60 รายการทันที
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E2DC] bg-[#F8F7F4] text-xs text-[#575A56]">
                          <th className="py-3 px-4 font-medium">สินค้า</th>
                          <th className="py-3 px-4 font-medium">หมวดหมู่</th>
                          <th className="py-3 px-4 font-medium text-right">ราคา</th>
                          <th className="py-3 px-4 font-medium text-right">สต็อก</th>
                          <th className="py-3 px-4 font-medium">สถานะ</th>
                          <th className="py-3 px-4 font-medium text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E2DC]">
                        {filteredProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-[#F8F7F4]">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-9 rounded object-cover bg-[#F3F1EC] shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-[#141815] truncate max-w-[240px]">
                                    {p.name}
                                  </p>
                                  <p className="text-xs font-mono text-[#8A8D87]">{p.sku}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#575A56] whitespace-nowrap">
                              {CATEGORY_LABELS[p.category]}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                              ฿{p.price.toLocaleString()}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums font-medium ${
                                p.stock <= 5 ? 'text-[#C85A32]' : 'text-[#141815]'
                              }`}
                            >
                              {p.stock}
                            </td>
                            <td className="py-3 px-4 text-xs whitespace-nowrap">
                              <span
                                className={
                                  p.active
                                    ? 'text-[#1B4332] font-medium'
                                    : 'text-[#8A8D87]'
                                }
                              >
                                {p.active ? 'เปิดขาย' : 'ซ่อน'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  aria-label={`แก้ไข ${p.name}`}
                                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded hover:bg-[#EAE7DF] text-[#141815]"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProduct(p)}
                                  aria-label={`ลบ ${p.name}`}
                                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded hover:bg-[#FDF2EE] text-[#C85A32]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ORDERS MANAGEMENT */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#141815]">จัดการคำสั่งซื้อและจัดส่ง</h2>
                  <p className="text-xs sm:text-sm text-[#575A56]">
                    อัปเดตสถานะและกรอกเลขพัสดุพร้อมแจ้งเตือนลูกค้าอัตโนมัติ
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['all', 'pending', 'confirmed', 'packing', 'shipped', 'delivered', 'cancelled'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderStatusFilter(st)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                          orderStatusFilter === st
                            ? 'bg-[#1B4332] text-white'
                            : 'bg-white border border-[#E4E2DC] text-[#575A56] hover:text-[#141815]'
                        }`}
                      >
                        {st === 'all' ? 'ทั้งหมด' : ORDER_STATUS_LABELS[st]}
                      </button>
                    )
                  )}
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-[#8A8D87] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ค้นหาเลขบิล หรือ ชื่อลูกค้า..."
                    className="w-full min-h-[40px] pl-9 pr-3 bg-white border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
                {filteredOrders.length === 0 ? (
                  <p className="p-10 text-center text-sm text-[#575A56]">
                    ไม่พบคำสั่งซื้อในหมวดหมู่นี้
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E2DC] bg-[#F8F7F4] text-xs text-[#575A56]">
                          <th className="py-3 px-4 font-medium">คำสั่งซื้อ</th>
                          <th className="py-3 px-4 font-medium">ลูกค้า</th>
                          <th className="py-3 px-4 font-medium">ชำระเงิน</th>
                          <th className="py-3 px-4 font-medium">สถานะ</th>
                          <th className="py-3 px-4 font-medium text-right">ยอดสุทธิ</th>
                          <th className="py-3 px-4 font-medium text-right">ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E2DC]">
                        {filteredOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#F8F7F4]">
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs font-semibold text-[#141815]">
                                {ord.orderNumber}
                              </p>
                              <p className="text-xs text-[#8A8D87] tabular-nums">
                                {new Date(ord.createdAtMillis).toLocaleDateString('th-TH')}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#141815]">{ord.customerName}</p>
                              <p className="text-xs text-[#575A56] truncate max-w-[200px]">
                                {ord.itemsSummary}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#575A56] whitespace-nowrap">
                              {PAYMENT_METHOD_LABELS[ord.paymentMethod]}
                            </td>
                            <td className="py-3 px-4 text-xs whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  ord.status === 'cancelled'
                                    ? 'text-[#C85A32]'
                                    : 'text-[#1B4332]'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[ord.status]}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                              ฿{ord.totalAmount.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => void openOrderModal(ord)}
                                className="min-h-[36px] px-3 py-1.5 border border-[#E4E2DC] bg-white hover:border-[#1B4332] rounded-lg text-xs font-medium text-[#141815]"
                              >
                                จัดการ
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: USERS & STAFF PERMISSIONS */}
          {activeTab === 'users' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#141815]">
                    จัดการผู้ใช้และสิทธิ์เจ้าหน้าที่ (RBAC)
                  </h2>
                  <p className="text-xs sm:text-sm text-[#575A56]">
                    กำหนดบทบาทลูกค้า เจ้าหน้าที่ หรือผู้ดูแลระบบ พร้อมสิทธิ์เฉพาะด้าน
                  </p>
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-[#8A8D87] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ หรือ อีเมล..."
                    className="w-full min-h-[40px] pl-9 pr-3 bg-white border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
                {filteredUsers.length === 0 ? (
                  <p className="p-10 text-center text-sm text-[#575A56]">
                    ยังไม่มีข้อมูลสมาชิกในระบบ
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E2DC] bg-[#F8F7F4] text-xs text-[#575A56]">
                          <th className="py-3 px-4 font-medium">สมาชิก</th>
                          <th className="py-3 px-4 font-medium">ยืนยันอีเมล</th>
                          <th className="py-3 px-4 font-medium">บทบาท</th>
                          <th className="py-3 px-4 font-medium">สิทธิ์เจ้าหน้าที่</th>
                          <th className="py-3 px-4 font-medium text-right">กำหนดสิทธิ์</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E2DC]">
                        {filteredUsers.map((u) => {
                          const staffInfo = allStaffRoles.find((s) => s.uid === u.uid);
                          const permList = [
                            staffInfo?.canManageProducts && 'สินค้า',
                            staffInfo?.canManageOrders && 'คำสั่งซื้อ',
                            staffInfo?.canManageUsers && 'ผู้ใช้',
                            staffInfo?.canViewReports && 'รายงาน',
                          ].filter(Boolean);

                          return (
                            <tr key={u.uid} className="hover:bg-[#F8F7F4]">
                              <td className="py-3 px-4">
                                <p className="font-medium text-[#141815]">{u.displayName}</p>
                                <p className="text-xs font-mono text-[#575A56]">{u.email}</p>
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <span
                                  className={
                                    u.emailVerified
                                      ? 'text-[#1B4332] font-medium'
                                      : 'text-[#C85A32]'
                                  }
                                >
                                  {u.emailVerified ? 'ยืนยันแล้ว' : 'รอยืนยัน'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold">
                                {u.role === 'admin'
                                  ? 'ผู้ดูแลระบบ (Admin)'
                                  : u.role === 'staff'
                                  ? 'เจ้าหน้าที่ (Staff)'
                                  : 'สมาชิก'}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#575A56]">
                                {u.role === 'admin'
                                  ? 'ทุกสิทธิ์เต็มระบบ'
                                  : permList.length > 0
                                  ? permList.join(' · ')
                                  : '—'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {isAdmin ? (
                                  <button
                                    type="button"
                                    onClick={() => openRoleEditor(u)}
                                    className="min-h-[36px] px-3 py-1.5 border border-[#E4E2DC] bg-white hover:border-[#1B4332] rounded-lg text-xs font-medium text-[#141815]"
                                  >
                                    แก้ไขสิทธิ์
                                  </button>
                                ) : (
                                  <span className="text-xs text-[#8A8D87]">เฉพาะ Admin</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Product Create / Edit Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-2xl rounded-xl border border-[#E4E2DC] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#141815]">
                {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F3F1EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    ชื่อสินค้า
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={140}
                    value={productForm.name}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, name: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    รหัสสินค้า (SKU)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    หมวดหมู่
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((f) => ({
                        ...f,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="w-full min-h-[40px] px-2.5 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    ราคาขาย (฿)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={500000}
                    value={productForm.price}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, price: Number(e.target.value) }))
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    จำนวนสต็อก
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    value={productForm.stock}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, stock: Number(e.target.value) }))
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141815] mb-1">
                    น้ำหนัก (กรัม)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={productForm.weightGrams ?? 0}
                    onChange={(e) =>
                      setProductForm((f) => ({
                        ...f,
                        weightGrams: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1.5">
                  เลือกรูปภาพสินค้า
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {CATALOG_IMAGES.map((img) => (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setProductForm((f) => ({ ...f, imageUrl: img.url }))}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-2 ${
                        productForm.imageUrl === img.url
                          ? 'border-[#1B4332] bg-[#F3F7F4] font-medium'
                          : 'border-[#E4E2DC]'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="w-6 h-5 rounded object-cover"
                      />
                      <span>{img.label}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={productForm.imageUrl}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, imageUrl: e.target.value }))
                  }
                  placeholder="URL รูปภาพสินค้า"
                  className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  ตัวเลือกสินค้า (คั่นด้วยเครื่องหมายจุลภาค ,)
                </label>
                <input
                  type="text"
                  value={variantsText}
                  onChange={(e) => setVariantsText(e.target.value)}
                  placeholder="เช่น Olive, Charcoal"
                  className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  สเปกย่อ
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={productForm.specs || ''}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, specs: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  รายละเอียดสินค้า
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.active}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, active: e.target.checked }))
                    }
                    className="accent-[#1B4332]"
                  />
                  <span>เปิดจำหน่ายบนหน้าร้าน</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.featured}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, featured: e.target.checked }))
                    }
                    className="accent-[#1B4332]"
                  />
                  <span>แสดงในสินค้าแนะนำ</span>
                </label>
              </div>

              <div className="pt-3 border-t border-[#E4E2DC] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-[#E4E2DC] rounded-lg text-sm font-medium"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="min-h-[44px] px-5 py-2 bg-[#1B4332] text-white rounded-lg text-sm font-medium"
                >
                  {savingProduct ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Fulfillment Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-lg rounded-xl border border-[#E4E2DC] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#141815] font-mono">
                จัดการคำสั่งซื้อ {selectedOrder.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F3F1EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateOrder} className="p-6 overflow-y-auto space-y-4">
              <div className="p-3.5 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC] text-xs space-y-1">
                <p className="font-semibold text-[#141815]">
                  {selectedOrder.customerName} ({selectedOrder.customerPhone})
                </p>
                <p className="text-[#575A56]">{selectedOrder.shippingAddress}</p>
                <p className="font-mono text-[#1B4332] font-semibold">
                  ยอดรวม ฿{selectedOrder.totalAmount.toLocaleString()} ·{' '}
                  {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#141815]">รายการสินค้า</p>
                <div className="divide-y divide-[#E4E2DC] border border-[#E4E2DC] rounded-lg text-xs">
                  {selectedOrderItems.map((it, idx) => (
                    <div key={it.id || idx} className="p-2.5 flex justify-between gap-2">
                      <span>
                        {it.name} ({it.variant}) × {it.quantity}
                      </span>
                      <span className="font-mono tabular-nums font-medium">
                        ฿{it.lineTotal.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  อัปเดตสถานะคำสั่งซื้อ
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className="w-full min-h-[44px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                >
                  {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  เลขพัสดุจัดส่ง (ถ้ามี)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  placeholder="เช่น TH0123456789A"
                  className="w-full min-h-[44px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm font-mono"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="min-h-[44px] px-4 py-2 border border-[#E4E2DC] rounded-lg text-sm font-medium"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={updatingOrder}
                  className="min-h-[44px] px-5 py-2 bg-[#1B4332] text-white rounded-lg text-sm font-medium"
                >
                  {updatingOrder ? 'กำลังบันทึก...' : 'บันทึกและแจ้งเตือนลูกค้า'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Role & Staff Permission Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-xl border border-[#E4E2DC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#141815]">
                กำหนดสิทธิ์เจ้าหน้าที่
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F3F1EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="p-6 space-y-4">
              <div className="text-sm">
                <p className="font-semibold text-[#141815]">{editingUser.displayName}</p>
                <p className="text-xs font-mono text-[#575A56]">{editingUser.email}</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141815] mb-1">
                  ระดับบทบาท (Role)
                </label>
                <select
                  value={roleDraft}
                  onChange={(e) =>
                    setRoleDraft(e.target.value as 'customer' | 'staff' | 'admin')
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-[#E4E2DC] rounded-lg text-sm"
                >
                  <option value="customer">สมาชิกทั่วไป (Customer)</option>
                  <option value="staff">เจ้าหน้าที่ (Staff)</option>
                  <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                </select>
              </div>

              {roleDraft === 'staff' && (
                <div className="space-y-2.5 p-3.5 bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg">
                  <p className="text-xs font-semibold text-[#141815]">สิทธิ์การทำงานย่อย</p>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permDraft.canManageProducts}
                      onChange={(e) =>
                        setPermDraft((p) => ({ ...p, canManageProducts: e.target.checked }))
                      }
                      className="accent-[#1B4332]"
                    />
                    <span>จัดการสินค้าและสต็อก</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permDraft.canManageOrders}
                      onChange={(e) =>
                        setPermDraft((p) => ({ ...p, canManageOrders: e.target.checked }))
                      }
                      className="accent-[#1B4332]"
                    />
                    <span>จัดการคำสั่งซื้อและเลขพัสดุ</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permDraft.canViewReports}
                      onChange={(e) =>
                        setPermDraft((p) => ({ ...p, canViewReports: e.target.checked }))
                      }
                      className="accent-[#1B4332]"
                    />
                    <span>ดูรายงานยอดขายรายเดือน</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permDraft.canManageUsers}
                      onChange={(e) =>
                        setPermDraft((p) => ({ ...p, canManageUsers: e.target.checked }))
                      }
                      className="accent-[#1B4332]"
                    />
                    <span>ดูรายชื่อสมาชิก</span>
                  </label>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="min-h-[44px] px-4 py-2 border border-[#E4E2DC] rounded-lg text-sm font-medium"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="min-h-[44px] px-5 py-2 bg-[#1B4332] text-white rounded-lg text-sm font-medium"
                >
                  {savingRole ? 'กำลังบันทึก...' : 'บันทึกสิทธิ์'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
