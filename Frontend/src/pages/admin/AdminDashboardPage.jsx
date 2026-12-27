import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  DollarSign,
  PackagePlus,
  ShoppingBag,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useToast } from '../../context/ToastContext';
import {
  ORDER_STATUS_META,
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../../utils/format';

const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export function AdminDashboardPage() {
  const toast = useToast();
  const today = getTodayStr();

  const [period, setPeriod] = useState('day');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getStats({ period, date, month, year });
      setStats(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải dữ liệu thống kê.'));
    } finally {
      setLoading(false);
    }
  }, [period, date, month, year, toast]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading && !stats) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  const ov = stats?.overview || {};
  const rev = stats?.revenue_stats || {};
  const series = rev.series || [];
  const maxSeriesRev = Math.max(...series.map((s) => s.revenue), 1);

  const kpiCards = [
    {
      label: 'Tổng doanh thu (Đã xác nhận)',
      value: formatCurrency(ov.total_revenue),
      sub: `${ov.confirmed_orders || 0} đơn đã xác nhận`,
      icon: DollarSign,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Đơn hàng hệ thống',
      value: ov.total_orders || 0,
      sub: `${ov.pending_orders || 0} chờ xác nhận • ${ov.cancelled_orders || 0} đã hủy`,
      icon: ShoppingBag,
      color: 'bg-zinc-100 text-zinc-900',
    },
    {
      label: 'Sản phẩm laptop',
      value: ov.total_products || 0,
      sub: `${ov.active_products || 0} đang bán • ${ov.low_stock_products || 0} sắp hết`,
      icon: Boxes,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Người dùng & Đánh giá',
      value: `${ov.total_customers || 0} KH / ${ov.total_staffs || 0} NV`,
      sub: `TB ${ov.avg_rating || 0}/5 sao (${ov.total_feedback || 0} lượt)`,
      icon: Users,
      color: 'bg-zinc-100 text-zinc-900',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tổng quan & Báo cáo thống kê</h2>
          <p className="text-sm text-slate-500">Theo dõi doanh thu, đơn hàng, tồn kho và nhập hàng</p>
        </div>

        {/* Period Controls */}
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-xl border border-slate-200">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium bg-slate-50"
          >
            <option value="day">Theo ngày</option>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
          </select>

          {period === 'day' && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm"
            />
          )}
          {period === 'month' && (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm"
            />
          )}
          {period === 'year' && (
            <input
              type="number"
              min="2020"
              max="2099"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 text-sm"
            />
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{card.value}</p>
                <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Summary (Import cost & Selected Period Revenue) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Bar Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary-600" />
              <div>
                <h3 className="font-bold text-slate-900">
                  Doanh thu kỳ {rev.displayed_target}
                </h3>
                <p className="text-xs text-slate-500">
                  {rev.displayed_confirmed_orders || 0} đơn xác nhận •{' '}
                  <span className="font-semibold text-emerald-600">
                    {formatCurrency(rev.displayed_revenue)}
                  </span>
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              <span>Chi phí nhập kho: </span>
              <span className="font-semibold text-slate-800">
                {formatCurrency(ov.total_import_cost)} ({ov.total_import_receipts || 0} phiếu)
              </span>
            </div>
          </div>

          {series.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-slate-400 bg-slate-50 rounded-xl">
              Chưa có dữ liệu doanh thu trong khoảng thời gian này.
            </div>
          ) : (
            <div className="h-56 flex items-end gap-2 pt-6 pb-2 px-2 bg-slate-50 rounded-xl overflow-x-auto">
              {series.map((item) => {
                const heightPct = Math.max(8, Math.round((item.revenue / maxSeriesRev) * 100));
                return (
                  <div
                    key={item.label}
                    className="flex-1 min-w-[44px] flex flex-col items-center justify-end h-full group"
                    title={`${item.label}: ${formatCurrency(item.revenue)} (${item.order_count} đơn)`}
                  >
                    <span className="text-[10px] font-semibold text-slate-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {formatCurrency(item.revenue)}
                    </span>
                    <div
                      className="w-full max-w-[38px] bg-primary-500 hover:bg-primary-600 rounded-t-lg transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="mt-2 text-[11px] text-slate-500 font-medium truncate max-w-full">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Selling Products */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-slate-900">Top 5 Laptop bán chạy</h3>
          </div>

          {(!stats?.top_products || stats.top_products.length === 0) ? (
            <p className="text-sm text-slate-400 py-8 text-center">Chưa có dữ liệu bán hàng.</p>
          ) : (
            <div className="space-y-3">
              {stats.top_products.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      #{idx + 1} {p.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.brand_name} • Còn {p.stock_quantity} máy
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-primary-600">{p.total_sold} đã bán</p>
                    <p className="text-[11px] text-slate-500">{formatCurrency(p.total_sales)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Orders by Selected Date */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <PackagePlus className="w-5 h-5 text-primary-600" />
            <h3 className="font-bold text-slate-900">
              Đơn hàng ngày {stats?.orders_by_date?.date}
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Tổng: {stats?.orders_by_date?.summary?.total_orders || 0} đơn
          </span>
        </div>

        {(!stats?.orders_by_date?.orders || stats.orders_by_date.orders.length === 0) ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            Không có đơn hàng nào trong ngày {stats?.orders_by_date?.date}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Tổng tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.orders_by_date.orders.map((o) => {
                  const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pending;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold">#{o.id}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{o.customer_name}</p>
                        <p className="text-xs text-slate-500">{o.recipient_phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.payment_method} ({o.payment_status})
                      </td>
                      <td className="px-4 py-3 font-semibold text-rose-600">
                        {formatCurrency(o.total_amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${st.className}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(o.order_date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

