"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CartItem, OrderMode, TableSession } from "@/types/database";

const TABLE_SESSION_KEY = "mie_dower_table_session";
const CART_STORAGE_KEY = "mie_dower_cart";
const ORDER_MODE_KEY = "mie_dower_order_mode";

interface OrderContextValue {
  tableSession: TableSession | null;
  isHydrated: boolean;
  setTableSession: (session: TableSession) => void;
  clearTableSession: () => void;
  cart: CartItem[];
  orderMode: OrderMode;
  setOrderMode: (mode: OrderMode) => void;
  addToCart: (item: Omit<CartItem, "cartItemId">) => void;
  updateCartQty: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
}

const OrderContext = createContext<OrderContextValue | undefined>(undefined);

function buildCartItemKey(item: Omit<CartItem, "cartItemId">): string {
  const addonIds = item.selected_addons
    .map((a) => a.id)
    .sort()
    .join(",");
  return `${item.menu_item_id}__spice:${item.spice_level ?? "none"}__addons:${addonIds}__notes:${item.notes.trim()}`;
}

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [tableSession, setTableSessionState] = useState<TableSession | null>(
    null
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderMode, setOrderModeState] = useState<OrderMode>("dinein");
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedSession = sessionStorage.getItem(TABLE_SESSION_KEY);
        if (savedSession) {
          setTableSessionState(JSON.parse(savedSession) as TableSession);
        }
        const savedCart = sessionStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          setCart(JSON.parse(savedCart) as CartItem[]);
        }
        const savedMode = sessionStorage.getItem(ORDER_MODE_KEY) as OrderMode | null;
        if (savedMode === "dinein" || savedMode === "takeaway") {
          setOrderModeState(savedMode);
        }
      } catch {
        // Ignore storage errors in restricted browsers
      } finally {
        setIsHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const setTableSession = useCallback((session: TableSession) => {
    setTableSessionState((prev) => {
      // If user scanned a different outlet or table, reset cart for safety
      if (
        prev &&
        (prev.outlet_id !== session.outlet_id ||
          prev.table_number !== session.table_number)
      ) {
        setCart([]);
        try {
          sessionStorage.removeItem(CART_STORAGE_KEY);
        } catch {
          // ignore
        }
      }
      return session;
    });
    try {
      sessionStorage.setItem(TABLE_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  }, []);

  const clearTableSession = useCallback(() => {
    setTableSessionState(null);
    try {
      sessionStorage.removeItem(TABLE_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const persistCart = useCallback((next: CartItem[]) => {
    setCart(next);
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const setOrderMode = useCallback((mode: OrderMode) => {
    setOrderModeState(mode);
    try {
      sessionStorage.setItem(ORDER_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (incoming: Omit<CartItem, "cartItemId">) => {
      const key = buildCartItemKey(incoming);
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.cartItemId === key);
        let next: CartItem[];
        if (idx >= 0) {
          next = prev.map((c, i) =>
            i === idx ? { ...c, quantity: c.quantity + incoming.quantity } : c
          );
        } else {
          next = [...prev, { ...incoming, cartItemId: key }];
        }
        try {
          sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const updateCartQty = useCallback(
    (cartItemId: string, delta: number) => {
      setCart((prev) => {
        const next = prev
          .map((item) =>
            item.cartItemId === cartItemId
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0);
        try {
          sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => {
      const next = prev.filter((item) => item.cartItemId !== cartItemId);
      try {
        sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    persistCart([]);
  }, [persistCart]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const addonsTotal = item.selected_addons.reduce(
          (aSum, a) => aSum + a.additional_price,
          0
        );
        return sum + (item.base_price + addonsTotal) * item.quantity;
      }, 0),
    [cart]
  );

  const value = useMemo(
    () => ({
      tableSession,
      isHydrated,
      setTableSession,
      clearTableSession,
      cart,
      orderMode,
      setOrderMode,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotal,
    }),
    [
      tableSession,
      isHydrated,
      setTableSession,
      clearTableSession,
      cart,
      orderMode,
      setOrderMode,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      cartCount,
      cartSubtotal,
    ]
  );

  return (
    <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
  );
}

export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error("useOrder must be used within OrderProvider");
  }
  return ctx;
}
