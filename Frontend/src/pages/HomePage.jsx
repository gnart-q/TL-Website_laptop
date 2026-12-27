import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  HardDrive,
  Laptop,
  MemoryStick,
  Sparkles,
} from 'lucide-react';
import { brandApi, categoryApi, productApi } from '../api/catalogApi';
import { ProductCard } from '../components/ProductCard';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, resolveImageUrl } from '../utils/format';

export function HomePage() {
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [prodRes, brandRes, catRes] = await Promise.all([
          productApi.getProducts({ limit: 8, sort: 'newest' }),
          brandApi.getAll(),
          categoryApi.getAll(),
        ]);
        setProducts(prodRes.products || []);
        setBrands(brandRes.brands || []);
        setCategories(catRes.categories || []);
      } catch {
        // Fail gracefully on home load
      } finally {
        setLoading(false);
      }
    };
    loadHomeData();
  }, []);

  const featuredProducts = useMemo(() => {
    const inStock = products.filter((p) => Number(p.stock_quantity) > 0);
    return (inStock.length > 0 ? inStock : products).slice(0, 5);
  }, [products]);

  useEffect(() => {
    if (featuredProducts.length <= 1 || isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % featuredProducts.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [featuredProducts.length, isPaused]);

  useEffect(() => {
    if (activeSlide >= featuredProducts.length && featuredProducts.length > 0) {
      setActiveSlide(0);
    }
  }, [activeSlide, featuredProducts.length]);

  const currentFeatured = featuredProducts[activeSlide];

  const handlePrevSlide = () => {
    if (featuredProducts.length === 0) return;
    setActiveSlide((prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length);
  };

  const handleNextSlide = () => {
    if (featuredProducts.length === 0) return;
    setActiveSlide((prev) => (prev + 1) % featuredProducts.length);
  };

  return (
    <div>
      {/* Featured Products Auto-Slider Banner */}
      <section
        className="bg-gradient-to-br from-black via-zinc-900 to-neutral-800 text-white relative overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          {loading ? (
            <div className="h-[340px] rounded-2xl bg-zinc-800/70 animate-pulse" />
          ) : currentFeatured ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              {/* Left info */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-black text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Sản phẩm nổi bật
                  </span>
                  {currentFeatured.brand_name && (
                    <span className="px-3 py-1 rounded-full bg-white/10 text-zinc-200 text-xs font-medium border border-white/15">
                      {currentFeatured.brand_name}
                    </span>
                  )}
                  {currentFeatured.category_name && (
                    <span className="px-3 py-1 rounded-full bg-white/10 text-zinc-200 text-xs font-medium border border-white/15">
                      {currentFeatured.category_name}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
                  {currentFeatured.name}
                </h1>

                {currentFeatured.desc && (
                  <p className="text-zinc-300 text-sm sm:text-base max-w-xl line-clamp-2 leading-relaxed">
                    {currentFeatured.desc}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1 text-xs text-zinc-200">
                  {currentFeatured.cpu && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10">
                      <Cpu className="w-3.5 h-3.5 text-zinc-400" />
                      {currentFeatured.cpu}
                    </span>
                  )}
                  {currentFeatured.ram && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10">
                      <MemoryStick className="w-3.5 h-3.5 text-zinc-400" />
                      {currentFeatured.ram}
                    </span>
                  )}
                  {currentFeatured.storage && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10">
                      <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
                      {currentFeatured.storage}
                    </span>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-5">
                  <div>
                    <span className="text-xs text-zinc-400 block">Giá ưu đãi</span>
                    <span className="text-2xl sm:text-3xl font-extrabold text-white">
                      {formatCurrency(currentFeatured.price)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      to={`/products/${currentFeatured.id}`}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-sm shadow-lg transition-colors"
                    >
                      <span>Xem chi tiết</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/products"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/15 transition-colors"
                    >
                      <span>Tất cả laptop</span>
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Image */}
              <div className="relative">
                <Link
                  to={`/products/${currentFeatured.id}`}
                  className="block aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-800 border border-white/15 shadow-2xl"
                >
                  <img
                    src={currentFeatured.image_url || FALLBACK_LAPTOP_IMAGE}
                    alt={currentFeatured.name}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                    }}
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </Link>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <h1 className="text-3xl sm:text-5xl font-extrabold">LaptopStore</h1>
              <p className="mt-3 text-zinc-300">Khám phá các dòng laptop chính hãng.</p>
            </div>
          )}

          {/* Carousel Controls */}
          {featuredProducts.length > 1 && (
            <div className="mt-8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {featuredProducts.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Chuyển đến ${item.name}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeSlide ? 'w-8 bg-white' : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
                  aria-label="Sản phẩm trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs text-zinc-400 font-medium px-1">
                  {activeSlide + 1} / {featuredProducts.length}
                </span>
                <button
                  type="button"
                  onClick={handleNextSlide}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
                  aria-label="Sản phẩm tiếp theo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Categories with illustration images from assets */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Danh mục nổi bật</h2>
            <Link to="/products" className="text-sm font-semibold text-zinc-900 hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {categories.map((cat) => {
              const catImg = resolveImageUrl(cat.img);
              return (
                <Link
                  key={cat.id}
                  to={`/products?category_id=${cat.id}`}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-zinc-900 hover:shadow-lg transition-all group flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-zinc-100 overflow-hidden">
                    {catImg ? (
                      <img
                        src={catImg}
                        alt={cat.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-900 text-white">
                        <Laptop className="w-10 h-10" />
                      </div>
                    )}
                    <span className="absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-black/80 text-white backdrop-blur">
                      {cat.product_count ?? 0} mẫu
                    </span>
                  </div>
                  <div className="p-4 flex-1">
                    <h3 className="font-semibold text-slate-900 group-hover:text-black">
                      {cat.name}
                    </h3>
                    {cat.desc && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{cat.desc}</p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Brands — Logo images only (no text) from database */}
      {brands.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
          <h2 className="text-xl font-bold text-slate-900 mb-4">Thương hiệu chính hãng</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {brands.map((brand) => {
              const brandLogo = resolveImageUrl(brand.img);
              return (
                <Link
                  key={brand.id}
                  to={`/products?brand_id=${brand.id}`}
                  title={brand.name}
                  aria-label={brand.name}
                  className="h-24 px-5 py-4 rounded-2xl bg-white border border-slate-200 hover:border-zinc-900 hover:shadow-md transition-all flex items-center justify-center group"
                >
                  {brandLogo ? (
                    <img
                      src={brandLogo}
                      alt={brand.name}
                      className="max-h-12 w-auto object-contain group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <Laptop className="w-8 h-8 text-zinc-700" />
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured / Latest Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Laptop mới cập nhật</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Các mẫu máy đang kinh doanh với giá ưu đãi tại cửa hàng
            </p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-colors"
          >
            <span>Xem thêm</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            Chưa có sản phẩm nào trong hệ thống.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
