import { useCallback, useEffect, useState } from 'react';
import { Laptop, Pencil, Plus, Trash2, X } from 'lucide-react';
import { brandApi, categoryApi } from '../../api/catalogApi';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, resolveImageUrl } from '../../utils/format';
import { ConfirmModal } from '../../components/ConfirmModal';
import { ImageUrlField } from '../../components/ImageUrlField';

export function AdminCatalogPage() {
  const toast = useToast();

  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal state: { type: 'brand' | 'category', item?: object }
  const [modal, setModal] = useState(null);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [img, setImg] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes] = await Promise.all([brandApi.getAll(), categoryApi.getAll()]);
      setBrands(bRes.brands || []);
      setCategories(cRes.categories || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openModal = (type, item = null) => {
    setModal({ type, item });
    setName(item?.name || '');
    setDesc(item?.desc || '');
    setImg(item?.img || '');
    setUploadingImage(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    try {
      const api = modal.type === 'brand' ? brandApi : categoryApi;
      const payload = {
        name: name.trim(),
        desc: desc.trim() || null,
        img: img.trim() || null,
      };
      if (modal.item) {
        await api.update(modal.item.id, payload);
        toast.success('Cập nhật thành công.');
      } else {
        await api.create(payload);
        toast.success('Thêm mới thành công.');
      }
      setModal(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const api = deleteTarget.type === 'brand' ? brandApi : categoryApi;
      await api.remove(deleteTarget.item.id);
      toast.success('Đã xóa thành công.');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    }
  };

  const renderSection = (title, type, items) => (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={() => openModal(type)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm mới</span>
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400 py-6 text-center">Đang tải...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">Chưa có dữ liệu.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const itemImg = resolveImageUrl(item.img);
            return (
              <div key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-14 h-10 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                    {itemImg ? (
                      <img
                        src={itemImg}
                        alt={item.name}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Laptop className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{item.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {item.product_count || 0} SP
                      </span>
                    </div>
                    {item.desc && <p className="text-xs text-slate-500 mt-1">{item.desc}</p>}
                  </div>
                </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openModal(type, item)}
                  className="p-2 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50"
                  title="Sửa"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ type, item })}
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                  title="Xóa"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Quản lý Thương hiệu & Danh mục</h2>
        <p className="text-sm text-slate-500">Thêm, sửa và xóa thương hiệu, phân loại laptop</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderSection('Thương hiệu (Brands)', 'brand', brands)}
        {renderSection('Danh mục (Categories)', 'category', categories)}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {modal.item ? 'Cập nhật' : 'Thêm'}{' '}
                {modal.type === 'brand' ? 'thương hiệu' : 'danh mục'}
              </h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tên *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <ImageUrlField
                label={`Hình ảnh ${modal.type === 'brand' ? 'thương hiệu' : 'danh mục'} (nhập URL hoặc chọn file)`}
                value={img}
                onChange={setImg}
                onUpload={(data) =>
                  (modal.type === 'brand' ? brandApi : categoryApi).uploadImage(data)
                }
                onUploadingChange={setUploadingImage}
                fallbackSrc={null}
              />

              <div>
                <label className="block font-medium text-slate-700 mb-1">Mô tả</label>
                <textarea
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-5 py-2 rounded-xl bg-primary-600 text-white font-semibold hover:bg-primary-700 disabled:opacity-60"
                >
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa?"
        message={`Bạn có chắc muốn xóa "${deleteTarget?.item?.name}"? Hệ thống sẽ chặn xóa nếu vẫn còn sản phẩm liên kết.`}
        confirmLabel="Xóa"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

