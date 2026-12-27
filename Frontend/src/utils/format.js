export const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `${num.toLocaleString('vi-VN')} ₫`;
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const getErrorMessage = (error, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.') => {
  return error?.response?.data?.message || error?.message || fallback;
};

export const ORDER_STATUS_META = {
  pending: {
    label: 'Chờ xác nhận',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  confirmed: {
    label: 'Đã xác nhận',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  cancelled: {
    label: 'Đã hủy',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const PAYMENT_STATUS_META = {
  unpaid: {
    label: 'Chưa thanh toán',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  paid: {
    label: 'Đã thanh toán',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  failed: {
    label: 'Thanh toán thất bại',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const PAYMENT_METHOD_LABELS = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  VNPAY: 'Ví / Cổng thanh toán VNPay',
  MOMO: 'Ví điện tử MoMo',
};

export const FALLBACK_LAPTOP_IMAGE =
  'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80';

const API_BASE_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');

export const resolveImageUrl = (url) => {
  if (!url || !String(url).trim()) return null;
  const trimmed = String(url).trim();
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/uploads/') && API_BASE_ORIGIN) {
    return `${API_BASE_ORIGIN}${trimmed}`;
  }
  return trimmed;
};

