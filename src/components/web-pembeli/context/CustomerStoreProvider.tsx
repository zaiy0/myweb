"use client";

import { unwrapApiData } from "@/lib/apiClient";
import { toggleTheme as switchTheme } from "@/lib/theme";
import type { ApiSchemas } from "@/types/api";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  unitPrice: number;
  qty: number;
  optionItemIds: string[];
  optionLabels: string[];
  note: string;
}

export interface TrackedOrder {
  order_no: string;
  tracking_token: string;
  step: number;
  status: ApiSchemas["OrderStatus"];
  total: number;
  order_type: ApiSchemas["OrderType"];
  table_no?: string;
  payment_method: ApiSchemas["PaymentMethod"];
  when: string;
  items: {
    qty: number;
    product_name: string;
    options: string[];
  }[];
}

export type CartView = "closed" | "list" | "checkout" | "orders";

export interface CartFlyItem {
  id: string;
  productName: string;
  qty: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  subtotal: number;
  promoCode: string;
  promoDiscount: number;
  promoMessage: string;
  total: number;
  orders: TrackedOrder[];
  activeOrdersCount: number;
  activeProduct: ApiSchemas["Product"] | null;
  cartView: CartView;
  flyItems: CartFlyItem[];
  cartBumpKey: number;
  openProduct: (
    product: ApiSchemas["Product"],
    sourceEl?: HTMLElement | null,
  ) => void;
  closeProduct: () => void;
  openCart: (view?: Exclude<CartView, "closed">) => void;
  closeCart: () => void;
  setCartView: (view: CartView) => void;
  addToCart: (item: Omit<CartItem, "key">) => void;
  triggerCartFly: (
    productName: string,
    qty: number,
    fallbackEl?: HTMLElement | null,
  ) => void;
  updateQty: (key: string, delta: number) => void;
  removeItem: (key: string) => void;
  applyPromo: (code: string) => Promise<void>;
  addOrder: (order: TrackedOrder) => void;
  clearCartAndPromo: () => void;
  toggleTheme: () => void;
}

const CART_KEY = "kopi-kami-cart-v1";
const ORDERS_KEY = "kopi-kami-orders-v1";
const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState("Contoh demo: SELA10");
  const [activeProduct, setActiveProduct] = useState<ApiSchemas["Product"] | null>(null);
  const [cartView, setCartView] = useState<CartView>("closed");
  const [flyItems, setFlyItems] = useState<CartFlyItem[]>([]);
  const [cartBumpKey, setCartBumpKey] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const selectedProductElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_KEY);
      if (savedCart) setCart(JSON.parse(savedCart) as CartItem[]);
      const savedOrders = localStorage.getItem(ORDERS_KEY);
      if (savedOrders) {
        const parsed = JSON.parse(savedOrders) as TrackedOrder[];
        const seen = new Set<string>();
        setOrders(
          parsed.filter((o) => {
            if (!o.order_no || seen.has(o.order_no)) return false;
            seen.add(o.order_no);
            return true;
          }),
        );
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders, hydrated]);

  // Sinkronisasi status pesanan aktif (pause saat tab disembunyikan, paralel via Promise.all)
  useEffect(() => {
    const active = orders.filter(
      (o) => o.step < 3 && o.status !== "cancelled" && o.tracking_token,
    );
    if (active.length === 0) return;

    const poll = async () => {
      if (document.visibilityState === "hidden") return;
      const updates = await Promise.all(
        active.map(async (order) => {
          try {
            const res = await fetch(`/api/v1/orders/${order.order_no}`, {
              headers: { "X-Tracking-Token": order.tracking_token },
              cache: "no-store",
            });
            if (!res.ok) return null;
            const data = unwrapApiData<ApiSchemas["OrderPublicStatus"]>(
              await res.json(),
            );
            return { order_no: order.order_no, status: data.status, step: data.step };
          } catch {
            return null;
          }
        }),
      );

      const valid = updates.filter((u): u is NonNullable<typeof u> => u !== null);
      if (valid.length === 0) return;

      setOrders((prev) =>
        prev.map((o) => {
          const hit = valid.find((u) => u.order_no === o.order_no);
          return hit ? { ...o, status: hit.status, step: hit.step } : o;
        }),
      );
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") poll();
    };

    poll();
    const timer = setInterval(poll, 3000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cartView, orders.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [cart],
  );

  // Hitung ulang diskon saat subtotal berubah jika kode promo aktif
  useEffect(() => {
    if (!promoCode || subtotal === 0) {
      if (subtotal === 0) setPromoDiscount(0);
      return;
    }
    fetch("/api/v1/promos/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: promoCode, subtotal }),
    })
      .then((r) => r.json())
      .then((raw) => {
        const data = unwrapApiData<ApiSchemas["PromoValidateResponse"]>(raw);
        if (data.valid) setPromoDiscount(data.discount ?? 0);
      })
      .catch(() => { });
  }, [subtotal, promoCode]);

  const applyPromo = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        setPromoCode("");
        setPromoDiscount(0);
        setPromoMessage("Contoh demo: SELA10");
        return;
      }
      try {
        const res = await fetch("/api/v1/promos/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, subtotal }),
        });
        const data = unwrapApiData<ApiSchemas["PromoValidateResponse"]>(
          await res.json(),
        );
        if (res.ok && data.valid) {
          setPromoCode(code);
          setPromoDiscount(data.discount ?? 0);
          setPromoMessage(`Kode dipakai: ${code}.`);
        } else {
          setPromoCode("");
          setPromoDiscount(0);
          setPromoMessage(data.reason ?? "Kode tidak valid.");
        }
      } catch {
        setPromoMessage("Gagal memvalidasi kode promo.");
      }
    },
    [subtotal],
  );

  const triggerCartFly = useCallback(
    (productName: string, qty: number, fallbackEl?: HTMLElement | null) => {
      if (typeof window === "undefined") return;
      const reducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const mobileTarget = document.querySelector<HTMLElement>(
        '[data-cart-target="mobile"]',
      );
      const desktopTarget = document.querySelector<HTMLElement>(
        '[data-cart-target="desktop"]',
      );
      const isVisible = (el: HTMLElement | null) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const visibleTarget = isVisible(mobileTarget)
        ? mobileTarget
        : isVisible(desktopTarget)
          ? desktopTarget
          : null;

      if (reducedMotion || !visibleTarget) {
        setCartBumpKey((k) => k + 1);
        return;
      }

      const targetRect = visibleTarget.getBoundingClientRect();
      const cardEl = selectedProductElRef.current;
      const cardRect = cardEl?.isConnected
        ? cardEl.getBoundingClientRect()
        : null;
      const isCardVisible = Boolean(
        cardRect &&
        cardRect.width > 0 &&
        cardRect.height > 0 &&
        cardRect.bottom > 0 &&
        cardRect.top < window.innerHeight,
      );
      const sourceRect = isCardVisible
        ? cardRect
        : fallbackEl?.getBoundingClientRect();

      const startX = sourceRect
        ? sourceRect.left + sourceRect.width / 2
        : window.innerWidth / 2;
      const startY = sourceRect
        ? sourceRect.top + sourceRect.height / 2
        : window.innerHeight / 2;

      const id = `fly-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const flyItem: CartFlyItem = {
        id,
        productName,
        qty,
        startX,
        startY,
        targetX: targetRect.left + targetRect.width / 2,
        targetY: targetRect.top + targetRect.height / 2,
      };

      setFlyItems((prev) => [...prev, flyItem]);

      window.setTimeout(() => {
        setCartBumpKey((k) => k + 1);
      }, 760);

      window.setTimeout(() => {
        setFlyItems((prev) => prev.filter((f) => f.id !== id));
      }, 920);
    },
    [],
  );

  const addToCart = useCallback((item: Omit<CartItem, "key">) => {
    const key = [
      item.productId,
      [...item.optionItemIds].sort().join(","),
      item.note.trim(),
    ].join("|");
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx === -1) return [...prev, { ...item, key }];
      return prev.map((i, k) =>
        k === idx ? { ...i, qty: Math.min(50, i.qty + item.qty) } : i,
      );
    });
  }, []);

  const updateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, qty: Math.min(50, i.qty + delta) } : i))
        .filter((i) => i.qty > 0),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCartAndPromo = useCallback(() => {
    setCart([]);
    setPromoCode("");
    setPromoDiscount(0);
    setPromoMessage("Contoh demo: SELA10");
  }, []);

  const addOrder = useCallback((order: TrackedOrder) => {
    setOrders((prev) =>
      [order, ...prev.filter((o) => o.order_no !== order.order_no)].slice(0, 20),
    );
  }, []);

  const toggleTheme = useCallback(() => {
    switchTheme();
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      cart,
      cartCount: cart.reduce((s, i) => s + i.qty, 0),
      subtotal,
      promoCode,
      promoDiscount,
      promoMessage,
      total: Math.max(0, subtotal - promoDiscount),
      orders,
      activeOrdersCount: orders.filter((o) => o.step < 3).length,
      activeProduct,
      cartView,
      flyItems,
      cartBumpKey,
      openProduct: (p, sourceEl) => {
        selectedProductElRef.current = sourceEl ?? null;
        setActiveProduct(p);
      },
      closeProduct: () => setActiveProduct(null),
      openCart: (v = "list") => setCartView(v),
      closeCart: () => setCartView("closed"),
      setCartView,
      addToCart,
      triggerCartFly,
      updateQty,
      removeItem,
      applyPromo,
      addOrder,
      clearCartAndPromo,
      toggleTheme,
    }),
    [
      cart,
      subtotal,
      promoCode,
      promoDiscount,
      promoMessage,
      orders,
      activeProduct,
      cartView,
      flyItems,
      cartBumpKey,
      addToCart,
      triggerCartFly,
      updateQty,
      removeItem,
      applyPromo,
      addOrder,
      clearCartAndPromo,
      toggleTheme,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore harus dipakai di dalam StoreProvider.");
  return ctx;
}
