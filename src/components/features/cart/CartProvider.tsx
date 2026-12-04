"use client";

import { MAX_ITEM_QUANTITY } from "@/lib/constants";
import type { CartLineInput } from "@/types";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export interface CartLine extends CartLineInput {
  key: string;
  productName: string;
  optionsSummary: string;
}

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addLine: (line: Omit<CartLine, "key">) => void;
  changeQuantity: (key: string, delta: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "kopi-sela-cart";
const CartContext = createContext<CartContextValue | null>(null);

const buildKey = (line: Omit<CartLine, "key">): string =>
  [
    line.productId,
    line.temperatureId,
    line.sugarId,
    [...line.toppingIds].sort((a, b) => a - b).join("."),
  ].join("-");

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setLines(JSON.parse(raw) as CartLine[]);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, isLoaded]);

  const addLine = useCallback((line: Omit<CartLine, "key">) => {
    const key = buildKey(line);
    setLines((current) => {
      const existing = current.find((item) => item.key === key);
      if (!existing) return [...current, { ...line, key }];
      return current.map((item) =>
        item.key === key
          ? {
              ...item,
              quantity: Math.min(item.quantity + line.quantity, MAX_ITEM_QUANTITY),
            }
          : item,
      );
    });
  }, []);

  const changeQuantity = useCallback((key: string, delta: number) => {
    setLines((current) =>
      current
        .map((item) =>
          item.key === key
            ? {
                ...item,
                quantity: Math.min(item.quantity + delta, MAX_ITEM_QUANTITY),
              }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeLine = useCallback((key: string) => {
    setLines((current) => current.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => setLines([]), []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      isOpen,
      openCart,
      closeCart,
      addLine,
      changeQuantity,
      removeLine,
      clearCart,
    }),
    [lines, isOpen, openCart, closeCart, addLine, changeQuantity, removeLine, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart harus dipakai di dalam CartProvider.");
  return context;
}
