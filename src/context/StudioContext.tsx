import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { DEFAULT_PRODUCTS, DEFAULT_SETTINGS } from '../data/products';
import { DEFAULT_ORDERS } from '../data/orders';
import { IS_DEMO_MODE, STORAGE_KEYS } from '../lib/config';
import { consumeStorageError, persistWorkspaceRestore, STORAGE_ERROR_EVENT, usePersistentState } from '../lib/storage';
import { parseOrders, parseProducts, parseSettings, parseShortlist } from '../lib/validation';
import type { HandoffState, Order, OrderStatus, Product, StudioSettings } from '../types';
import { useToast, type ToastMessage } from './ToastContext';

export type OrderInput = Omit<Order, 'id' | 'createdAt' | 'status' | 'handoffState'>;

interface StudioContextValue {
  isDemoMode: boolean;
  products: Product[];
  activeProducts: Product[];
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  resetProducts: () => void;
  restoreProducts: (products: Product[]) => void;
  shortlist: string[];
  toggleShortlist: (id: string) => void;
  clearShortlist: () => void;
  orders: Order[];
  createOrder: (order: OrderInput) => Order;
  markOrderHandoff: (id: string, state: HandoffState) => void;
  updateOrderStatus: (id: string, status: OrderStatus) => void;
  deleteOrders: (ids: string[]) => void;
  clearDemoOrders: () => void;
  restoreOrders: (orders: Order[]) => void;
  restoreWorkspace: (snapshot: { products: Product[]; orders: Order[]; settings: StudioSettings }) => void;
  settings: StudioSettings;
  setSettings: React.Dispatch<React.SetStateAction<StudioSettings>>;
  notify: (message: string, action?: ToastMessage['action'], tone?: ToastMessage['tone']) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);
const EMPTY_ORDERS: Order[] = [];

function orderReference() {
  const random = new Uint32Array(1);
  window.crypto.getRandomValues(random);
  const suffix = random[0].toString(36).toUpperCase().padStart(6, '0').slice(-5);
  return `RPS-${Date.now().toString(36).slice(-5).toUpperCase()}${suffix}`;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const { notify } = useToast();
  const [products, setProducts] = usePersistentState<Product[]>(STORAGE_KEYS.products, DEFAULT_PRODUCTS, parseProducts, {
    enabled: IS_DEMO_MODE,
    clearWhenDisabled: true,
    label: 'catalogue changes',
  });
  const [shortlist, setShortlist] = usePersistentState<string[]>(STORAGE_KEYS.shortlist, [], parseShortlist, { label: 'shortlist' });
  const [orders, setOrders] = usePersistentState<Order[]>(STORAGE_KEYS.orders, IS_DEMO_MODE ? DEFAULT_ORDERS : EMPTY_ORDERS, parseOrders, {
    enabled: IS_DEMO_MODE,
    clearWhenDisabled: true,
    label: 'local requests',
  });
  const [settings, setSettings] = usePersistentState<StudioSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS, parseSettings, {
    enabled: IS_DEMO_MODE,
    clearWhenDisabled: true,
    label: 'studio settings',
  });

  useEffect(() => {
    if (!IS_DEMO_MODE) {
      try {
        window.sessionStorage.removeItem(STORAGE_KEYS.adminSession);
        window.localStorage.removeItem(STORAGE_KEYS.newsletter);
      } catch { /* Browser storage can be unavailable in hardened privacy modes. */ }
    }
    const handleStorageError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      if (message) notify(message, undefined, 'warning');
    };
    window.addEventListener(STORAGE_ERROR_EVENT, handleStorageError);
    const pending = consumeStorageError();
    if (pending) notify(pending, undefined, 'warning');
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, handleStorageError);
  }, [notify]);

  useEffect(() => {
    setShortlist((current) => {
      const next = current.filter((id) => products.some((product) => product.id === id && product.active));
      return next.length === current.length ? current : next;
    });
  }, [products, setShortlist]);

  const toggleShortlist = useCallback((id: string) => {
    const removing = shortlist.includes(id);
    setShortlist((current) => removing ? current.filter((item) => item !== id) : current.includes(id) ? current : [...current, id]);
    notify(removing ? 'Removed from your shortlist' : 'Saved to your shortlist');
  }, [notify, setShortlist, shortlist]);

  const addProduct = useCallback((product: Product) => setProducts((current) => [product, ...current]), [setProducts]);
  const updateProduct = useCallback((product: Product) => setProducts((current) => current.map((item) => item.id === product.id ? product : item)), [setProducts]);
  const deleteProduct = useCallback((id: string) => {
    setProducts((current) => current.filter((item) => item.id !== id));
    setShortlist((current) => current.filter((item) => item !== id));
  }, [setProducts, setShortlist]);
  const resetProducts = useCallback(() => setProducts(DEFAULT_PRODUCTS), [setProducts]);
  const restoreProducts = useCallback((restored: Product[]) => setProducts(restored), [setProducts]);
  const clearShortlist = useCallback(() => setShortlist([]), [setShortlist]);

  const createOrder = useCallback((input: OrderInput) => {
    const order: Order = {
      ...input,
      id: orderReference(),
      createdAt: new Date().toISOString(),
      status: 'Pending handoff',
      handoffState: 'prepared',
    };
    if (IS_DEMO_MODE) setOrders((current) => [order, ...current]);
    return order;
  }, [setOrders]);

  const markOrderHandoff = useCallback((id: string, state: HandoffState) => {
    if (!IS_DEMO_MODE) return;
    setOrders((current) => current.map((order) => order.id === id ? { ...order, handoffState: state } : order));
  }, [setOrders]);

  const updateOrderStatus = useCallback((id: string, status: OrderStatus) => {
    setOrders((current) => current.map((order) => order.id === id
      ? { ...order, status, handoffState: status === 'Pending handoff' ? order.handoffState : 'opened' }
      : order));
  }, [setOrders]);

  const deleteOrders = useCallback((ids: string[]) => {
    const removing = new Set(ids);
    setOrders((current) => current.filter((order) => !removing.has(order.id)));
  }, [setOrders]);
  const clearDemoOrders = useCallback(() => setOrders((current) => current.filter((order) => !order.demo)), [setOrders]);
  const restoreOrders = useCallback((restored: Order[]) => setOrders(restored), [setOrders]);
  const restoreWorkspace = useCallback((snapshot: { products: Product[]; orders: Order[]; settings: StudioSettings }) => {
    if (!IS_DEMO_MODE) throw new Error('Local workspace restore is available only in demo mode.');
    persistWorkspaceRestore(STORAGE_KEYS, snapshot);
    setProducts(snapshot.products);
    setOrders(snapshot.orders);
    setSettings(snapshot.settings);
  }, [setOrders, setProducts, setSettings]);

  const activeProducts = useMemo(() => products.filter((product) => product.active), [products]);
  const value = useMemo<StudioContextValue>(() => ({
    isDemoMode: IS_DEMO_MODE,
    products,
    activeProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    resetProducts,
    restoreProducts,
    shortlist,
    toggleShortlist,
    clearShortlist,
    orders,
    createOrder,
    markOrderHandoff,
    updateOrderStatus,
    deleteOrders,
    clearDemoOrders,
    restoreOrders,
    restoreWorkspace,
    settings,
    setSettings,
    notify,
  }), [
    products, activeProducts, addProduct, updateProduct, deleteProduct, resetProducts, restoreProducts,
    shortlist, toggleShortlist, clearShortlist, orders, createOrder, markOrderHandoff, updateOrderStatus,
    deleteOrders, clearDemoOrders, restoreOrders, restoreWorkspace, settings, setSettings, notify,
  ]);

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used within StudioProvider');
  return context;
}
