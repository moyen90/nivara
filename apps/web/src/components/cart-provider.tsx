'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const CART_STORAGE_KEY = 'nivara-cart';

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  categoryName: string;
  variantId: string;
  variantName: string;
  size: string | null;
  color: string | null;
  pricePoisha: string;
  imageUrl: string | null;
  imageAlt: string;
  quantity: number;
}

type NewCartItem = Omit<CartItem, 'quantity'>;

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  isReady: boolean;
  error: string;
  addItem: (item: NewCartItem) => void;
  clearCart: () => void;
  updateQuantity: (
    productId: string,
    variantId: string,
    quantity: number,
  ) => void;
  removeItem: (productId: string, variantId: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false;
  if (
    !('productId' in value) ||
    !('slug' in value) ||
    !('name' in value) ||
    !('categoryName' in value) ||
    !('variantId' in value) ||
    !('variantName' in value) ||
    !('size' in value) ||
    !('color' in value) ||
    !('pricePoisha' in value) ||
    !('imageUrl' in value) ||
    !('imageAlt' in value) ||
    !('quantity' in value)
  ) {
    return false;
  }

  return (
    typeof value.productId === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.name === 'string' &&
    typeof value.categoryName === 'string' &&
    typeof value.variantId === 'string' &&
    typeof value.variantName === 'string' &&
    (typeof value.size === 'string' || value.size === null) &&
    (typeof value.color === 'string' || value.color === null) &&
    typeof value.pricePoisha === 'string' &&
    /^\d+$/.test(value.pricePoisha) &&
    (typeof value.imageUrl === 'string' || value.imageUrl === null) &&
    typeof value.imageAlt === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0
  );
}

function parseCart(value: string | null): CartItem[] {
  if (value === null) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isCartItem)) {
    throw new Error('The saved cart has invalid data.');
  }
  return parsed;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      setItems(parseCart(window.localStorage.getItem(CART_STORAGE_KEY)));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Could not load the saved cart.',
      );
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save your cart.',
      );
    }
  }, [isReady, items]);

  const addItem = useCallback((item: NewCartItem) => {
    setError('');
    setItems((currentItems) => {
      const existing = currentItems.find(
        (currentItem) =>
          currentItem.productId === item.productId &&
          currentItem.variantId === item.variantId,
      );
      if (!existing) return [...currentItems, { ...item, quantity: 1 }];
      return currentItems.map((currentItem) =>
        currentItem.productId === item.productId &&
        currentItem.variantId === item.variantId
          ? { ...item, quantity: currentItem.quantity + 1 }
          : currentItem,
      );
    });
  }, []);

  const updateQuantity = useCallback(
    (productId: string, variantId: string, quantity: number) => {
      setError('');
      setItems((currentItems) =>
        currentItems.map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity: Math.max(1, quantity) }
            : item,
        ),
      );
    },
    [],
  );

  const clearCart = useCallback(() => {
    setError('');
    setItems([]);
  }, []);

  const removeItem = useCallback((productId: string, variantId: string) => {
    setError('');
    setItems((currentItems) =>
      currentItems.filter(
        (item) => item.productId !== productId || item.variantId !== variantId,
      ),
    );
  }, []);

  const value = useMemo(
    () => ({
      items,
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      isReady,
      error,
      addItem,
      clearCart,
      updateQuantity,
      removeItem,
    }),
    [addItem, clearCart, error, isReady, items, removeItem, updateQuantity],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return context;
}
