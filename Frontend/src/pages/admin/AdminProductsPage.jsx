import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, X } from 'lucide-react';
import { brandApi, categoryApi, productApi } from '../../api/catalogApi';
import { useToast } from '../../context/ToastContext';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, getErrorMessage } from '../../utils/format';
import { Pagination } from '../../components/Pagination';
import { ConfirmModal } from '../../components/ConfirmModal';
import { ImageUrlField } from '../../components/ImageUrlField';

const INITIAL_FORM = {
  name: '',
  brand_id: '',
  category_id: '',
  price: '',
  cpu: '',
  ram: '',
  storage: '',
  gpu: '',
  screen: '',
  desc: '',
  image_url: '',
  stock_quantity: 0,
  is_active: true,
};

export function AdminProductsPage() {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [confirmToggle, setConfirmToggle] = useState(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [bRes, cRes] = await Promise.all([brandApi.getAll(), categoryApi.getAll()]);
      setBrands(bRes.brands || []);
      setCategories(cRes.categories || []);
    } catch {
      // ignore
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productApi.getAdminProducts({
        search: search.trim() || undefined,
        page,
        limit: 10,
      });
      setProducts(res.products || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, page, toast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreateModal = () => {
    setEditingId(null);
    setUploadingImage(false);
    setForm({
      ...INITIAL_FORM,
      brand_id: brands[0]?.id ? String(brands[0].id) : '',
      category_id: categories[0]?.id ? String(categories[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p.id);
    setUploadingImage(false);
    setForm({
      name: p.name || '',
      brand_id: String(p.brand_id || ''),
      category_id: String(p.category_id || ''),
      price: String(p.price ?? ''),
      cpu: p.cpu || '',
      ram: p.ram || '',
      storage: p.storage || '',
      gpu: p.gpu || '',
      screen: p.screen || '',
      desc: p.desc || '',
      image_url: p.image_url || '',
      stock_quantity: p.stock_quantity ?? 0,
      is_active: Boolean(p.is_active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        brand_id: Number(form.brand_id),
        category_id: Number(form.category_id),
        price: Number(form.price),
        stock_quantity: editingId ? Number(form.stock_quantity) : 0,
      };
      if (editingId) {
        await productApi.updateProduct(editingId, payload);
        toast.success('Cập nhật sản phẩm thành công.');
      } else {
        await productApi.createProduct(payload);
        toast.success('Thêm sản phẩm mới thành công.');
      }
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmToggle) return;
    try {
      const nextStatus = !confirmToggle.is_active;
      const res = await productApi.updateProductStatus(confirmToggle.id, nextStatus);
      toast.success(res.message || 'Cập nhật trạng thái sản phẩm thành công.');
      setConfirmToggle(null);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý sản phẩm Laptop</h2>
          <p className="text-sm text-slate-500">Tổng số {pagination.total || 0} mẫu laptop trong hệ thống</p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm laptop mới</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên laptop, CPU, GPU..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Thương hiệu / Danh mục</th>
                <th className="px-4 py-3">Cấu hình</th>
                <th className="px-4 py-3">Giá bán</th>
                <th className="px-4 py-3">Tồn kho</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Đang tải danh sách sản phẩm...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Không có sản phẩm nào.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image_url || FALLBACK_LAPTOP_IMAGE}
                          alt={p.name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                          }}
                          className="w-12 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                        <span className="font-semibold text-slate-900 line-clamp-2 max-w-[220px]">
                          {p.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{p.brand_name}</p>
                      <p>{p.category_name}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px]">
                      <p className="truncate">{p.cpu}</p>
                      <p className="truncate">{[p.ram, p.storage].filter(Boolean).join(' • ')}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-rose-600 whitespace-nowrap">
                      {formatCurrency(p.price)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.stock_quantity}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.is_active ? 'Đang bán' : 'Ngừng bán'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                        title="Sửa thông tin"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmToggle(p)}
                        className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                        title={p.is_active ? 'Ẩn / Ngừng kinh doanh' : 'Kích hoạt bán lại'}
                      >
                        {p.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} />

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Cập nhật thông tin Laptop' : 'Thêm Laptop mới'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tên sản phẩm *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Thương hiệu *</label>
                  <select
                    required
                    value={form.brand_id}
                    onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Danh mục *</label>
                  <select
                    required
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Giá bán (VNĐ) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Số lượng tồn kho</label>
                  <input
                    type="number"
                    disabled
                    readOnly
                    value={editingId ? form.stock_quantity : 0}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    {editingId
                      ? 'Thay đổi tự động khi lập phiếu nhập kho hoặc có đơn hàng.'
                      : 'Mặc định là 0, sẽ tự động tăng khi lập phiếu nhập kho.'}
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">CPU</label>
                  <input
                    type="text"
                    value={form.cpu}
                    onChange={(e) => setForm({ ...form, cpu: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">RAM</label>
                  <input
                    type="text"
                    value={form.ram}
                    onChange={(e) => setForm({ ...form, ram: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Ổ cứng (Storage)</label>
                  <input
                    type="text"
                    value={form.storage}
                    onChange={(e) => setForm({ ...form, storage: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Card đồ họa (GPU)</label>
                  <input
                    type="text"
                    value={form.gpu}
                    onChange={(e) => setForm({ ...form, gpu: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Màn hình</label>
                <input
                  type="text"
                  value={form.screen}
                  onChange={(e) => setForm({ ...form, screen: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <ImageUrlField
                label="Hình ảnh sản phẩm (nhập URL hoặc chọn file)"
                value={form.image_url}
                onChange={(url) => setForm((prev) => ({ ...prev, image_url: url }))}
                onUpload={(data) => productApi.uploadImage(data)}
                onUploadingChange={setUploadingImage}
              />

              <div>
                <label className="block font-medium text-slate-700 mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={form.desc}
                  onChange={(e) => setForm({ ...form, desc: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-primary-600"
                />
                <span>Đang kinh doanh (Hiển thị cho khách hàng)</span>
              </label>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-5 py-2 rounded-xl bg-primary-600 text-white font-semibold hover:bg-primary-700 disabled:opacity-60"
                >
                  {saving ? 'Đang lưu...' : 'Lưu sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmToggle)}
        title={confirmToggle?.is_active ? 'Ngừng kinh doanh sản phẩm?' : 'Mở bán lại sản phẩm?'}
        message={
          confirmToggle?.is_active
            ? `Bạn có chắc chắn muốn ẩn "${confirmToggle?.name}" khỏi website (xóa mềm để bảo toàn lịch sử đơn hàng)?`
            : `Kích hoạt hiển thị và mở bán lại "${confirmToggle?.name}"?`
        }
        confirmLabel={confirmToggle?.is_active ? 'Ngừng bán' : 'Mở bán'}
        danger={Boolean(confirmToggle?.is_active)}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setConfirmToggle(null)}
      />
    </div>
  );
}

