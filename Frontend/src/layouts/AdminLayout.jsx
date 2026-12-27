import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Laptop,
  Tags,
  ShoppingBag,
  Truck,
  PackagePlus,
  Users,
  UserCog,
  MessageSquare,
  LogOut,
  Store,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { orderApi } from '../api/commerceApi';
import logo from '../assets/logo.png';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Tổng quan & Thống kê', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Quản lý sản phẩm', icon: Laptop },
  { to: '/admin/catalog', label: 'Thương hiệu & Danh mục', icon: Tags },
  { to: '/admin/orders', label: 'Quản lý đơn hàng', icon: ShoppingBag },
  { to: '/admin/suppliers', label: 'Nhà cung cấp', icon: Truck },
  { to: '/admin/imports', label: 'Phiếu nhập kho', icon: PackagePlus },
  { to: '/admin/customers', label: 'Quản lý khách hàng', icon: Users },
  { to: '/admin/staffs', label: 'Quản lý nhân viên', icon: UserCog },
  { to: '/admin/feedback', label: 'Đánh giá sản phẩm', icon: MessageSquare },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const loadPendingOrdersCount = useCallback(async () => {
    try {
      const res = await orderApi.getAllOrders({ status: 'pending' });
      setPendingOrdersCount((res.orders || []).length);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadPendingOrdersCount();
  }, [loadPendingOrdersCount, location.pathname]);

  useEffect(() => {
    const handleRefresh = () => loadPendingOrdersCount();
    window.addEventListener('orders:updated', handleRefresh);
    window.addEventListener('focus', handleRefresh);
    return () => {
      window.removeEventListener('orders:updated', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
    };
  }, [loadPendingOrdersCount]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-black text-zinc-300 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <Link to="/admin" className="flex items-center gap-2.5 text-white font-bold">
            <div className="bg-white rounded-lg px-1.5 py-0.5 flex items-center justify-center shrink-0">
              <img
                src={logo}
                alt="LaptopStore"
                className="h-7 w-auto object-contain"
              />
            </div>
            <span>LaptopStore Admin</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.to === '/admin/orders' && pendingOrdersCount > 0 && (
                  <span
                    className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-600 text-white min-w-[1.25rem] text-center"
                    title={`${pendingOrdersCount} đơn hàng chờ phê duyệt`}
                  >
                    {pendingOrdersCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Store className="w-4 h-4" />
            <span>Về trang cửa hàng</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800">
              Hệ thống Quản trị Website Bán Laptop
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
              <p className="text-xs text-slate-500">Nhân viên quản trị (Staff)</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">
              {user?.name?.charAt(0)?.toUpperCase() || 'S'}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

