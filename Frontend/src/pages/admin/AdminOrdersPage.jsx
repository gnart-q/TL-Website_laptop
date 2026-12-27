import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, Search, X, XCircle } from 'lucide-react';
import { orderApi } from '../../api/commerceApi';
import { useToast } from '../../context/ToastContext';
import {
  FALLBACK_LAPTOP_IMAGE,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../../utils/format';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdminOrdersPage() {
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailOrder, setDetailOrder] = useState(null);
  const [actionConfirm, setActionConfirm] = useState(null); // { order, nextStatus }

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderApi.getAllOrders({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setOrders(res.orders || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleOpenDetail = async (id) => {
    try {
      const res = await orderApi.getOrderById(id);
      setDetailOrder(res.order);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleUpdateStatus = async () => {
    if (!actionConfirm) return;
    try {
      const res = await orderApi.updateOrderStatus(
        actionConfirm.order.id,
        actionConfirm.nextStatus
      );
      toast.success(res.message || 'Cập nhật trạng thái đơn hàng thành công.');
      setActionConfirm(null);
      loadOrders();
      window.dispatchEvent(new Event('orders:updated'));
      if (detailOrder?.id === actionConfirm.order.id) {
        handleOpenDetail(actionConfirm.order.id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
      setActionConfirm(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Quản lý đơn hàng</h2>
        <p className="text-sm text-slate-500">Xem chi tiết, xác nhận hoặc hủy đơn hàng</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã đơn, tên khách, SĐT, mã giao dịch..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ xác nhận</option>
          <option value="confirmed">Đã xác nhận</option>
          <option value="cancelled">Đã hủy</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Mã đơn</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Thanh toán</th>
                <th className="px-4 py-3">Tổng tiền</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Nhân viên XL</th>
                <th className="px-4 py-3">Ngày đặt</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Đang tải danh sách đơn hàng...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Không có đơn hàng nào.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pending;
                  const pay = PAYMENT_STATUS_META[o.payment_status] || PAYMENT_STATUS_META.unpaid;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">#{o.id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{o.customer_name}</p>
                        <p className="text-xs text-slate-500">{o.recipient_phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">{o.payment_method}</p>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${pay.className}`}>
                          {pay.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-rose-600 whitespace-nowrap">
                        {formatCurrency(o.total_amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${st.className}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {o.staff_name || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(o.order_date)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(o.id)}
                          className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {o.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setActionConfirm({ order: o, nextStatus: 'confirmed' })
                              }
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"
                              title="Xác nhận đơn"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActionConfirm({ order: o, nextStatus: 'cancelled' })
                              }
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Hủy đơn"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Chi tiết đơn hàng #{detailOrder.id}</h3>
              <button type="button" onClick={() => setDetailOrder(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-xs text-slate-500 block">Khách hàng</span>
                  <span className="font-semibold text-slate-900">
                    {detailOrder.customer?.name} ({detailOrder.customer?.email})
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Người nhận / SĐT</span>
                  <span className="font-semibold text-slate-900">{detailOrder.recipient_phone}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-slate-500 block">Địa chỉ giao hàng</span>
                  <span className="font-semibold text-slate-900">{detailOrder.shipping_address}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Thanh toán</span>
                  <span className="font-semibold text-slate-900">
                    {PAYMENT_METHOD_LABELS[detailOrder.payment_method]} ({detailOrder.payment_status})
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Nhân viên xử lý</span>
                  <span className="font-semibold text-slate-900">{detailOrder.staff_name || 'Chưa gán'}</span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {detailOrder.items?.map((item) => (
                  <div key={item.id} className="p-3 flex items-center gap-3">
                    <img
                      src={item.image_url || FALLBACK_LAPTOP_IMAGE}
                      alt={item.product_name}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                      }}
                      className="w-12 h-10 rounded-lg object-cover bg-slate-100"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{item.product_name}</p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(item.unit_cost)} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">{formatCurrency(item.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="font-semibold text-slate-700">Tổng thanh toán</span>
                <span className="text-xl font-extrabold text-rose-600">
                  {formatCurrency(detailOrder.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(actionConfirm)}
        title={
          actionConfirm?.nextStatus === 'confirmed'
            ? `Xác nhận đơn hàng #${actionConfirm?.order?.id}?`
            : `Hủy đơn hàng #${actionConfirm?.order?.id}?`
        }
        message={
          actionConfirm?.nextStatus === 'confirmed'
            ? 'Đơn hàng sẽ chuyển sang trạng thái Đã xác nhận và ghi nhận nhân viên xử lý.'
            : 'Hủy đơn hàng sẽ tự động hoàn lại số lượng tồn kho (nếu tồn kho đã được trừ).'
        }
        confirmLabel={actionConfirm?.nextStatus === 'confirmed' ? 'Xác nhận đơn' : 'Hủy đơn hàng'}
        danger={actionConfirm?.nextStatus === 'cancelled'}
        onConfirm={handleUpdateStatus}
        onCancel={() => setActionConfirm(null)}
      />
    </div>
  );
}

