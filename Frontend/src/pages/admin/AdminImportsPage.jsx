import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, Search, Trash2, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { productApi } from '../../api/catalogApi';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateTime, getErrorMessage } from '../../utils/format';

export function AdminImportsPage() {
  const toast = useToast();

  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailReceipt, setDetailReceipt] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState([{ product_id: '', quantity: 1, unit_cost: '' }]);
  const [saving, setSaving] = useState(false);

  const loadReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getImports({ search: search.trim() || undefined });
      setReceipts(res.import_receipts || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  const loadOptions = useCallback(async () => {
    try {
      const [supRes, prodRes] = await Promise.all([
        adminApi.getSuppliers({ is_active: 'true' }),
        productApi.getAdminProducts({ limit: 100 }),
      ]);
      const supList = supRes.suppliers || [];
      const prodList = prodRes.products || [];
      setSuppliers(supList);
      setProducts(prodList);
      if (supList[0]?.id) {
        setSupplierId((prev) => prev || String(supList[0].id));
      }
      return { supList, prodList };
    } catch {
      return { supList: [], prodList: [] };
    }
  }, []);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const openCreateModal = async () => {
    setNote('');
    setSupplierId(suppliers[0]?.id ? String(suppliers[0].id) : '');
    setItems([
      {
        product_id: products[0]?.id ? String(products[0].id) : '',
        quantity: 1,
        unit_cost: products[0]?.price ? String(Math.round(products[0].price * 0.8)) : '',
      },
    ]);
    setCreateOpen(true);

    const { supList, prodList } = await loadOptions();
    if (supList[0]?.id) {
      setSupplierId((prev) => prev || String(supList[0].id));
    }
    if (prodList[0]?.id) {
      setItems((prev) =>
        prev.map((row, idx) =>
          idx === 0 && !row.product_id
            ? {
                ...row,
                product_id: String(prodList[0].id),
                unit_cost: row.unit_cost || (prodList[0]?.price ? String(Math.round(prodList[0].price * 0.8)) : ''),
              }
            : row
        )
      );
    }
  };

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      {
        product_id: products[0]?.id ? String(products[0].id) : '',
        quantity: 1,
        unit_cost: '',
      },
    ]);
  };

  const removeLineItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateLineItem = (idx, field, val) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const totalPreview = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_cost || 0),
    0
  );

  const handleCreateImport = async (e) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        supplier_id: Number(supplierId),
        note: note.trim() || null,
        items: items.map((i) => ({
          product_id: Number(i.product_id),
          quantity: Number(i.quantity),
          unit_cost: Number(i.unit_cost),
        })),
      };
      const res = await adminApi.createImport(payload);
      toast.success(res.message || 'Lập phiếu nhập kho thành công.');
      setCreateOpen(false);
      await Promise.all([loadReceipts(), loadOptions()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDetail = async (id) => {
    try {
      const res = await adminApi.getImportById(id);
      setDetailReceipt(res.import_receipt);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý Phiếu nhập kho</h2>
          <p className="text-sm text-slate-500">
            Lập phiếu nhập từ nhà cung cấp và tự động cộng tồn kho sản phẩm
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
        >
          <Plus className="w-4 h-4" />
          <span>Lập phiếu nhập kho</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã phiếu, nhà cung cấp, nhân viên..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Mã phiếu</th>
                <th className="px-4 py-3">Nhà cung cấp</th>
                <th className="px-4 py-3">Nhân viên lập</th>
                <th className="px-4 py-3">Tổng SL</th>
                <th className="px-4 py-3">Tổng tiền nhập</th>
                <th className="px-4 py-3">Ngày nhập</th>
                <th className="px-4 py-3 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Đang tải...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Chưa có phiếu nhập kho nào.
                  </td>
                </tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">#{r.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.supplier_name}</td>
                    <td className="px-4 py-3 text-slate-600">{r.staff_name}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{r.total_quantity} máy</td>
                    <td className="px-4 py-3 font-bold text-primary-600">
                      {formatCurrency(r.total_amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(r.import_date)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(r.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Xem chi tiết"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Lập phiếu nhập kho mới</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateImport} className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nhà cung cấp *</label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {suppliers.length === 0 && <option value="">Chưa có NCC hoạt động</option>}
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Ghi chú</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nhập hàng đợt mới..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Danh sách laptop nhập kho</span>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="text-xs font-semibold text-primary-600 hover:underline"
                  >
                    + Thêm dòng sản phẩm
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-slate-50 p-3 rounded-xl border border-slate-200"
                  >
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-medium text-slate-600 mb-1">Laptop</label>
                      <select
                        required
                        value={item.product_id}
                        onChange={(e) => updateLineItem(idx, 'product_id', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Tồn: {p.stock_quantity})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">Số lượng</label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateLineItem(idx, 'quantity', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-medium text-slate-600 mb-1">Đơn giá nhập</label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={item.unit_cost}
                        onChange={(e) => updateLineItem(idx, 'unit_cost', e.target.value)}
                        placeholder="VNĐ"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                      />
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <span className="font-semibold text-slate-700">Tổng giá trị phiếu nhập:</span>
                <span className="text-xl font-extrabold text-primary-600">
                  {formatCurrency(totalPreview)}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-primary-600 text-white font-semibold hover:bg-primary-700"
                >
                  {saving ? 'Đang lưu...' : 'Xác nhận nhập kho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Chi tiết phiếu nhập #{detailReceipt.id}
              </h3>
              <button type="button" onClick={() => setDetailReceipt(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-xs text-slate-500 block">Nhà cung cấp</span>
                  <span className="font-semibold text-slate-900">{detailReceipt.supplier_name}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Nhân viên lập phiếu</span>
                  <span className="font-semibold text-slate-900">{detailReceipt.staff_name}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Ngày nhập</span>
                  <span className="font-semibold text-slate-900">
                    {formatDateTime(detailReceipt.import_date)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Ghi chú</span>
                  <span className="font-semibold text-slate-900">{detailReceipt.note || '—'}</span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {detailReceipt.details?.map((d) => (
                  <div key={d.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{d.product_name}</p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(d.unit_cost)} × {d.quantity}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">{formatCurrency(d.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="font-semibold text-slate-700">Tổng tiền phiếu nhập</span>
                <span className="text-xl font-extrabold text-primary-600">
                  {formatCurrency(detailReceipt.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
