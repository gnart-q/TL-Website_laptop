import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Eye, Package, RefreshCw, Truck, X } from 'lucide-react';
import { orderApi, paymentApi } from '../api/commerceApi';
import { useToast } from '../context/ToastContext';
import {
  FALLBACK_LAPTOP_IMAGE,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../utils/format';

export function MyOrdersPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderApi.getMyOrders();
      setOrders(res.orders || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleOpenDetail = async (orderId) => {
    setLoadingDetail(true);
    try {
      const res = await orderApi.getOrderById(orderId);
      setSelectedOrder(res.order);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleRetryOnlinePayment = async (order) => {
    try {
      const res = await paymentApi.createPaymentUrl({
        order_id: order.id,
        payment_method: order.payment_method,
      });
      if (res.is_mock_sandbox) {
        const urlObj = new URL(res.payment_url);
        navigate(`/payment/sandbox${urlObj.search}`);
      } else {
        window.location.href = res.payment_url;
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSwitchCod = async (orderId) => {
    try {
      const res = await orderApi.switchToCod(orderId);
      toast.success(res.message || 'Đã chuyển sang thanh toán COD.');
      await loadOrders();
      if (selectedOrder?.id === orderId) {
        handleOpenDetail(orderId);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đơn hàng của tôi</h1>
          <p className="text-sm text-slate-500">Theo dõi trạng thái xử lý và thanh toán đơn hàng</p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Làm mới</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Package className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="mt-4 text-lg font-semibold text-slate-800">Bạn chưa có đơn hàng nào</p>
          <Link
            to="/products"
            className="inline-block mt-4 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold"
          >
            Mua sắm ngay
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
            const payMeta = PAYMENT_STATUS_META[order.payment_status] || PAYMENT_STATUS_META.unpaid;
            const canPayOnline =
              order.status === 'pending' &&
              order.payment_method !== 'COD' &&
              order.payment_status !== 'paid';

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-bold text-slate-900">Đơn hàng #{order.id}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${payMeta.className}`}>
                      {payMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Ngày đặt: {formatDateTime(order.order_date)} • {order.total_quantity} sản phẩm •{' '}
                    {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
                  </p>
                  <p className="text-xs text-slate-600">
                    Giao đến: {order.shipping_address} ({order.recipient_phone})
                  </p>
                  {order.status === 'confirmed' && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>Đơn hàng sẽ sớm được giao đến tay bạn</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 justify-between lg:justify-end">
                  <div className="text-left lg:text-right mr-2">
                    <span className="text-xs text-slate-400 block">Tổng tiền</span>
                    <span className="text-lg font-extrabold text-rose-600">
                      {formatCurrency(order.total_amount)}
                    </span>
                  </div>

                  {canPayOnline && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRetryOnlinePayment(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Thanh toán</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchCod(order.id)}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Đổi sang COD
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenDetail(order.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Chi tiết</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {(selectedOrder || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {selectedOrder ? `Chi tiết đơn hàng #${selectedOrder.id}` : 'Đang tải...'}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="p-10 text-center text-sm text-slate-500">Đang tải chi tiết...</div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500">Ngày đặt hàng</p>
                    <p className="font-semibold text-slate-900">{formatDateTime(selectedOrder.order_date)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Phương thức thanh toán</p>
                    <p className="font-semibold text-slate-900">
                      {PAYMENT_METHOD_LABELS[selectedOrder.payment_method]}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Số điện thoại nhận</p>
                    <p className="font-semibold text-slate-900">{selectedOrder.recipient_phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Địa chỉ giao hàng</p>
                    <p className="font-semibold text-slate-900">{selectedOrder.shipping_address}</p>
                  </div>
                  {selectedOrder.transaction_id && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">Mã giao dịch</p>
                      <p className="font-mono font-semibold text-slate-900">{selectedOrder.transaction_id}</p>
                    </div>
                  )}
                </div>

                {selectedOrder.status === 'confirmed' && (
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                    <Truck className="w-4 h-4 shrink-0" />
                    <span>Đơn hàng sẽ sớm được giao đến tay bạn</span>
                  </div>
                )}

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedOrder.items?.map((item) => (
                    <div key={item.id} className="p-3.5 flex items-center gap-3 bg-white">
                      <img
                        src={item.image_url || FALLBACK_LAPTOP_IMAGE}
                        alt={item.product_name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                        }}
                        className="w-14 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/products/${item.product_id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-primary-600"
                        >
                          {item.product_name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {formatCurrency(item.unit_cost)} × {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2">
                  <span className="font-semibold text-slate-700">Tổng giá trị đơn hàng</span>
                  <span className="text-xl font-extrabold text-rose-600">
                    {formatCurrency(selectedOrder.total_amount)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

