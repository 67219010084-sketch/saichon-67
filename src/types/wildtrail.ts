export type ProductCategory =
  | 'tents'
  | 'backpacks'
  | 'climbing'
  | 'footwear'
  | 'cookware'
  | 'lighting';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type UserRole = 'customer' | 'staff' | 'admin';

export type PaymentMethod = 'promptpay' | 'transfer' | 'cod';

export type NotificationType = 'order' | 'promo' | 'system';

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  tents: 'เต็นท์และที่พัก',
  backpacks: 'เป้เดินป่า',
  climbing: 'อุปกรณ์ปีนเขา',
  footwear: 'รองเท้าเดินป่า',
  cookware: 'ครัวแคมป์ปิ้ง',
  lighting: 'ไฟส่องสว่าง',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'รอตรวจสอบ',
  confirmed: 'ยืนยันคำสั่งซื้อ',
  packing: 'กำลังแพ็กสินค้า',
  shipped: 'จัดส่งแล้ว',
  delivered: 'ได้รับสินค้าแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  promptpay: 'พร้อมเพย์ QR',
  transfer: 'โอนผ่านธนาคาร',
  cod: 'เก็บเงินปลายทาง (COD)',
};

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SKU_PATTERN: /^[A-Z0-9-]+$/,
  ORDER_NUMBER_PATTERN: /^WT-[0-9]{4,10}$/,
  ORDER_MONTH_PATTERN: /^[0-9]{4}-[0-9]{2}$/,
  PRODUCT_NAME_MAX: 140,
  PRODUCT_SKU_MAX: 40,
  PRODUCT_SPECS_MAX: 300,
  PRODUCT_DESC_MAX: 2000,
  PRODUCT_VARIANTS_MAX: 8,
  VARIANT_LEN_MAX: 60,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 160,
  PHONE_MAX: 30,
  ADDRESS_MAX: 400,
  SHIPPING_ADDRESS_MAX: 500,
  ITEMS_SUMMARY_MAX: 400,
  TRACKING_MAX: 80,
  NOTIF_TITLE_MAX: 120,
  NOTIF_MSG_MAX: 400,
} as const;

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  compareAtPrice?: number;
  stock: number;
  weightGrams?: number;
  specs?: string;
  description: string;
  imageUrl: string;
  variants: string[];
  featured: boolean;
  active: boolean;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  role: UserRole;
  emailVerified: boolean;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface StaffRole {
  uid: string;
  email: string;
  displayName: string;
  role: 'staff' | 'admin';
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageUsers: boolean;
  canViewReports: boolean;
  assignedBy: string;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface CartItem {
  id: string; // productId + sanitized variant key
  productId: string;
  name: string;
  category: ProductCategory;
  imageUrl: string;
  price: number;
  variant: string;
  quantity: number;
  updatedAtMillis: number;
}

export interface OrderItem {
  id?: string;
  orderId: string;
  productId: string;
  name: string;
  category: string;
  imageUrl: string;
  variant: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  itemsCount: number;
  itemsSummary: string;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  status: OrderStatus;
  trackingNumber?: string;
  orderMonth: string;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  targetRole: 'customer' | 'staff';
  title: string;
  message: string;
  type: NotificationType;
  orderId?: string;
  read: boolean;
  createdAtMillis: number;
}
