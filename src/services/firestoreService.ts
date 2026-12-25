import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { SEED_PRODUCTS } from '../data/seedCatalog';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  CartItem,
  Order,
  OrderItem,
  OrderStatus,
  ORDER_STATUS_LABELS,
  PaymentMethod,
  Product,
  ProductCategory,
  StaffRole,
  UserProfile,
} from '../types/wildtrail';

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clamp(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val) {
    const s = (val as { seconds?: number }).seconds;
    if (typeof s === 'number') return s * 1000;
  }
  return Date.now();
}

function mapProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    name: String(data.name ?? ''),
    sku: String(data.sku ?? ''),
    category: (data.category as ProductCategory) ?? 'tents',
    price: Number(data.price ?? 0),
    compareAtPrice:
      typeof data.compareAtPrice === 'number' ? data.compareAtPrice : undefined,
    stock: Number(data.stock ?? 0),
    weightGrams:
      typeof data.weightGrams === 'number' ? data.weightGrams : undefined,
    specs: typeof data.specs === 'string' ? data.specs : undefined,
    description: String(data.description ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    variants: Array.isArray(data.variants)
      ? data.variants.map((v) => String(v))
      : [],
    featured: Boolean(data.featured),
    active: Boolean(data.active),
    createdAtMillis: tsToMillis(data.createdAt),
    updatedAtMillis: tsToMillis(data.updatedAt),
  };
}

function mapUser(id: string, data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid ?? id),
    displayName: String(data.displayName ?? ''),
    email: String(data.email ?? ''),
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    defaultAddress:
      typeof data.defaultAddress === 'string' ? data.defaultAddress : undefined,
    role: (data.role as UserProfile['role']) ?? 'customer',
    emailVerified: Boolean(data.emailVerified),
    createdAtMillis: tsToMillis(data.createdAt),
    updatedAtMillis: tsToMillis(data.updatedAt),
  };
}

function mapStaffRole(id: string, data: Record<string, unknown>): StaffRole {
  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    role: (data.role as 'staff' | 'admin') ?? 'staff',
    canManageProducts: Boolean(data.canManageProducts),
    canManageOrders: Boolean(data.canManageOrders),
    canManageUsers: Boolean(data.canManageUsers),
    canViewReports: Boolean(data.canViewReports),
    assignedBy: String(data.assignedBy ?? ''),
    createdAtMillis: tsToMillis(data.createdAt),
    updatedAtMillis: tsToMillis(data.updatedAt),
  };
}

function mapOrder(id: string, data: Record<string, unknown>): Order {
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    userId: String(data.userId ?? ''),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    shippingAddress: String(data.shippingAddress ?? ''),
    paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'promptpay',
    itemsCount: Number(data.itemsCount ?? 1),
    itemsSummary: String(data.itemsSummary ?? ''),
    subtotal: Number(data.subtotal ?? 0),
    shippingFee: Number(data.shippingFee ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    status: (data.status as OrderStatus) ?? 'pending',
    trackingNumber:
      typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined,
    orderMonth: String(data.orderMonth ?? ''),
    createdAtMillis: tsToMillis(data.createdAt),
    updatedAtMillis: tsToMillis(data.updatedAt),
  };
}

function mapNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    userId: String(data.userId ?? ''),
    targetRole: (data.targetRole as 'customer' | 'staff') ?? 'customer',
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    type: (data.type as AppNotification['type']) ?? 'order',
    orderId: typeof data.orderId === 'string' ? data.orderId : undefined,
    read: Boolean(data.read),
    createdAtMillis: tsToMillis(data.createdAt),
  };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export function subscribePublicProducts(
  onData: (products: Product[]) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('active', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapProduct(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllProducts(
  onData: (products: Product[]) => void
): Unsubscribe {
  const path = 'products';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapProduct(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export interface ProductInput {
  id?: string;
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
}

export async function saveProduct(
  input: ProductInput,
  existingCreatedAtMillis?: number
): Promise<string> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`wt-${input.sku.toLowerCase()}-${Date.now().toString(36)}`);
  const path = `products/${id}`;
  const cleanSku = input.sku
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .slice(0, BLUEPRINT_LIMITS.PRODUCT_SKU_MAX);

  const payload: Record<string, unknown> = {
    name: clamp(input.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
    sku: cleanSku.length >= 2 ? cleanSku : `WT-${Date.now().toString().slice(-6)}`,
    category: input.category,
    price: Math.max(0, Math.min(500000, Number(input.price) || 0)),
    stock: Math.max(0, Math.min(100000, Math.floor(Number(input.stock) || 0))),
    description: clamp(input.description || input.name, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX),
    imageUrl: clamp(input.imageUrl, 500),
    variants: input.variants
      .map((v) => clamp(v, BLUEPRINT_LIMITS.VARIANT_LEN_MAX))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.PRODUCT_VARIANTS_MAX),
    featured: Boolean(input.featured),
    active: Boolean(input.active),
    updatedAt: serverTimestamp(),
  };

  if (typeof input.compareAtPrice === 'number' && input.compareAtPrice > 0) {
    payload.compareAtPrice = Math.min(500000, input.compareAtPrice);
  }
  if (typeof input.weightGrams === 'number' && input.weightGrams >= 0) {
    payload.weightGrams = Math.min(100000, Math.floor(input.weightGrams));
  }
  if (input.specs && input.specs.trim()) {
    payload.specs = clamp(input.specs, BLUEPRINT_LIMITS.PRODUCT_SPECS_MAX);
  }

  try {
    const docRef = doc(db, 'products', id);
    if (existingCreatedAtMillis) {
      payload.createdAt = Timestamp.fromMillis(existingCreatedAtMillis);
      await setDoc(docRef, payload);
    } else {
      payload.createdAt = serverTimestamp();
      await setDoc(docRef, payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const id = sanitizeId(productId);
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialProducts(refreshExisting = false): Promise<number> {
  const path = 'products';
  try {
    const snap = await getDocs(collection(db, path));
    const existingIds = new Set(snap.docs.map((d) => d.id));
    const toCreate = SEED_PRODUCTS.filter((p) => !existingIds.has(p.id));
    const toUpdate = refreshExisting
      ? SEED_PRODUCTS.filter((p) => existingIds.has(p.id))
      : [];

    if (toCreate.length === 0 && toUpdate.length === 0) return 0;

    const batch = writeBatch(db);
    for (const item of toCreate) {
      const ref = doc(db, path, item.id);
      const docData: Record<string, unknown> = {
        name: clamp(item.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
        sku: item.sku,
        category: item.category,
        price: item.price,
        stock: Math.floor(item.stock),
        description: clamp(item.description, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX),
        imageUrl: item.imageUrl,
        variants: item.variants.slice(0, BLUEPRINT_LIMITS.PRODUCT_VARIANTS_MAX),
        featured: item.featured,
        active: item.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.compareAtPrice !== undefined) docData.compareAtPrice = item.compareAtPrice;
      if (item.weightGrams !== undefined) docData.weightGrams = item.weightGrams;
      if (item.specs) docData.specs = clamp(item.specs, BLUEPRINT_LIMITS.PRODUCT_SPECS_MAX);
      batch.set(ref, docData);
    }

    for (const item of toUpdate) {
      const ref = doc(db, path, item.id);
      const updateData: Record<string, unknown> = {
        description: clamp(item.description, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX),
        imageUrl: item.imageUrl,
        variants: item.variants.slice(0, BLUEPRINT_LIMITS.PRODUCT_VARIANTS_MAX),
        updatedAt: serverTimestamp(),
      };
      if (item.weightGrams !== undefined) updateData.weightGrams = item.weightGrams;
      if (item.specs) updateData.specs = clamp(item.specs, BLUEPRINT_LIMITS.PRODUCT_SPECS_MAX);
      batch.update(ref, updateData);
    }

    await batch.commit();
    return toCreate.length + toUpdate.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Users & Staff RBAC
// ---------------------------------------------------------------------------
export async function ensureUserProfile(
  firebaseUser: User,
  overrides?: { displayName?: string; phone?: string }
): Promise<UserProfile> {
  const uid = sanitizeId(firebaseUser.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const isBootAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    if (!snap.exists()) {
      const displayName = clamp(
        overrides?.displayName ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'นักเดินทาง WildTrail',
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
      );
      const email = clamp(firebaseUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);
      const newProfile: Record<string, unknown> = {
        uid,
        displayName,
        email,
        role: isBootAdmin ? 'admin' : 'customer',
        emailVerified: firebaseUser.emailVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (overrides?.phone?.trim()) {
        newProfile.phone = clamp(overrides.phone, BLUEPRINT_LIMITS.PHONE_MAX);
      }
      await setDoc(ref, newProfile);
      return {
        uid,
        displayName,
        email,
        phone: overrides?.phone?.trim() || undefined,
        role: isBootAdmin ? 'admin' : 'customer',
        emailVerified: firebaseUser.emailVerified,
        createdAtMillis: Date.now(),
        updatedAtMillis: Date.now(),
      };
    }

    const existing = mapUser(snap.id, snap.data() as Record<string, unknown>);
    if (existing.emailVerified !== firebaseUser.emailVerified) {
      await updateDoc(ref, {
        emailVerified: firebaseUser.emailVerified,
        updatedAt: serverTimestamp(),
      });
      existing.emailVerified = firebaseUser.emailVerified;
    }
    return existing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeOwnProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUser(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; phone: string; defaultAddress: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clamp(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      phone: clamp(updates.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      defaultAddress: clamp(updates.defaultAddress, BLUEPRINT_LIMITS.ADDRESS_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void
): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => mapUser(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeOwnStaffRole(
  uid: string,
  onData: (role: StaffRole | null) => void
): Unsubscribe {
  const path = `staffRoles/${uid}`;
  return onSnapshot(
    doc(db, 'staffRoles', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapStaffRole(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeAllStaffRoles(
  onData: (roles: StaffRole[]) => void
): Unsubscribe {
  const path = 'staffRoles';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => mapStaffRole(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function updateUserRoleAndPermissions(params: {
  targetUser: UserProfile;
  role: 'customer' | 'staff' | 'admin';
  permissions: {
    canManageProducts: boolean;
    canManageOrders: boolean;
    canManageUsers: boolean;
    canViewReports: boolean;
  };
  adminUid: string;
  existingStaffCreatedAt?: number;
}): Promise<void> {
  const { targetUser, role, permissions, adminUid, existingStaffCreatedAt } = params;
  const path = `staffRoles/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', targetUser.uid);
    batch.update(userRef, {
      role,
      updatedAt: serverTimestamp(),
    });

    const staffRef = doc(db, 'staffRoles', targetUser.uid);
    if (role === 'customer') {
      batch.delete(staffRef);
    } else {
      const isFullAdmin = role === 'admin';
      batch.set(staffRef, {
        uid: targetUser.uid,
        email: clamp(targetUser.email, BLUEPRINT_LIMITS.EMAIL_MAX),
        displayName: clamp(targetUser.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        role,
        canManageProducts: isFullAdmin ? true : Boolean(permissions.canManageProducts),
        canManageOrders: isFullAdmin ? true : Boolean(permissions.canManageOrders),
        canManageUsers: isFullAdmin ? true : Boolean(permissions.canManageUsers),
        canViewReports: isFullAdmin ? true : Boolean(permissions.canViewReports),
        assignedBy: sanitizeId(adminUid),
        createdAt: existingStaffCreatedAt
          ? Timestamp.fromMillis(existingStaffCreatedAt)
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const notifId = sanitizeId(`notif-role-${targetUser.uid}-${Date.now()}`);
    batch.set(doc(db, 'notifications', notifId), {
      userId: targetUser.uid,
      targetRole: 'customer',
      title: 'อัปเดตสิทธิ์การใช้งานบัญชี',
      message:
        role === 'customer'
          ? 'บัญชีของคุณถูกปรับเป็นสิทธิ์สมาชิกทั่วไป'
          : `คุณได้รับสิทธิ์ระดับ ${role === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'เจ้าหน้าที่ (Staff)'}`,
      type: 'system',
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Cart (Firestore synced per verified user)
// ---------------------------------------------------------------------------
export function subscribeCartItems(
  uid: string,
  onData: (items: CartItem[]) => void
): Unsubscribe {
  const path = `users/${uid}/cartItems`;
  return onSnapshot(
    collection(db, 'users', uid, 'cartItems'),
    (snap) => {
      const items: CartItem[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          productId: String(data.productId ?? ''),
          name: String(data.name ?? ''),
          category: 'tents',
          imageUrl: String(data.imageUrl ?? ''),
          price: Number(data.price ?? 0),
          variant: String(data.variant ?? ''),
          quantity: Number(data.quantity ?? 1),
          updatedAtMillis: tsToMillis(data.updatedAt),
        };
      });
      onData(items.sort((a, b) => b.updatedAtMillis - a.updatedAtMillis));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function upsertCartItem(
  uid: string,
  item: CartItem,
  isExisting: boolean,
  existingCreatedAt?: number
): Promise<void> {
  const itemId = sanitizeId(item.id);
  const path = `users/${uid}/cartItems/${itemId}`;
  try {
    const ref = doc(db, 'users', uid, 'cartItems', itemId);
    if (isExisting) {
      await updateDoc(ref, {
        quantity: Math.max(1, Math.min(99, Math.floor(item.quantity))),
        price: item.price,
        name: clamp(item.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
        imageUrl: clamp(item.imageUrl, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        productId: sanitizeId(item.productId),
        name: clamp(item.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
        imageUrl: clamp(item.imageUrl, 500),
        price: item.price,
        variant: clamp(item.variant, BLUEPRINT_LIMITS.VARIANT_LEN_MAX),
        quantity: Math.max(1, Math.min(99, Math.floor(item.quantity))),
        createdAt: existingCreatedAt
          ? Timestamp.fromMillis(existingCreatedAt)
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCartItem(uid: string, itemId: string): Promise<void> {
  const cleanId = sanitizeId(itemId);
  const path = `users/${uid}/cartItems/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Orders & Order Items
// ---------------------------------------------------------------------------
export async function placeOrder(params: {
  uid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  items: CartItem[];
  productsLookup: Map<string, Product>;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  firestoreCartIds: string[];
}): Promise<{ orderId: string; orderNumber: string }> {
  const orderId = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const orderNumber = `WT-${Math.floor(100000 + Math.random() * 900000)}`;
  const orderMonth = new Date().toISOString().slice(0, 7);
  const path = `orders/${orderId}`;

  const itemsCount = params.items.reduce((sum, i) => sum + i.quantity, 0);
  const itemsSummary = clamp(
    params.items.map((i) => `${i.name} x${i.quantity}`).join(', '),
    BLUEPRINT_LIMITS.ITEMS_SUMMARY_MAX
  );

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    batch.set(orderRef, {
      orderNumber,
      userId: sanitizeId(params.uid),
      customerName: clamp(params.customerName, 120),
      customerEmail: clamp(params.customerEmail, BLUEPRINT_LIMITS.EMAIL_MAX),
      customerPhone: clamp(params.customerPhone, BLUEPRINT_LIMITS.PHONE_MAX),
      shippingAddress: clamp(params.shippingAddress, BLUEPRINT_LIMITS.SHIPPING_ADDRESS_MAX),
      paymentMethod: params.paymentMethod,
      itemsCount: Math.max(1, Math.min(100, itemsCount)),
      itemsSummary,
      subtotal: params.subtotal,
      shippingFee: params.shippingFee,
      totalAmount: params.totalAmount,
      status: 'pending',
      orderMonth,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    params.items.forEach((item, index) => {
      const itemDocId = sanitizeId(`item_${index}_${item.productId}`);
      const prod = params.productsLookup.get(item.productId);
      const itemRef = doc(db, 'orders', orderId, 'items', itemDocId);
      batch.set(itemRef, {
        orderId,
        productId: sanitizeId(item.productId),
        name: clamp(item.name, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
        category: prod?.category ?? item.category ?? 'tents',
        imageUrl: clamp(item.imageUrl, 500),
        variant: clamp(item.variant, BLUEPRINT_LIMITS.VARIANT_LEN_MAX),
        unitPrice: item.price,
        quantity: item.quantity,
        lineTotal: item.price * item.quantity,
      });
    });

    const staffNotifId = sanitizeId(`notif_new_ord_${Date.now()}`);
    batch.set(doc(db, 'notifications', staffNotifId), {
      userId: sanitizeId(params.uid),
      targetRole: 'staff',
      title: `คำสั่งซื้อใหม่ ${orderNumber}`,
      message: clamp(
        `${params.customerName} สั่งซื้อ ${itemsCount} ชิ้น มูลค่า ฿${params.totalAmount.toLocaleString()}`,
        BLUEPRINT_LIMITS.NOTIF_MSG_MAX
      ),
      type: 'order',
      orderId,
      read: false,
      createdAt: serverTimestamp(),
    });

    for (const cartDocId of params.firestoreCartIds) {
      batch.delete(doc(db, 'users', params.uid, 'cartItems', sanitizeId(cartDocId)));
    }

    await batch.commit();
    return { orderId, orderNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserOrders(
  uid: string,
  onData: (orders: Order[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllOrders(
  onData: (orders: Order[]) => void
): Unsubscribe {
  const path = 'orders';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => mapOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchOrderItems(orderId: string): Promise<OrderItem[]> {
  const path = `orders/${orderId}/items`;
  try {
    const snap = await getDocs(collection(db, 'orders', orderId, 'items'));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        orderId: String(data.orderId ?? orderId),
        productId: String(data.productId ?? ''),
        name: String(data.name ?? ''),
        category: String(data.category ?? ''),
        imageUrl: String(data.imageUrl ?? ''),
        variant: String(data.variant ?? ''),
        unitPrice: Number(data.unitPrice ?? 0),
        quantity: Number(data.quantity ?? 1),
        lineTotal: Number(data.lineTotal ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderFulfillment(
  order: Order,
  status: OrderStatus,
  trackingNumber?: string
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (trackingNumber !== undefined) {
      updatePayload.trackingNumber = clamp(trackingNumber, BLUEPRINT_LIMITS.TRACKING_MAX);
    }
    batch.update(doc(db, 'orders', order.id), updatePayload);

    const statusLabel = ORDER_STATUS_LABELS[status];
    const notifId = sanitizeId(`notif_ord_${order.id}_${Date.now()}`);
    batch.set(doc(db, 'notifications', notifId), {
      userId: order.userId,
      targetRole: 'customer',
      title: `อัปเดตสถานะ ${order.orderNumber}`,
      message: clamp(
        `คำสั่งซื้อของคุณเปลี่ยนสถานะเป็น "${statusLabel}"${
          trackingNumber?.trim() ? ` · เลขพัสดุ: ${trackingNumber.trim()}` : ''
        }`,
        BLUEPRINT_LIMITS.NOTIF_MSG_MAX
      ),
      type: 'order',
      orderId: order.id,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
export function subscribeCustomerNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapNotification(d.id, d.data() as Record<string, unknown>))
        .filter((n) => n.targetRole === 'customer')
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeStaffNotifications(
  onData: (items: AppNotification[]) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('targetRole', '==', 'staff'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapNotification(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const path = 'notifications';
  try {
    const batch = writeBatch(db);
    ids.slice(0, 100).forEach((id) => {
      batch.update(doc(db, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
