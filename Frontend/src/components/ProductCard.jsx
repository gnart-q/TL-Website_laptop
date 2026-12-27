import { Link, useNavigate } from 'react-router-dom';
import { Cpu, HardDrive, MemoryStick, ShoppingCart, Eye } from 'lucide-react';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, getErrorMessage } from '../utils/format';
import { RatingStars } from './RatingStars';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useState } from 'react';

export function ProductCard({ product }) {
  const navigate = useNavigate();
  const { isAuthenticated, isCustomer } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();
  const [adding, setAdding] = useState(false);

  const outOfStock = Number(product.stock_quantity) <= 0;

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập tài khoản khách hàng để thêm vào giỏ hàng.');
      navigate('/login');
      return;
    }

    if (!isCustomer) {
      toast.error('Chỉ tài khoản khách hàng mới có thể sử dụng giỏ hàng.');
      return;
    }

    setAdding(true);
    try {
      await addToCart(product.id, 1);
      toast.success(`Đã thêm "${product.name}" vào giỏ hàng.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể thêm sản phẩm vào giỏ hàng.'));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-lg hover:border-primary-200 transition-all flex flex-col">
      <Link to={`/products/${product.id}`} className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={product.image_url || FALLBACK_LAPTOP_IMAGE}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.brand_name && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 shadow-sm">
              {product.brand_name}
            </span>
          )}
          {outOfStock && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-600 text-white shadow-sm">
              Hết hàng
            </span>
          )}
        </div>
      </Link>

      <div className="p-4 flex flex-col flex-1">
        {product.category_name && (
          <span className="text-xs font-medium text-primary-600 mb-1">{product.category_name}</span>
        )}

        <Link
          to={`/products/${product.id}`}
          className="font-semibold text-slate-900 group-hover:text-primary-600 transition-colors line-clamp-2 min-h-[2.75rem]"
        >
          {product.name}
        </Link>

        <div className="mt-2 flex items-center gap-2">
          <RatingStars rating={product.avg_rating || 0} size="sm" />
          <span className="text-xs text-slate-500">
            ({product.review_count || 0} đánh giá)
          </span>
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
          {product.cpu && (
            <div className="flex items-center gap-1.5 truncate">
              <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{product.cpu}</span>
            </div>
          )}
          {product.ram && (
            <div className="flex items-center gap-1.5 truncate">
              <MemoryStick className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{product.ram}</span>
            </div>
          )}
          {product.storage && (
            <div className="flex items-center gap-1.5 truncate">
              <HardDrive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{product.storage}</span>
            </div>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-end justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-rose-600">{formatCurrency(product.price)}</p>
            <p className="text-xs text-slate-500">
              {outOfStock ? 'Tạm hết hàng' : `Còn ${product.stock_quantity} máy`}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to={`/products/${product.id}`}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              title="Xem chi tiết"
            >
              <Eye className="w-4 h-4" />
            </Link>
            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={handleAddToCart}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              title="Thêm vào giỏ hàng"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">{adding ? '...' : 'Thêm'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

