import { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, Pencil, Search, Unlock, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useToast } from '../../context/ToastContext';
import {
  ORDER_STATUS_META,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../../utils/format';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdminCustomersPage() {
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailData, setDetailData] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', address: '' });
  const [saving, setSaving] = useState(false);

  const [lockTarget, setLockTarget] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getCustomers({
        search: search.trim() || undefined,
        is_active: statusFilter || undefined,
      });
      setCustomers(res.customers || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleOpenDetail = async (id) => {
    try {
      const res = await adminApi.getCustomerById(id);
      setDetailData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openEdit = (c) => {
    setEditTarget(c);
    setEditForm({
      name: c.name || '',
      phone: c.phone || '',
      address: c.address || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await adminApi.updateCustomer(editTarget.id, {
        name: editForm.name.trim(),
        phone: editForm.phone.trim() || null,
        address: editForm.address.trim() || null,
      });
      toast.success('Cập nhật thông tin khách hàng thành công.');
      setEditTarget(null);
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleLock = async () => {
    if (!lockTarget) return;
    try {
      const nextActive = !lockTarget.is_active;
      const res = await adminApi.updateCustomerStatus(lockTarget.id, nextActive);
      toast.success(res.message || 'Cập nhật trạng thái tài khoản thành công.');
      setLockTarget(null);
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setLockTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Quản lý Khách hàng</h2>
        <p className="text-sm text-slate-500">
          Xem danh sách, lịch sử mua hàng, cập nhật thông tin và khóa/mở khóa tài khoản
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email, số điện thoại..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đang hoạt động</option>
          <option value="false">Đã khóa</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Liên hệ</th>
                <th className="px-4 py-3">Số đơn hàng</th>
                <th className="px-4 py-3">Tổng chi tiêu</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Đang tải...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Không có khách hàng nào.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{c.phone || '—'}</p>
                      <p className="truncate max-w-[200px]">{c.address || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{c.total_orders || 0}</td>
                    <td className="px-4 py-3 font-bold text-primary-600">
                      {formatCurrency(c.total_spent)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          c.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {c.is_active ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(c.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Xem lịch sử mua hàng"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Cập nhật thông tin"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLockTarget(c)}
                        className={`p-2 rounded-lg ${
                          c.is_active
                            ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                            : 'text-emerald-600 hover:bg-emerald-50'
                        }`}
                        title={c.is_active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                      >
                        {c.is_active ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Cập nhật thông tin khách hàng</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Địa chỉ</label>
                <textarea
                  rows={2}
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-primary-600 text-white font-semibold hover:bg-primary-700"
                >
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Khách hàng: {detailData.customer?.name}
              </h3>
              <button type="button" onClick={() => setDetailData(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <p><span className="text-slate-500">Email:</span> <strong>{detailData.customer?.email}</strong></p>
                <p><span className="text-slate-500">SĐT:</span> <strong>{detailData.customer?.phone || '—'}</strong></p>
                <p className="sm:col-span-2"><span className="text-slate-500">Địa chỉ:</span> <strong>{detailData.customer?.address || '—'}</strong></p>
              </div>

              <h4 className="font-bold text-slate-900">Lịch sử đơn hàng ({detailData.orders?.length || 0})</h4>
              {(!detailData.orders || detailData.orders.length === 0) ? (
                <p className="text-slate-400 text-center py-4">Khách hàng chưa có đơn hàng nào.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {detailData.orders.map((o) => {
                    const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pending;
                    return (
                      <div key={o.id} className="p-3.5 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-900">Đơn #{o.id}</p>
                          <p className="text-xs text-slate-500">{formatDateTime(o.order_date)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-rose-600">{formatCurrency(o.total_amount)}</p>
                          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.className}`}>
                            {st.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(lockTarget)}
        title={lockTarget?.is_active ? 'Khóa tài khoản khách hàng?' : 'Mở khóa tài khoản khách hàng?'}
        message={
          lockTarget?.is_active
            ? `Khách hàng "${lockTarget?.name}" (${lockTarget?.email}) sẽ không thể đăng nhập hay đặt hàng cho đến khi được mở khóa.`
            : `Mở khóa để "${lockTarget?.name}" có thể đăng nhập và mua hàng bình thường.`
        }
        confirmLabel={lockTarget?.is_active ? 'Khóa tài khoản' : 'Mở khóa'}
        danger={Boolean(lockTarget?.is_active)}
        onConfirm={handleConfirmToggleLock}
        onCancel={() => setLockTarget(null)}
      />
    </div>
  );
}
