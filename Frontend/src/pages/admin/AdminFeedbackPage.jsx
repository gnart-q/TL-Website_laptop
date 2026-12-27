import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { feedbackApi } from '../../api/adminApi';
import { useToast } from '../../context/ToastContext';
import { RatingStars } from '../../components/RatingStars';
import { ConfirmModal } from '../../components/ConfirmModal';
import { formatDateTime, getErrorMessage } from '../../utils/format';

export function AdminFeedbackPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [ratingFilter, setRatingFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await feedbackApi.getAllAdmin({
        rating: ratingFilter || undefined,
      });
      setItems(res.feedback || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [ratingFilter, toast]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await feedbackApi.deleteFeedback(deleteTarget.id);
      toast.success('Đã xóa đánh giá.');
      setDeleteTarget(null);
      loadFeedback();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý Đánh giá sản phẩm</h2>
          <p className="text-sm text-slate-500">Theo dõi và kiểm duyệt bình luận, điểm đánh giá của khách hàng</p>
        </div>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium w-fit"
        >
          <option value="">Tất cả số sao</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={s}>
              {s} sao
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Đánh giá</th>
                <th className="px-4 py-3">Bình luận</th>
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Đang tải...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Chưa có đánh giá nào.
                  </td>
                </tr>
              ) : (
                items.map((fb) => (
                  <tr key={fb.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900 max-w-[200px]">
                      {fb.product_name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{fb.customer_name}</p>
                      <p>{fb.customer_email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <RatingStars rating={fb.rating} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-sm">{fb.comment}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(fb.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(fb)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Xóa đánh giá"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa đánh giá?"
        message="Bạn có chắc chắn muốn xóa bình luận đánh giá này khỏi hệ thống?"
        confirmLabel="Xóa đánh giá"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
