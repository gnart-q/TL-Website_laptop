import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Zap,
  CircuitBoard,
} from 'lucide-react';
import { productApi } from '../api/catalogApi';
import { feedbackApi } from '../api/adminApi';
import {
  FALLBACK_LAPTOP_IMAGE,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../utils/format';
import { RatingStars } from '../components/RatingStars';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isCustomer, isStaff } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [feedbackData, setFeedbackData] = useState({
    summary: { avg_rating: 0, total_reviews: 0, rating_breakdown: {} },
    feedback: [],
  });
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, fbRes] = await Promise.all([
        productApi.getProductById(id),
        feedbackApi.getProductFeedback(id),
      ]);
      setProduct(prodRes.product);
      setFeedbackData({
        summary: fbRes.summary || { avg_rating: 0, total_reviews: 0, rating_breakdown: {} },
        feedback: fbRes.feedback || [],
      });

      // Tải sản phẩm liên quan (ưu tiên cùng danh mục, bổ sung cùng thương hiệu)
      if (prodRes.product) {
        const current = prodRes.product;
        const [catRes, brandRes] = await Promise.all([
          productApi.getProducts({ category_id: current.category_id, limit: 8 }),
          productApi.getProducts({ brand_id: current.brand_id, limit: 8 }),
        ]);

        const merged = [];
        const seenIds = new Set([current.id]);
        for (const item of [...(catRes.products || []), ...(brandRes.products || [])]) {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            merged.push(item);
          }
          if (merged.length >= 4) break;
        }
        setRelatedProducts(merged);
      } else {
        setRelatedProducts([]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không tìm thấy sản phẩm.'));
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAdd = async (buyNow = false) => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập tài khoản khách hàng để mua hàng.');
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      toast.error('Chỉ tài khoản khách hàng mới có thể đặt mua sản phẩm.');
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, quantity);
      toast.success(`Đã thêm ${quantity} "${product.name}" vào giỏ hàng.`);
      if (buyNow) {
        navigate('/cart');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể thêm vào giỏ hàng.'));
    } finally {
      setAdding(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      toast.error('Vui lòng nhập nhận xét của bạn.');
      return;
    }
    setSubmittingReview(true);
    try {
      await feedbackApi.createFeedback(id, { rating, comment: comment.trim() });
      toast.success('Cảm ơn bạn đã gửi đánh giá sản phẩm!');
      setComment('');
      setRating(5);
      const fbRes = await feedbackApi.getProductFeedback(id);
      setFeedbackData({
        summary: fbRes.summary,
        feedback: fbRes.feedback || [],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể gửi đánh giá.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await feedbackApi.deleteFeedback(reviewId);
      toast.success('Đã xóa đánh giá.');
      const fbRes = await feedbackApi.getProductFeedback(id);
      setFeedbackData({
        summary: fbRes.summary,
        feedback: fbRes.feedback || [],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa đánh giá.'));
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-lg font-semibold text-slate-800">Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.</p>
        <Link to="/products" className="inline-block mt-4 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-medium">
          Quay lại danh sách sản phẩm
        </Link>
      </div>
    );
  }

  const outOfStock = Number(product.stock_quantity) <= 0;

  const specs = [
    { label: 'Bộ xử lý (CPU)', value: product.cpu, icon: Cpu },
    { label: 'Bộ nhớ RAM', value: product.ram, icon: MemoryStick },
    { label: 'Ổ cứng lưu trữ', value: product.storage, icon: HardDrive },
    { label: 'Card đồ họa (GPU)', value: product.gpu, icon: CircuitBoard },
    { label: 'Màn hình', value: product.screen, icon: Monitor },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary-600 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Quay lại danh sách laptop
      </Link>

      {/* Main Product Box */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="aspect-[4/3] rounded-2xl bg-slate-100 overflow-hidden border border-slate-100">
          <img
            src={product.image_url || FALLBACK_LAPTOP_IMAGE}
            alt={product.name}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
            }}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {product.brand_name && (
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                {product.brand_name}
              </span>
            )}
            {product.category_name && (
              <span className="px-2.5 py-1 rounded-full bg-primary-50 text-primary-700">
                {product.category_name}
              </span>
            )}
            <span
              className={`px-2.5 py-1 rounded-full ${
                outOfStock ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {outOfStock ? 'Hết hàng' : `Còn ${product.stock_quantity} sản phẩm`}
            </span>
          </div>

          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">{product.name}</h1>

          <div className="mt-3 flex items-center gap-3">
            <RatingStars rating={feedbackData.summary.avg_rating || 0} size="md" />
            <span className="text-sm font-medium text-slate-600">
              {feedbackData.summary.avg_rating || 0}/5 ({feedbackData.summary.total_reviews || 0} đánh giá)
            </span>
          </div>

          <div className="mt-5 p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
            <span className="text-xs font-medium text-rose-600 block">Giá bán niêm yết</span>
            <span className="text-3xl font-extrabold text-rose-600">
              {formatCurrency(product.price)}
            </span>
          </div>

          {/* Specs */}
          <div className="mt-6">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
              Thông số kỹ thuật
            </h2>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {specs.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center justify-between px-4 py-2.5 text-sm bg-white">
                    <span className="flex items-center gap-2 text-slate-500">
                      <Icon className="w-4 h-4 text-slate-400" />
                      {item.label}
                    </span>
                    <span className="font-semibold text-slate-900 text-right">
                      {item.value || 'Đang cập nhật'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="mt-6 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
              <button
                type="button"
                disabled={quantity <= 1 || outOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-bold text-slate-900 min-w-[2.5rem] text-center">
                {quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= product.stock_quantity || outOfStock}
                onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                className="p-3 text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={() => handleAdd(false)}
              className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-primary-600 text-primary-600 font-semibold hover:bg-primary-50 disabled:border-slate-300 disabled:text-slate-400 transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{adding ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}</span>
            </button>

            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={() => handleAdd(true)}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary-600 text-white font-semibold hover:bg-primary-700 disabled:bg-slate-300 transition-colors"
            >
              <Zap className="w-4 h-4" />
              <span>Mua ngay</span>
            </button>
          </div>
        </div>
      </div>

      {/* Description */}
      {product.desc && (
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 lg:p-8">
          <h2 className="text-lg font-bold text-slate-900 mb-3">Mô tả sản phẩm</h2>
          <p className="text-slate-600 leading-relaxed whitespace-pre-line">{product.desc}</p>
        </div>
      )}

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 lg:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sản phẩm liên quan</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Các mẫu laptop cùng danh mục hoặc thương hiệu bạn có thể quan tâm
              </p>
            </div>
            <Link
              to={`/products?category_id=${product.category_id}`}
              className="text-sm font-semibold text-zinc-900 hover:underline"
            >
              Xem thêm →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      )}

      {/* Feedback & Reviews */}
      <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 lg:p-8">
        <h2 className="text-lg font-bold text-slate-900 mb-6">Đánh giá & Nhận xét của khách hàng</h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Summary */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 h-fit">
            <div className="text-center">
              <p className="text-4xl font-extrabold text-slate-900">
                {feedbackData.summary.avg_rating || 0}
                <span className="text-lg text-slate-400 font-normal">/5</span>
              </p>
              <div className="mt-2 flex justify-center">
                <RatingStars rating={feedbackData.summary.avg_rating || 0} size="md" />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Dựa trên {feedbackData.summary.total_reviews || 0} lượt đánh giá
              </p>
            </div>

            <div className="mt-5 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = feedbackData.summary.rating_breakdown?.[star] || 0;
                const pct =
                  feedbackData.summary.total_reviews > 0
                    ? Math.round((count / feedbackData.summary.total_reviews) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-8 font-medium text-slate-600">{star} sao</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-slate-500">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form + List */}
          <div className="lg:col-span-2 space-y-6">
            {isCustomer ? (
              <form
                onSubmit={handleSubmitReview}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">Viết đánh giá của bạn</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600">Chọn số sao:</span>
                    <RatingStars
                      rating={rating}
                      size="md"
                      interactive
                      onChange={(val) => setRating(val)}
                    />
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Chia sẻ cảm nhận của bạn về hiệu năng, thiết kế, màn hình..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-primary-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-5 py-2 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-60"
                  >
                    {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                {isAuthenticated ? (
                  <span>Chỉ tài khoản khách hàng mới có thể gửi đánh giá sản phẩm.</span>
                ) : (
                  <span>
                    Vui lòng{' '}
                    <Link to="/login" className="text-primary-600 font-semibold hover:underline">
                      đăng nhập
                    </Link>{' '}
                    tài khoản khách hàng để gửi đánh giá sản phẩm.
                  </span>
                )}
              </div>
            )}

            <div className="space-y-4">
              {feedbackData.feedback.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên đánh giá!
                </p>
              ) : (
                feedbackData.feedback.map((fb) => {
                  const canDelete =
                    isStaff || (isCustomer && user?.id === fb.customer_id);
                  return (
                    <div
                      key={fb.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-white flex items-start justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-semibold text-sm text-slate-900">
                            {fb.customer_name}
                          </span>
                          <RatingStars rating={fb.rating} size="sm" />
                          <span className="text-xs text-slate-400">
                            {formatDateTime(fb.created_at)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-700 leading-relaxed">{fb.comment}</p>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(fb.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Xóa đánh giá"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

