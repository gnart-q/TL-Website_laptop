import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  User,
  LogOut,
  Package,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';
import logo from '../assets/logo.png';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { orderApi } from '../api/commerceApi';
import { ChatbotWidget } from '../components/ChatbotWidget';

export function CustomerLayout() {
  const { user, isAuthenticated, isCustomer, isStaff, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const loadPendingOrdersCount = useCallback(async () => {
    if (!isAuthenticated || !isStaff) {
      setPendingOrdersCount(0);
      return;
    }
    try {
      const res = await orderApi.getAllOrders({ status: 'pending' });
      setPendingOrdersCount((res.orders || []).length);
    } catch {
      // ignore
    }
  }, [isAuthenticated, isStaff]);

  useEffect(() => {
    loadPendingOrdersCount();
  }, [loadPendingOrdersCount, location.pathname]);

  useEffect(() => {
    if (!isAuthenticated || !isStaff) return undefined;
    const handleRefresh = () => loadPendingOrdersCount();
    window.addEventListener('orders:updated', handleRefresh);
    window.addEventListener('focus', handleRefresh);
    return () => {
      window.removeEventListener('orders:updated', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
    };
  }, [isAuthenticated, isStaff, loadPendingOrdersCount]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchKeyword.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={logo}
              alt="LaptopStore"
              className="h-20 w-auto object-contain"
            />
            <div className="leading-tight">
              <span className="text-lg font-bold text-slate-900 block">LaptopStore</span>
              <span className="text-[11px] text-slate-500 hidden sm:block">Chính hãng • Giá tốt</span>
            </div>
          </Link>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Tìm laptop theo tên, CPU, GPU, thương hiệu..."
              className="w-full pl-4 pr-11 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:border-primary-500"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700"
              aria-label="Tìm kiếm"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Navigation & Actions */}
          <nav className="hidden md:flex items-center gap-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'text-primary-600 bg-primary-50' : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              Trang chủ
            </NavLink>
            <NavLink
              to="/products"
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'text-primary-600 bg-primary-50' : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              Sản phẩm
            </NavLink>

            {isCustomer && (
              <Link
                to="/cart"
                className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Giỏ hàng</span>
                {cart.cart_item_count > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-600 text-white min-w-[1.25rem] text-center">
                    {cart.cart_item_count}
                  </span>
                )}
              </Link>
            )}

            {isStaff && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium bg-zinc-900 text-white hover:bg-black transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Quản trị</span>
                {pendingOrdersCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-600 text-white min-w-[1.25rem] text-center">
                    {pendingOrdersCount}
                  </span>
                )}
              </Link>
            )}

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                {isCustomer && (
                  <Link
                    to="/my-orders"
                    className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
                    title="Đơn hàng của tôi"
                  >
                    <Package className="w-4 h-4" />
                  </Link>
                )}
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <User className="w-4 h-4 text-primary-600" />
                  <span className="max-w-[120px] truncate">{user?.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                  title="Đăng xuất"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </nav>

          {/* Mobile toggle */}
          <div className="flex md:hidden items-center gap-2">
            {isCustomer && (
              <Link to="/cart" className="relative p-2 rounded-xl text-slate-700 hover:bg-slate-100">
                <ShoppingCart className="w-5 h-5" />
                {cart.cart_item_count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white">
                    {cart.cart_item_count}
                  </span>
                )}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 rounded-xl text-slate-700 hover:bg-slate-100"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-3">
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Tìm kiếm laptop..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-primary-600 text-white text-sm"
              >
                Tìm
              </button>
            </form>
            <div className="flex flex-col gap-1">
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50">
                Trang chủ
              </Link>
              <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50">
                Sản phẩm
              </Link>
              {isCustomer && (
                <>
                  <Link to="/cart" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Giỏ hàng ({cart.cart_item_count})
                  </Link>
                  <Link to="/my-orders" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Đơn hàng của tôi
                  </Link>
                </>
              )}
              {isStaff && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-white bg-zinc-900"
                >
                  <span>Trang Quản trị</span>
                  {pendingOrdersCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-600 text-white min-w-[1.25rem] text-center">
                      {pendingOrdersCount}
                    </span>
                  )}
                </Link>
              )}
              {isAuthenticated ? (
                <>
                  <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Tài khoản ({user?.name})
                  </Link>
                  <button type="button" onClick={handleLogout} className="text-left px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50">
                    Đăng xuất
                  </button>
                </>
              ) : (
                <div className="flex gap-2 pt-1">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center py-2 rounded-xl border border-slate-200 text-sm font-medium">
                    Đăng nhập
                  </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center py-2 rounded-xl bg-primary-600 text-white text-sm font-medium">
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-black text-zinc-300 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2.5 text-white font-bold text-lg">
              <div className="bg-white rounded-xl px-2 py-1 flex items-center justify-center">
                <img
                  src={logo}
                  alt="LaptopStore"
                  className="h-8 w-auto object-contain"
                />
              </div>
              <span>LaptopStore</span>
            </div>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              Website bán laptop trực tuyến cung cấp các dòng laptop văn phòng, gaming, đồ họa và
              ultrabook chính hãng với trợ lý tư vấn AI 24/7.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Liên kết nhanh</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/products" className="hover:text-white transition-colors">Tất cả sản phẩm</Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white transition-colors">Giỏ hàng của bạn</Link>
              </li>
              <li>
                <Link to="/my-orders" className="hover:text-white transition-colors">Tra cứu đơn hàng</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Thông tin liên hệ</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>Địa chỉ: Khu II, Đại học Cần Thơ, Đường 3/2, Ninh Kiều, Cần Thơ</li>
              <li>Email: support@laptopstore.vn</li>
              <li>Hỗ trợ thanh toán: COD, VNPay Sandbox, MoMo Sandbox</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} LaptopStore — Tiểu luận Ngành Công nghệ Thông tin (ĐH Cần Thơ)
        </div>
      </footer>

      {/* Floating Chatbot AI Widget */}
      <ChatbotWidget />
    </div>
  );
}

