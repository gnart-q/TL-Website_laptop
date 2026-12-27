import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { brandApi, categoryApi, productApi } from '../api/catalogApi';
import { ProductCard } from '../components/ProductCard';
import { Pagination } from '../components/Pagination';

const PRICE_RANGES = [
  { label: 'Tất cả mức giá', min: '', max: '' },
  { label: 'Dưới 15 triệu', min: '', max: '15000000' },
  { label: '15 - 25 triệu', min: '15000000', max: '25000000' },
  { label: '25 - 35 triệu', min: '25000000', max: '35000000' },
  { label: 'Trên 35 triệu', min: '35000000', max: '' },
];

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    brand_id: searchParams.get('brand_id') || '',
    category_id: searchParams.get('category_id') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    cpu: searchParams.get('cpu') || '',
    ram: searchParams.get('ram') || '',
    inStock: searchParams.get('inStock') === 'true',
    sort: searchParams.get('sort') || 'newest',
    page: Number(searchParams.get('page')) || 1,
  });

  useEffect(() => {
    Promise.all([brandApi.getAll(), categoryApi.getAll()])
      .then(([bRes, cRes]) => {
        setBrands(bRes.brands || []);
        setCategories(cRes.categories || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      search: searchParams.get('search') || '',
      brand_id: searchParams.get('brand_id') || '',
      category_id: searchParams.get('category_id') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      cpu: searchParams.get('cpu') || '',
      ram: searchParams.get('ram') || '',
      inStock: searchParams.get('inStock') === 'true',
      sort: searchParams.get('sort') || 'newest',
      page: Number(searchParams.get('page')) || 1,
    }));
  }, [searchParams]);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = {
          limit: 9,
          page: filters.page,
          sort: filters.sort,
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.brand_id) params.brand_id = filters.brand_id;
        if (filters.category_id) params.category_id = filters.category_id;
        if (filters.minPrice) params.minPrice = filters.minPrice;
        if (filters.maxPrice) params.maxPrice = filters.maxPrice;
        if (filters.cpu.trim()) params.cpu = filters.cpu.trim();
        if (filters.ram.trim()) params.ram = filters.ram.trim();
        if (filters.inStock) params.inStock = 'true';

        const res = await productApi.getProducts(params);
        setProducts(res.products || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [filters]);

  const applyFilterChange = (patch) => {
    const next = { ...filters, ...patch, page: patch.page ?? 1 };
    const nextParams = new URLSearchParams();
    if (next.search) nextParams.set('search', next.search);
    if (next.brand_id) nextParams.set('brand_id', next.brand_id);
    if (next.category_id) nextParams.set('category_id', next.category_id);
    if (next.minPrice) nextParams.set('minPrice', next.minPrice);
    if (next.maxPrice) nextParams.set('maxPrice', next.maxPrice);
    if (next.cpu) nextParams.set('cpu', next.cpu);
    if (next.ram) nextParams.set('ram', next.ram);
    if (next.inStock) nextParams.set('inStock', 'true');
    if (next.sort && next.sort !== 'newest') nextParams.set('sort', next.sort);
    if (next.page > 1) nextParams.set('page', String(next.page));
    setSearchParams(nextParams);
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Danh sách Laptop</h1>
          <p className="text-sm text-slate-500">
            Tìm thấy <span className="font-semibold text-slate-800">{pagination.total || 0}</span> sản phẩm phù hợp
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-600">Sắp xếp:</label>
          <select
            value={filters.sort}
            onChange={(e) => applyFilterChange({ sort: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:border-primary-500"
          >
            <option value="newest">Mới nhất</option>
            <option value="price_asc">Giá: Thấp → Cao</option>
            <option value="price_desc">Giá: Cao → Thấp</option>
            <option value="name_asc">Tên: A → Z</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar Filters */}
        <aside className="bg-white rounded-2xl border border-slate-200 p-5 h-fit space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Filter className="w-4 h-4 text-primary-600" />
              <span>Bộ lọc tìm kiếm</span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>

          {/* Keyword */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Từ khóa</label>
            <div className="relative">
              <input
                type="text"
                value={filters.search}
                onChange={(e) => applyFilterChange({ search: e.target.value })}
                placeholder="Tên máy, model, GPU..."
                className="w-full pl-3 pr-8 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Brand */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Thương hiệu</label>
            <select
              value={filters.brand_id}
              onChange={(e) => applyFilterChange({ brand_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-primary-500"
            >
              <option value="">Tất cả thương hiệu</option>
              {brands.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Danh mục</label>
            <select
              value={filters.category_id}
              onChange={(e) => applyFilterChange({ category_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-primary-500"
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Price ranges */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Khoảng giá</label>
            <div className="space-y-1.5">
              {PRICE_RANGES.map((range, idx) => {
                const active =
                  filters.minPrice === range.min && filters.maxPrice === range.max;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      applyFilterChange({ minPrice: range.min, maxPrice: range.max })
                    }
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary-50 text-primary-700 border border-primary-200'
                        : 'text-slate-600 hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    {range.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CPU & RAM */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CPU</label>
              <input
                type="text"
                value={filters.cpu}
                onChange={(e) => applyFilterChange({ cpu: e.target.value })}
                placeholder="i5, i7, M2..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RAM</label>
              <input
                type="text"
                value={filters.ram}
                onChange={(e) => applyFilterChange({ ram: e.target.value })}
                placeholder="8GB, 16GB..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          {/* In stock only */}
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={filters.inStock}
              onChange={(e) => applyFilterChange({ inStock: e.target.checked })}
              className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span>Chỉ hiển thị máy còn hàng</span>
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <p className="text-slate-700 font-semibold">Không tìm thấy laptop phù hợp</p>
              <p className="text-sm text-slate-500 mt-1">
                Vui lòng thử từ khóa khác hoặc đặt lại bộ lọc tìm kiếm.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-medium hover:bg-primary-700"
              >
                Xem tất cả sản phẩm
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={(nextPage) => applyFilterChange({ page: nextPage })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

