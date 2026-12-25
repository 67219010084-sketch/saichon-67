import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import { SEED_PRODUCTS } from '../data/seedCatalog';
import {
  ensureUserProfile,
  removeCartItem,
  sanitizeId,
  seedInitialProducts,
  subscribeAllOrders,
  subscribeAllProducts,
  subscribeAllStaffRoles,
  subscribeAllUsers,
  subscribeCartItems,
  subscribeCustomerNotifications,
  subscribeOwnProfile,
  subscribeOwnStaffRole,
  subscribePublicProducts,
  subscribeStaffNotifications,
  subscribeUserOrders,
  upsertCartItem,
} from '../services/firestoreService';
import {
  AppNotification,
  CartItem,
  Order,
  Product,
  StaffRole,
  UserProfile,
} from '../types/wildtrail';

const GUEST_CART_KEY = 'wildtrail_guest_cart_v1';

export type ActiveView = 'home' | 'catalog' | 'orders' | 'notifications' | 'account' | 'admin';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface StoreContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isVerified: boolean;
  userProfile: UserProfile | null;
  staffRole: StaffRole | null;
  isBootstrapAdmin: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  permissions: {
    canManageProducts: boolean;
    canManageOrders: boolean;
    canManageUsers: boolean;
    canViewReports: boolean;
  };
  products: Product[];
  allProducts: Product[];
  productsLoading: boolean;
  usingFallbackCatalog: boolean;
  cartItems: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  shippingFee: number;
  cartTotal: number;
  orders: Order[];
  allOrders: Order[];
  allUsers: UserProfile[];
  allStaffRoles: StaffRole[];
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  addToCart: (product: Product, variant: string, quantity?: number) => Promise<void>;
  updateCartQty: (itemId: string, delta: number) => Promise<void>;
  deleteCartItem: (itemId: string) => Promise<void>;
  registerWithEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
  }) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  runSeedCatalog: () => Promise<number>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const FALLBACK_PRODUCTS: Product[] = SEED_PRODUCTS.map((p) => ({
  ...p,
  createdAtMillis: 1732500000000,
  updatedAtMillis: 1732500000000,
}));

function loadGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]): void {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);

  const [publicProducts, setPublicProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [firestoreCart, setFirestoreCart] = useState<CartItem[]>([]);
  const [guestCart, setGuestCart] = useState<CartItem[]>(() => loadGuestCart());

  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allStaffRoles, setAllStaffRoles] = useState<StaffRole[]>([]);

  const [customerNotifs, setCustomerNotifs] = useState<AppNotification[]>([]);
  const [staffNotifs, setStaffNotifs] = useState<AppNotification[]>([]);

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [autoSeededOnce, setAutoSeededOnce] = useState(false);

  const showToast = (text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4200);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const profile = await ensureUserProfile(user);
          setUserProfile(profile);
        } catch (err) {
          console.error(err);
        }
      } else {
        setUserProfile(null);
        setStaffRole(null);
        setFirestoreCart([]);
        setOrders([]);
        setCustomerNotifs([]);
      }
    });
    return unsub;
  }, []);

  // Public products real-time subscription
  useEffect(() => {
    const unsub = subscribePublicProducts((items) => {
      setPublicProducts(items);
      setProductsLoading(false);
    });
    return unsub;
  }, []);

  // Own profile & staff role subscriptions when authenticated
  useEffect(() => {
    if (!firebaseUser) return;
    const unsubProfile = subscribeOwnProfile(firebaseUser.uid, setUserProfile);
    const unsubStaff = subscribeOwnStaffRole(firebaseUser.uid, setStaffRole);
    return () => {
      unsubProfile();
      unsubStaff();
    };
  }, [firebaseUser]);

  const isVerified = Boolean(firebaseUser?.emailVerified);
  const isBootstrapAdmin = Boolean(
    firebaseUser &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified
  );

  const isAdmin = isBootstrapAdmin || (isVerified && staffRole?.role === 'admin');
  const isStaff =
    isAdmin ||
    (isVerified && (staffRole?.role === 'staff' || staffRole?.role === 'admin'));

  const permissions = useMemo(
    () => ({
      canManageProducts: isAdmin || Boolean(isVerified && staffRole?.canManageProducts),
      canManageOrders: isAdmin || Boolean(isVerified && staffRole?.canManageOrders),
      canManageUsers: isAdmin || Boolean(isVerified && staffRole?.canManageUsers),
      canViewReports: isAdmin || Boolean(isVerified && staffRole?.canViewReports),
    }),
    [isAdmin, isVerified, staffRole]
  );

  // Sync guest cart to Firestore once user signs in and is verified
  useEffect(() => {
    if (!firebaseUser || !isVerified || guestCart.length === 0) return;
    const syncGuest = async () => {
      for (const item of guestCart) {
        const existing = firestoreCart.find((f) => f.id === item.id);
        await upsertCartItem(
          firebaseUser.uid,
          existing ? { ...item, quantity: Math.min(99, existing.quantity + item.quantity) } : item,
          Boolean(existing)
        );
      }
      setGuestCart([]);
      saveGuestCart([]);
    };
    void syncGuest();
  }, [firebaseUser, isVerified]);

  // Verified user cart, orders, notifications
  useEffect(() => {
    if (!firebaseUser) return;
    const unsubOrders = subscribeUserOrders(firebaseUser.uid, setOrders);
    const unsubNotifs = subscribeCustomerNotifications(firebaseUser.uid, setCustomerNotifs);

    let unsubCart: (() => void) | undefined;
    if (isVerified) {
      unsubCart = subscribeCartItems(firebaseUser.uid, setFirestoreCart);
    }

    return () => {
      unsubOrders();
      unsubNotifs();
      if (unsubCart) unsubCart();
    };
  }, [firebaseUser, isVerified]);

  // Staff/Admin real-time subscriptions
  useEffect(() => {
    if (!firebaseUser || !isVerified) {
      setAllProducts([]);
      setAllOrders([]);
      setAllUsers([]);
      setAllStaffRoles([]);
      setStaffNotifs([]);
      return;
    }

    const unsubs: (() => void)[] = [];
    if (permissions.canManageProducts) {
      unsubs.push(subscribeAllProducts(setAllProducts));
    }
    if (permissions.canManageOrders || permissions.canViewReports) {
      unsubs.push(subscribeAllOrders(setAllOrders));
    }
    if (permissions.canManageUsers) {
      unsubs.push(subscribeAllUsers(setAllUsers));
    }
    if (isAdmin) {
      unsubs.push(subscribeAllStaffRoles(setAllStaffRoles));
    }
    if (isStaff) {
      unsubs.push(subscribeStaffNotifications(setStaffNotifs));
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [
    firebaseUser,
    isVerified,
    isAdmin,
    isStaff,
    permissions.canManageProducts,
    permissions.canManageOrders,
    permissions.canManageUsers,
    permissions.canViewReports,
  ]);

  // Auto-seed catalog once when Admin signs in and Firestore catalog needs initial/v3 sync
  useEffect(() => {
    if (!isAdmin || autoSeededOnce || productsLoading) return;
    const syncKey = 'wildtrail_catalog_60_synced_v3';
    const needsSync =
      (publicProducts.length === 0 && allProducts.length === 0) ||
      localStorage.getItem(syncKey) !== '1';
    if (needsSync) {
      setAutoSeededOnce(true);
      void seedInitialProducts(true).then((count) => {
        localStorage.setItem(syncKey, '1');
        if (count > 0) {
          showToast(`อัปเดตข้อมูลและรูปภาพสินค้า ${count} รายการเข้าสู่ Firestore แล้ว`, 'success');
        }
      });
    }
  }, [isAdmin, autoSeededOnce, productsLoading, publicProducts.length, allProducts.length]);

  const usingFallbackCatalog = !productsLoading && publicProducts.length === 0;
  const products = usingFallbackCatalog ? FALLBACK_PRODUCTS : publicProducts;

  const cartItems = firebaseUser && isVerified ? firestoreCart : guestCart;
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = cartSubtotal === 0 || cartSubtotal >= 2500 ? 0 : 80;
  const cartTotal = cartSubtotal + shippingFee;

  const notifications = useMemo(() => {
    const merged = isStaff ? [...staffNotifs, ...customerNotifs] : customerNotifs;
    const seen = new Set<string>();
    return merged
      .filter((n) => {
        if (seen.has(n.id)) return false;
        seen.add(n.id);
        return true;
      })
      .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
  }, [isStaff, staffNotifs, customerNotifs]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const addToCart = async (product: Product, variant: string, quantity = 1) => {
    const chosenVariant = variant || product.variants[0] || 'Standard';
    const itemId = sanitizeId(`${product.id}__${chosenVariant}`);
    const existing = cartItems.find((i) => i.id === itemId);
    const nextQty = Math.min(99, (existing?.quantity ?? 0) + quantity);

    const newItem: CartItem = {
      id: itemId,
      productId: product.id,
      name: product.name,
      category: product.category,
      imageUrl: product.imageUrl,
      price: product.price,
      variant: chosenVariant,
      quantity: nextQty,
      updatedAtMillis: Date.now(),
    };

    if (firebaseUser && isVerified) {
      await upsertCartItem(firebaseUser.uid, newItem, Boolean(existing));
    } else {
      const updated = existing
        ? guestCart.map((i) => (i.id === itemId ? newItem : i))
        : [newItem, ...guestCart];
      setGuestCart(updated);
      saveGuestCart(updated);
    }
    showToast(`เพิ่ม "${product.name}" ลงตะกร้าแล้ว`, 'success');
    setCartDrawerOpen(true);
  };

  const updateCartQty = async (itemId: string, delta: number) => {
    const target = cartItems.find((i) => i.id === itemId);
    if (!target) return;
    const nextQty = target.quantity + delta;
    if (nextQty <= 0) {
      await deleteCartItem(itemId);
      return;
    }
    const clampedQty = Math.min(99, nextQty);
    if (firebaseUser && isVerified) {
      await upsertCartItem(
        firebaseUser.uid,
        { ...target, quantity: clampedQty },
        true
      );
    } else {
      const updated = guestCart.map((i) =>
        i.id === itemId ? { ...i, quantity: clampedQty, updatedAtMillis: Date.now() } : i
      );
      setGuestCart(updated);
      saveGuestCart(updated);
    }
  };

  const deleteCartItem = async (itemId: string) => {
    if (firebaseUser && isVerified) {
      await removeCartItem(firebaseUser.uid, itemId);
    } else {
      const updated = guestCart.filter((i) => i.id !== itemId);
      setGuestCart(updated);
      saveGuestCart(updated);
    }
  };

  const registerWithEmail = async (params: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
    await updateProfile(cred.user, { displayName: params.displayName });
    await sendEmailVerification(cred.user);
    const profile = await ensureUserProfile(cred.user, {
      displayName: params.displayName,
      phone: params.phone,
    });
    setUserProfile(profile);
    showToast('สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบกล่องจดหมายเพื่อยืนยันอีเมล', 'success');
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const profile = await ensureUserProfile(cred.user);
    setUserProfile(profile);
    setAuthModalOpen(false);
    showToast('เข้าสู่ระบบสำเร็จ', 'success');
  };

  const loginWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await ensureUserProfile(cred.user);
    setUserProfile(profile);
    setAuthModalOpen(false);
    showToast('เข้าสู่ระบบด้วย Google สำเร็จ', 'success');
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('ส่งลิงก์ยืนยันอีเมลอีกครั้งแล้ว กรุณาตรวจสอบอีเมลของคุณ', 'info');
  };

  const [, setVerificationTick] = useState(0);

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    setVerificationTick((t) => t + 1);
    if (refreshed?.emailVerified) {
      await ensureUserProfile(refreshed);
      showToast('ยืนยันอีเมลสำเร็จแล้ว! พร้อมสั่งซื้อสินค้า', 'success');
      return true;
    }
    showToast('ยังตรวจไม่พบการยืนยันอีเมล กรุณากดลิงก์ในอีเมลแล้วลองอีกครั้ง', 'info');
    return false;
  };

  const logout = async () => {
    await signOut(auth);
    if (activeView === 'admin') {
      setActiveView('home');
    }
    showToast('ออกจากระบบแล้ว', 'info');
  };

  const runSeedCatalog = async (): Promise<number> => {
    const added = await seedInitialProducts(true);
    showToast(
      added > 0
        ? `อัปเดตและนำเข้าสินค้า ${added} รายการเข้าสู่ Firestore สำเร็จ`
        : 'สินค้าทั้งหมดอยู่ในระบบและเป็นข้อมูลล่าสุดแล้ว',
      'success'
    );
    return added;
  };

  return (
    <StoreContext.Provider
      value={{
        firebaseUser,
        authReady,
        isVerified,
        userProfile,
        staffRole,
        isBootstrapAdmin,
        isAdmin,
        isStaff,
        permissions,
        products,
        allProducts,
        productsLoading,
        usingFallbackCatalog,
        cartItems,
        cartCount,
        cartSubtotal,
        shippingFee,
        cartTotal,
        orders,
        allOrders,
        allUsers,
        allStaffRoles,
        notifications,
        unreadNotificationsCount,
        activeView,
        setActiveView,
        cartDrawerOpen,
        setCartDrawerOpen,
        authModalOpen,
        setAuthModalOpen,
        selectedProduct,
        setSelectedProduct,
        toast,
        showToast,
        addToCart,
        updateCartQty,
        deleteCartItem,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        resendVerification,
        refreshVerificationStatus,
        logout,
        runSeedCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
