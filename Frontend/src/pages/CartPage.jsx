import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, getErrorMessage } from '../utils/format';

export function CartPage() {
  const navigate = useNavigate();
  const { cart, selectedIds, loading, calculateSelection, updateQuantity, removeItem, clearCart } =
    useCart();
  const toast = useToast();

  const handleToggleItem = async (productId) => {
    const nextIds = selectedIds.includes(productId)
      ? selectedIds.filter((id) => id !== productId)
      : [...selectedIds, productId];
    try {
      await calculateSelection(nextIds, false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleAll = async () => {
    try {
      if (cart.all_selected) {
        await calculateSelection([], false);
      } else {
        await calculateSelection([], true);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleQtyChange = async (item, delta) => {
    const nextQty = item.quantity + delta;
    if (nextQty < 1) return;
    if (nextQty > item.stock_quantity) {
      toast.error(`Sản phẩm chỉ còn ${item.stock_quantity} chiếc trong kho.`);
      return;
    }
    try {
      await updateQuantity(item.product_id, nextQty);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRemove = async (item) => {
    try {
      await removeItem(item.product_id);
      toast.success(`Đã xóa "${item.name}" khỏi giỏ hàng.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleClear = async () => {
    try {
      await clearCart();
      toast.success('Đã làm trống giỏ hàng.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCheckout = () => {
    if (selectedIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất một sản phẩm để đặt hàng.');
      return;
    }
    navigate('/checkout', { state: { selectedProductIds: selectedIds } });
  };

  if (loading && cart.items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Giỏ hàng của bạn</h1>
        {cart.items.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-sm font-medium text-rose-600 hover:text-rose-700"
          >
            Xóa tất cả
          </button>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="mt-4 text-lg font-semibold text-slate-800">Giỏ hàng của bạn đang trống</p>
          <p className="mt-1 text-sm text-slate-500">
            Hãy khám phá các mẫu laptop phù hợp với nhu cầu của bạn.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
          >
            <span>Xem danh sách laptop</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Items List */}
          <div className="lg:col-span-2 space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between">
              <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cart.all_selected}
                  onChange={handleToggleAll}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                <span>Chọn tất cả sản phẩm khả dụng ({cart.items.length})</span>
              </label>
            </div>

            {cart.items.map((item) => {
              const checked = selectedIds.includes(item.product_id);
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      disabled={!item.is_available}
                      checked={checked}
                      onChange={() => handleToggleItem(item.product_id)}
                      className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                    />
                    <Link
                      to={`/products/${item.product_id}`}
                      className="w-20 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0"
                    >
                      <img
                        src={item.image_url || FALLBACK_LAPTOP_IMAGE}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                        }}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${item.product_id}`}
                        className="font-semibold text-slate-900 hover:text-primary-600 line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {[item.brand_name, item.cpu, item.ram].filter(Boolean).join(' • ')}
                      </p>
                      <p className="text-sm font-bold text-rose-600 mt-1">
                        {formatCurrency(item.price)}
                      </p>
                      {!item.is_available && (
                        <p className="text-xs font-medium text-rose-600 mt-0.5">
                          Sản phẩm tạm ngừng bán hoặc không đủ tồn kho (còn {item.stock_quantity})
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                      <button
                        type="button"
                        disabled={item.quantity <= 1}
                        onClick={() => handleQtyChange(item, -1)}
                        className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-sm font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.stock_quantity}
                        onClick={() => handleQtyChange(item, 1)}
                        className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[110px]">
                      <p className="text-xs text-slate-400">Thành tiền</p>
                      <p className="text-sm font-bold text-slate-900">
                        {formatCurrency(item.subtotal)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(item)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Xóa sản phẩm"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit sticky top-24">
            <h2 className="text-lg font-bold text-slate-900">Tóm tắt đơn hàng</h2>
            <div className="mt-4 space-y-2.5 text-sm border-b border-slate-100 pb-4">
              <div className="flex justify-between text-slate-600">
                <span>Số lượng đã chọn</span>
                <span className="font-semibold text-slate-900">{cart.total_quantity} máy</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Phí vận chuyển</span>
                <span className="font-medium text-emerald-600">Miễn phí</span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Tổng thanh toán</span>
              <span className="text-2xl font-extrabold text-rose-600">
                {formatCurrency(cart.total_amount)}
              </span>
            </div>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleCheckout}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              <span>Tiến hành đặt hàng</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

