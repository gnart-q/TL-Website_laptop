import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartApi } from '../api/commerceApi';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  selected_product_ids: [],
  all_selected: false,
  total_amount: 0,
  total_quantity: 0,
  cart_item_count: 0,
};

export function CartProvider({ children }) {
  const { isAuthenticated, isCustomer } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(
    async (customSelectedIds = null) => {
      if (!isAuthenticated || !isCustomer) {
        setCart(EMPTY_CART);
        setSelectedIds([]);
        return EMPTY_CART;
      }

      setLoading(true);
      try {
        const idsToUse = customSelectedIds ?? selectedIds;
        const params =
          idsToUse.length > 0
            ? { selected_product_ids: idsToUse.join(',') }
            : { select_all: true };

        const res = await cartApi.getCart(params);
        const nextCart = {
          items: res.items || [],
          selected_product_ids: res.selected_product_ids || [],
          all_selected: Boolean(res.all_selected),
          total_amount: Number(res.total_amount || 0),
          total_quantity: Number(res.total_quantity || 0),
          cart_item_count: Number(res.cart_item_count || 0),
        };
        setCart(nextCart);
        setSelectedIds(nextCart.selected_product_ids);
        return nextCart;
      } catch {
        return EMPTY_CART;
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, isCustomer, selectedIds]
  );

  useEffect(() => {
    if (isAuthenticated && isCustomer) {
      fetchCart([]);
    } else {
      setCart(EMPTY_CART);
      setSelectedIds([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isCustomer]);

  const calculateSelection = async (nextIds, selectAll = false) => {
    const res = await cartApi.calculate(
      selectAll ? { select_all: true } : { selected_product_ids: nextIds }
    );
    const nextCart = {
      items: res.items || [],
      selected_product_ids: res.selected_product_ids || [],
      all_selected: Boolean(res.all_selected),
      total_amount: Number(res.total_amount || 0),
      total_quantity: Number(res.total_quantity || 0),
      cart_item_count: Number(res.cart_item_count || 0),
    };
    setCart(nextCart);
    setSelectedIds(nextCart.selected_product_ids);
    return nextCart;
  };

  const addToCart = async (productId, quantity = 1) => {
    const res = await cartApi.addToCart({
      product_id: productId,
      quantity,
      selected_product_ids: [...new Set([...selectedIds, productId])],
    });
    setCart({
      items: res.items || [],
      selected_product_ids: res.selected_product_ids || [],
      all_selected: Boolean(res.all_selected),
      total_amount: Number(res.total_amount || 0),
      total_quantity: Number(res.total_quantity || 0),
      cart_item_count: Number(res.cart_item_count || 0),
    });
    setSelectedIds(res.selected_product_ids || []);
    return res;
  };

  const updateQuantity = async (productId, quantity) => {
    const res = await cartApi.updateItem(productId, {
      quantity,
      selected_product_ids: selectedIds,
    });
    setCart({
      items: res.items || [],
      selected_product_ids: res.selected_product_ids || [],
      all_selected: Boolean(res.all_selected),
      total_amount: Number(res.total_amount || 0),
      total_quantity: Number(res.total_quantity || 0),
      cart_item_count: Number(res.cart_item_count || 0),
    });
    setSelectedIds(res.selected_product_ids || []);
    return res;
  };

  const removeItem = async (productId) => {
    const remainingIds = selectedIds.filter((id) => id !== productId);
    const res = await cartApi.removeItem(productId, {
      selected_product_ids: remainingIds.join(','),
    });
    setCart({
      items: res.items || [],
      selected_product_ids: res.selected_product_ids || [],
      all_selected: Boolean(res.all_selected),
      total_amount: Number(res.total_amount || 0),
      total_quantity: Number(res.total_quantity || 0),
      cart_item_count: Number(res.cart_item_count || 0),
    });
    setSelectedIds(res.selected_product_ids || []);
    return res;
  };

  const clearCart = async () => {
    const res = await cartApi.clearCart();
    setCart(EMPTY_CART);
    setSelectedIds([]);
    return res;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        selectedIds,
        loading,
        fetchCart,
        calculateSelection,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};

