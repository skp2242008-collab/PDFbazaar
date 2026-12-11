"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";
import type { SessionUser } from "@/lib/auth/session";
import type { PublicProductItem } from "@/lib/queries/catalog";

const CheckoutModal = dynamic(
  () => import("@/components/store/CheckoutModal"),
  { ssr: false }
);

const LOCAL_CART_KEY = "pdfbazaar_cart_v1";

interface AppContextValue {
  user: SessionUser | null;
  cartItems: PublicProductItem[];
  cartLoading: boolean;
  isInCart: (productId: string) => boolean;
  addToCart: (product: PublicProductItem) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  openCheckout: (items: PublicProductItem[]) => void;
  logout: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readLocalCartIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function writeLocalCartIds(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    if (ids.length === 0) {
      window.localStorage.removeItem(LOCAL_CART_KEY);
    } else {
      window.localStorage.setItem(
        LOCAL_CART_KEY,
        JSON.stringify(Array.from(new Set(ids)))
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function AppProvider({
  initialUser,
  children,
}: {
  initialUser: SessionUser | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);
  const [cartItems, setCartItems] = useState<PublicProductItem[]>([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [checkoutItems, setCheckoutItems] = useState<PublicProductItem[] | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    try {
      if (user) {
        const localIds = readLocalCartIds();
        if (localIds.length > 0) {
          const mergeRes = await fetch("/api/cart/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productIds: localIds }),
          });
          if (mergeRes.ok) {
            const data = (await mergeRes.json()) as {
              items: PublicProductItem[];
            };
            writeLocalCartIds([]);
            setCartItems(data.items || []);
            return;
          }
        }

        const res = await fetch("/api/cart", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { items: PublicProductItem[] };
          setCartItems(data.items || []);
        }
      } else {
        const localIds = readLocalCartIds();
        if (localIds.length === 0) {
          setCartItems([]);
          return;
        }
        const res = await fetch("/api/cart/hydrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productIds: localIds }),
        });
        if (res.ok) {
          const data = (await res.json()) as { items: PublicProductItem[] };
          const items = data.items || [];
          setCartItems(items);
          writeLocalCartIds(items.map((i) => i._id));
        }
      }
    } catch {
      // Fail gracefully without breaking storefront
    } finally {
      setCartLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const isInCart = useCallback(
    (productId: string) => cartItems.some((item) => item._id === productId),
    [cartItems]
  );

  const addToCart = useCallback(
    async (product: PublicProductItem) => {
      if (user) {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: product._id }),
        });
        if (res.ok) {
          const data = (await res.json()) as { items: PublicProductItem[] };
          setCartItems(data.items || []);
          showToast(`Added "${product.title}" to cart`);
        } else {
          showToast("Could not add item to cart");
        }
      } else {
        const nextIds = Array.from(
          new Set([...readLocalCartIds(), product._id])
        );
        writeLocalCartIds(nextIds);
        setCartItems((prev) =>
          prev.some((i) => i._id === product._id) ? prev : [...prev, product]
        );
        showToast(`Added "${product.title}" to cart`);
      }
    },
    [user, showToast]
  );

  const removeFromCart = useCallback(
    async (productId: string) => {
      if (user) {
        const res = await fetch(
          `/api/cart?productId=${encodeURIComponent(productId)}`,
          { method: "DELETE" }
        );
        if (res.ok) {
          const data = (await res.json()) as { items: PublicProductItem[] };
          setCartItems(data.items || []);
          showToast("Removed from cart");
        }
      } else {
        const nextIds = readLocalCartIds().filter((id) => id !== productId);
        writeLocalCartIds(nextIds);
        setCartItems((prev) => prev.filter((item) => item._id !== productId));
        showToast("Removed from cart");
      }
    },
    [user, showToast]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartItems([]);
    window.location.href = "/";
  }, []);

  const openCheckout = useCallback((items: PublicProductItem[]) => {
    setCheckoutItems(items);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      cartItems,
      cartLoading,
      isInCart,
      addToCart,
      removeFromCart,
      refreshCart,
      openCheckout,
      logout,
      toast,
      showToast,
    }),
    [
      user,
      cartItems,
      cartLoading,
      isInCart,
      addToCart,
      removeFromCart,
      refreshCart,
      openCheckout,
      logout,
      toast,
      showToast,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {checkoutItems && checkoutItems.length > 0 && (
        <CheckoutModal
          items={checkoutItems}
          user={user}
          onClose={() => setCheckoutItems(null)}
          onSuccess={async () => {
            if (!user) {
              const boughtIds = new Set(checkoutItems.map((i) => i._id));
              const remaining = readLocalCartIds().filter(
                (id) => !boughtIds.has(id)
              );
              writeLocalCartIds(remaining);
            }
            await refreshCart();
            setCheckoutItems(null);
          }}
        />
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-3 z-50 rounded-xl bg-[#112D4E] px-4 py-2.5 text-sm font-medium text-white shadow-lg sm:right-4"
        >
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
