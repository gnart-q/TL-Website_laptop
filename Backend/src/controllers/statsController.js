// Xử lý nghiệp vụ Thống kê doanh thu, đơn hàng & nhập kho cho Admin (/api/stats)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;
const YEAR_REGEX = /^\d{4}$/;

// Lấy ngày hôm nay theo giờ cục bộ của máy chủ (YYYY-MM-DD).
const getTodayLocalDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// LẤY SỐ LIỆU THỐNG KÊ TỔNG QUAN, DOANH THU (NGÀY/THÁNG/NĂM) & ĐƠN HÀNG THEO NGÀY
const getDashboardStats = async (req, res, next) => {
  try {
    const today = getTodayLocalDate();
    const period = ['day', 'month', 'year'].includes(req.query.period)
      ? req.query.period
      : 'day';

    const selectedDate = req.query.date ? String(req.query.date).trim() : today;
    if (!DATE_REGEX.test(selectedDate)) {
      throw new AppError('Định dạng ngày không hợp lệ. Vui lòng dùng YYYY-MM-DD.', 400);
    }

    const selectedMonth = req.query.month
      ? String(req.query.month).trim()
      : selectedDate.slice(0, 7);
    if (!MONTH_REGEX.test(selectedMonth)) {
      throw new AppError('Định dạng tháng không hợp lệ. Vui lòng dùng YYYY-MM.', 400);
    }

    const selectedYear = req.query.year
      ? String(req.query.year).trim()
      : selectedDate.slice(0, 4);
    if (!YEAR_REGEX.test(selectedYear)) {
      throw new AppError('Định dạng năm không hợp lệ. Vui lòng dùng YYYY.', 400);
    }

    // 1. Thống kê tổng quan sản phẩm
    const [productStats] = await pool.query(
      `SELECT
         COUNT(*) AS total_products,
         COALESCE(SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END), 0) AS active_products,
         COALESCE(SUM(CASE WHEN is_active = TRUE AND stock_quantity <= 5 THEN 1 ELSE 0 END), 0) AS low_stock_products
       FROM products`
    );

    // 2. Thống kê tổng quan khách hàng & nhân viên
    const [customerStats] = await pool.query('SELECT COUNT(*) AS total_customers FROM customers');
    const [staffStats] = await pool.query('SELECT COUNT(*) AS total_staffs FROM staffs');

    // 3. Thống kê nhập kho & đánh giá sản phẩm
    const [importStats] = await pool.query(
      `SELECT
         COUNT(*) AS total_import_receipts,
         COALESCE(SUM(total_amount), 0) AS total_import_cost
       FROM import_receipts`
    );

    const [feedbackStats] = await pool.query(
      `SELECT
         COUNT(*) AS total_feedback,
         COALESCE(AVG(rating), 0) AS avg_rating
       FROM feedback`
    );

    // 4. Thống kê tổng quan đơn hàng và tổng doanh thu tích lũy
    const [orderStats] = await pool.query(
      `SELECT
         COUNT(*) AS total_orders,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
         COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmed_orders,
         COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
         COALESCE(SUM(CASE WHEN status = 'confirmed' THEN total_amount ELSE 0 END), 0) AS total_revenue
       FROM orders`
    );

    // 5. Doanh thu theo ngày, tháng, năm được chọn (đơn hàng status = 'confirmed')
    const [dayRevRows] = await pool.query(
      `SELECT
         COUNT(*) AS confirmed_orders,
         COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE status = 'confirmed' AND DATE(order_date) = ?`,
      [selectedDate]
    );

    const [monthRevRows] = await pool.query(
      `SELECT
         COUNT(*) AS confirmed_orders,
         COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE status = 'confirmed' AND DATE_FORMAT(order_date, '%Y-%m') = ?`,
      [selectedMonth]
    );

    const [yearRevRows] = await pool.query(
      `SELECT
         COUNT(*) AS confirmed_orders,
         COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE status = 'confirmed' AND YEAR(order_date) = ?`,
      [Number(selectedYear)]
    );

    const dayRevenue = Number(dayRevRows[0].revenue);
    const monthRevenue = Number(monthRevRows[0].revenue);
    const yearRevenue = Number(yearRevRows[0].revenue);

    let displayedRevenue = dayRevenue;
    let displayedConfirmedOrders = Number(dayRevRows[0].confirmed_orders);
    let displayedTarget = selectedDate;

    if (period === 'month') {
      displayedRevenue = monthRevenue;
      displayedConfirmedOrders = Number(monthRevRows[0].confirmed_orders);
      displayedTarget = selectedMonth;
    } else if (period === 'year') {
      displayedRevenue = yearRevenue;
      displayedConfirmedOrders = Number(yearRevRows[0].confirmed_orders);
      displayedTarget = selectedYear;
    }

    // 6. Chuỗi dữ liệu doanh thu để vẽ biểu đồ
    let revenueSeries = [];
    if (period === 'day') {
      const [rows] = await pool.query(
        `SELECT
           DATE_FORMAT(order_date, '%Y-%m-%d') AS label,
           COUNT(*) AS order_count,
           COALESCE(SUM(total_amount), 0) AS revenue
         FROM orders
         WHERE status = 'confirmed' AND DATE_FORMAT(order_date, '%Y-%m') = ?
         GROUP BY DATE_FORMAT(order_date, '%Y-%m-%d')
         ORDER BY label ASC`,
        [selectedMonth]
      );
      revenueSeries = rows;
    } else if (period === 'month') {
      const [rows] = await pool.query(
        `SELECT
           DATE_FORMAT(order_date, '%Y-%m') AS label,
           COUNT(*) AS order_count,
           COALESCE(SUM(total_amount), 0) AS revenue
         FROM orders
         WHERE status = 'confirmed' AND YEAR(order_date) = ?
         GROUP BY DATE_FORMAT(order_date, '%Y-%m')
         ORDER BY label ASC`,
        [Number(selectedYear)]
      );
      revenueSeries = rows;
    } else {
      const [rows] = await pool.query(
        `SELECT
           CAST(YEAR(order_date) AS CHAR) AS label,
           COUNT(*) AS order_count,
           COALESCE(SUM(total_amount), 0) AS revenue
         FROM orders
         WHERE status = 'confirmed'
         GROUP BY YEAR(order_date)
         ORDER BY label ASC`
      );
      revenueSeries = rows;
    }

    // 7. Danh sách đơn hàng theo ngày được chọn
    const [ordersByDate] = await pool.query(
      `SELECT
         o.id,
         o.customer_id,
         o.staff_id,
         s.name AS staff_name,
         o.total_amount,
         o.payment_method,
         o.payment_status,
         o.shipping_address,
         o.recipient_phone,
         o.status,
         o.order_date,
         c.name AS customer_name,
         c.email AS customer_email,
         c.phone AS customer_phone,
         COUNT(oi.id) AS item_count,
         COALESCE(SUM(oi.quantity), 0) AS total_quantity
       FROM orders o
       INNER JOIN customers c ON o.customer_id = c.id
       LEFT JOIN staffs s ON o.staff_id = s.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE DATE(o.order_date) = ?
       GROUP BY o.id, o.customer_id, o.staff_id, s.name, o.total_amount,
                o.payment_method, o.payment_status, o.shipping_address,
                o.recipient_phone, o.status, o.order_date,
                c.name, c.email, c.phone
       ORDER BY o.order_date DESC, o.id DESC`,
      [selectedDate]
    );

    const [dateOrderSummary] = await pool.query(
      `SELECT
         COUNT(*) AS total_orders,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
         COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmed_orders,
         COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders
       FROM orders
       WHERE DATE(order_date) = ?`,
      [selectedDate]
    );

    // 8. Top 5 sản phẩm bán chạy nhất
    const [topProducts] = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.price,
         p.stock_quantity,
         b.name AS brand_name,
         COALESCE(SUM(oi.quantity), 0) AS total_sold,
         COALESCE(SUM(oi.quantity * oi.unit_cost), 0) AS total_sales
       FROM order_items oi
       INNER JOIN orders o ON oi.order_id = o.id
       INNER JOIN products p ON oi.product_id = p.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE o.status = 'confirmed'
       GROUP BY p.id, p.name, p.price, p.stock_quantity, b.name
       ORDER BY total_sold DESC
       LIMIT 5`
    );

    const totalCustomers = Number(customerStats[0].total_customers);
    const totalStaffs = Number(staffStats[0].total_staffs);

    return res.status(200).json({
      success: true,
      overview: {
        total_products: Number(productStats[0].total_products),
        active_products: Number(productStats[0].active_products),
        low_stock_products: Number(productStats[0].low_stock_products),
        total_users: totalCustomers + totalStaffs,
        total_customers: totalCustomers,
        total_staffs: totalStaffs,
        total_orders: Number(orderStats[0].total_orders),
        pending_orders: Number(orderStats[0].pending_orders),
        confirmed_orders: Number(orderStats[0].confirmed_orders),
        cancelled_orders: Number(orderStats[0].cancelled_orders),
        total_revenue: Number(orderStats[0].total_revenue),
        total_import_receipts: Number(importStats[0].total_import_receipts),
        total_import_cost: Number(importStats[0].total_import_cost),
        total_feedback: Number(feedbackStats[0].total_feedback),
        avg_rating: Number(Number(feedbackStats[0].avg_rating).toFixed(1)),
      },
      revenue_stats: {
        period,
        selected_date: selectedDate,
        selected_month: selectedMonth,
        selected_year: selectedYear,
        displayed_target: displayedTarget,
        displayed_revenue: displayedRevenue,
        displayed_confirmed_orders: displayedConfirmedOrders,
        day_revenue: dayRevenue,
        month_revenue: monthRevenue,
        year_revenue: yearRevenue,
        series: revenueSeries.map((item) => ({
          label: item.label,
          order_count: Number(item.order_count),
          revenue: Number(item.revenue),
        })),
      },
      orders_by_date: {
        date: selectedDate,
        summary: {
          total_orders: Number(dateOrderSummary[0].total_orders),
          pending_orders: Number(dateOrderSummary[0].pending_orders),
          confirmed_orders: Number(dateOrderSummary[0].confirmed_orders),
          cancelled_orders: Number(dateOrderSummary[0].cancelled_orders),
          revenue: dayRevenue,
        },
        orders: ordersByDate.map((o) => ({
          ...o,
          total_amount: Number(o.total_amount),
          item_count: Number(o.item_count),
          total_quantity: Number(o.total_quantity),
        })),
      },
      top_products: topProducts.map((p) => ({
        ...p,
        price: Number(p.price),
        stock_quantity: Number(p.stock_quantity),
        total_sold: Number(p.total_sold),
        total_sales: Number(p.total_sales),
      })),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
};
