import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateTime, getErrorMessage } from '../../utils/format';

const INITIAL_STAFF = {
  name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
};

export function AdminStaffsPage() {
  const toast = useToast();

  const [staffs, setStaffs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(INITIAL_STAFF);
  const [saving, setSaving] = useState(false);

  const [historyData, setHistoryData] = useState(null);

  const loadStaffs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getStaffs({ search: search.trim() || undefined });
      setStaffs(res.staffs || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    loadStaffs();
  }, [loadStaffs]);

  const openCreate = () => {
    setEditingStaff(null);
    setForm(INITIAL_STAFF);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditingStaff(s);
    setForm({
      name: s.name || '',
      email: s.email || '',
      password: '',
      phone: s.phone || '',
      address: s.address || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingStaff) {
        await adminApi.updateStaff(editingStaff.id, {
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
        });
        toast.success('Cập nhật nhân viên thành công.');
      } else {
        await adminApi.createStaff({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
        });
        toast.success('Thêm tài khoản nhân viên thành công.');
      }
      setModalOpen(false);
      loadStaffs();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleViewHistory = async (id) => {
    try {
      const res = await adminApi.getStaffById(id);
      setHistoryData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý Nhân viên quản trị (Staff)</h2>
          <p className="text-sm text-slate-500">
            Thêm nhân viên mới và tra cứu lịch sử thao tác xử lý đơn hàng, lập phiếu nhập kho
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm nhân viên</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email, số điện thoại..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Nhân viên</th>
                <th className="px-4 py-3">Liên hệ</th>
                <th className="px-4 py-3">Đơn đã xử lý</th>
                <th className="px-4 py-3">Phiếu nhập đã lập</th>
                <th className="px-4 py-3">Ngày tạo</th>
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
              ) : staffs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Không có nhân viên nào.
                  </td>
                </tr>
              ) : (
                staffs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{s.phone || '—'}</p>
                      <p className="truncate max-w-[200px]">{s.address || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{s.processed_orders || 0}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{s.created_imports || 0}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(s.created_at)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleViewHistory(s.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Xem lịch sử thao tác"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Cập nhật"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingStaff ? 'Cập nhật nhân viên' : 'Thêm tài khoản nhân viên'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              {!editingStaff && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Mật khẩu *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Địa chỉ</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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

      {/* History Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Lịch sử nghiệp vụ: {historyData.staff?.name}
              </h3>
              <button type="button" onClick={() => setHistoryData(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <div>
                <h4 className="font-bold text-slate-900 mb-2">
                  Đơn hàng đã xử lý ({historyData.history?.orders?.length || 0})
                </h4>
                {(!historyData.history?.orders || historyData.history.orders.length === 0) ? (
                  <p className="text-xs text-slate-400">Chưa xử lý đơn hàng nào.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {historyData.history.orders.map((o) => (
                      <div key={o.id} className="p-3 flex justify-between">
                        <div>
                          <span className="font-semibold">Đơn #{o.id}</span> • {o.customer_name}
                          <p className="text-xs text-slate-500">{formatDateTime(o.order_date)}</p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-rose-600">{formatCurrency(o.total_amount)}</span>
                          <p className="text-xs text-slate-500">{o.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-2">
                  Phiếu nhập kho đã lập ({historyData.history?.import_receipts?.length || 0})
                </h4>
                {(!historyData.history?.import_receipts || historyData.history.import_receipts.length === 0) ? (
                  <p className="text-xs text-slate-400">Chưa lập phiếu nhập kho nào.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {historyData.history.import_receipts.map((ir) => (
                      <div key={ir.id} className="p-3 flex justify-between">
                        <div>
                          <span className="font-semibold">Phiếu #{ir.id}</span> • {ir.supplier_name}
                          <p className="text-xs text-slate-500">{formatDateTime(ir.import_date)}</p>
                        </div>
                        <span className="font-bold text-primary-600">{formatCurrency(ir.total_amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
