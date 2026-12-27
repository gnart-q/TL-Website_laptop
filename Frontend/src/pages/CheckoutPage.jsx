import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, MapPin, Phone, ShieldCheck, User, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { orderApi } from '../api/commerceApi';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, getErrorMessage } from '../utils/format';

const PAYMENT_OPTIONS = [
  {
    id: 'COD',
    title: 'Thanh toán khi nhận hàng (COD)',
    desc: 'Kiểm tra máy và thanh toán tiền mặt trực tiếp cho nhân viên giao hàng.',
    icon: Banknote,
  },
  {
    id: 'VNPAY',
    title: 'Cổng thanh toán VNPay (Sandbox)',
    desc: 'Thanh toán trực tuyến qua thẻ ATM nội địa, thẻ quốc tế hoặc VNPAY-QR.',
    icon: CreditCard,
  },
  {
    id: 'MOMO',
    title: 'Ví điện tử MoMo (Sandbox)',
    desc: 'Thanh toán nhanh qua ví điện tử MoMo với chữ ký xác thực giao dịch.',
    icon: Wallet,
  },
];

export function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, selectedIds, fetchCart } = useCart();
  const toast = useToast();

  const targetIds = useMemo(() => {
    const fromState = location.state?.selectedProductIds;
    if (Array.isArray(fromState) && fromState.length > 0) return fromState;
    return selectedIds;
  }, [location.state, selectedIds]);

  const checkoutItems = useMemo(() => {
    if (targetIds.length === 0) return [];
    return cart.items.filter((i) => targetIds.includes(i.product_id) && i.is_available);
  }, [cart.items, targetIds]);

  const totalAmount = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + Number(item.subtotal || 0), 0),
    [checkoutItems]
  );

  const [shippingAddress, setShippingAddress] = useState(user?.address || '');
  const [recipientPhone, setRecipientPhone] = useState(user?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!shippingAddress && user?.address) setShippingAddress(user.address);
    if (!recipientPhone && user?.phone) setRecipientPhone(user.phone);
  }, [user, shippingAddress, recipientPhone]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (checkoutItems.length === 0) {
      toast.error('Không có sản phẩm hợp lệ để đặt hàng.');
      return;
    }
    if (!shippingAddress.trim() || !recipientPhone.trim()) {
      toast.error('Vui lòng nhập đầy đủ địa chỉ giao hàng và số điện thoại người nhận.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await orderApi.createOrder({
        selected_product_ids: checkoutItems.map((i) => i.product_id),
        payment_method: paymentMethod,
        shipping_address: shippingAddress.trim(),
        recipient_phone: recipientPhone.trim(),
      });

      if (paymentMethod === 'COD') {
        await fetchCart([]);
        toast.success(res.message || 'Đặt hàng COD thành công!');
        navigate('/my-orders', { replace: true });
        return;
      }

      if (res.payment?.payment_url) {
        if (res.payment.is_mock_sandbox) {
          const urlObj = new URL(res.payment.payment_url);
          navigate(`/payment/sandbox${urlObj.search}`, { replace: true });
        } else {
          window.location.href = res.payment.payment_url;
        }
      } else {
        navigate('/my-orders', { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tạo đơn hàng.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (checkoutItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-10">
          <p className="text-lg font-semibold text-slate-800">
            Chưa có sản phẩm nào được chọn để thanh toán
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Vui lòng quay lại giỏ hàng và chọn sản phẩm bạn muốn đặt mua.
          </p>
          <Link
            to="/cart"
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
          >
            Quay lại giỏ hàng
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Xác nhận đặt hàng</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Receiver Info */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Thông tin người nhận hàng</h2>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-sm">
              <User className="w-4 h-4 text-primary-600" />
              <span className="text-slate-600">Khách hàng:</span>
              <span className="font-semibold text-slate-900">{user?.name}</span>
              <span className="text-slate-400">({user?.email})</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Số điện thoại nhận hàng <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="0987654321"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Địa chỉ giao hàng <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Phương thức thanh toán</h2>
            <div className="space-y-3">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-all ${
                      active
                        ? 'border-primary-600 bg-primary-50/50 ring-1 ring-primary-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={opt.id}
                      checked={active}
                      onChange={() => setPaymentMethod(opt.id)}
                      className="mt-1 text-primary-600 focus:ring-primary-500"
                    />
                    <div className="p-2 rounded-lg bg-white border border-slate-200 text-primary-600">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">{opt.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit sticky top-24 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Sản phẩm đặt mua</h2>

          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
            {checkoutItems.map((item) => (
              <div key={item.product_id} className="py-3 flex items-center gap-3">
                <img
                  src={item.image_url || FALLBACK_LAPTOP_IMAGE}
                  alt={item.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                  }}
                  className="w-12 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatCurrency(item.price)} × {item.quantity}
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-900">
                  {formatCurrency(item.subtotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Tạm tính</span>
              <span>{formatCurrency(totalAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Vận chuyển</span>
              <span className="text-emerald-600 font-medium">Miễn phí</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-900">Tổng cộng</span>
              <span className="text-2xl font-extrabold text-rose-600">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Đang xử lý đơn hàng...' : 'Xác nhận đặt hàng'}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Giao dịch được bảo mật & kiểm tra tồn kho tự động</span>
          </div>
        </div>
      </form>
    </div>
  );
}

