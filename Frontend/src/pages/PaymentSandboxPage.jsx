import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck, XCircle } from 'lucide-react';
import { paymentApi, orderApi } from '../api/commerceApi';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getErrorMessage } from '../utils/format';

export function PaymentSandboxPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { fetchCart } = useCart();
  const toast = useToast();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const loadInfo = async () => {
      try {
        const res = await paymentApi.getSandboxInfo(location.search);
        setInfo(res);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Không thể tải thông tin giao dịch Sandbox.'));
      } finally {
        setLoading(false);
      }
    };
    loadInfo();
  }, [location.search, toast]);

  const handleConfirm = async (isSuccess) => {
    if (!info?.order?.id) return;
    setProcessing(true);
    try {
      const res = await paymentApi.confirmSandbox({
        order_id: info.order.id,
        success: isSuccess,
      });
      await fetchCart([]);
      setResult(res);
      if (isSuccess) {
        toast.success(res.message || 'Thanh toán thành công!');
      } else {
        toast.info(res.message || 'Giao dịch đã bị hủy.');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Lỗi xác nhận thanh toán Sandbox.'));
    } finally {
      setProcessing(false);
    }
  };

  const handleSwitchCod = async () => {
    if (!info?.order?.id) return;
    setProcessing(true);
    try {
      const res = await orderApi.switchToCod(info.order.id);
      await fetchCart([]);
      toast.success(res.message || 'Đã chuyển sang thanh toán COD!');
      navigate('/my-orders');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="h-72 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!info?.order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8">
          <p className="font-semibold text-slate-800">Không tìm thấy phiên thanh toán hợp lệ.</p>
          <Link to="/my-orders" className="inline-block mt-4 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold">
            Xem đơn hàng của tôi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-black to-zinc-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CreditCard className="w-6 h-6" />
            <div>
              <h1 className="font-bold text-lg">
                Cổng thanh toán {info.method} (Sandbox)
              </h1>
            </div>
          </div>
          <ShieldCheck className="w-6 h-6 text-emerald-300" />
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Mã đơn hàng</span>
              <span className="font-bold text-slate-900">#{info.order.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Phương thức</span>
              <span className="font-semibold text-primary-600">{info.order.payment_method}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="text-slate-600 font-medium">Số tiền thanh toán</span>
              <span className="text-2xl font-extrabold text-rose-600">
                {formatCurrency(info.order.total_amount)}
              </span>
            </div>
          </div>

          {!result ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 text-center">
                Chọn kết quả giả lập để kiểm thử quy trình đối soát đơn hàng, trừ tồn kho và xóa giỏ hàng:
              </p>
              <button
                type="button"
                disabled={processing}
                onClick={() => handleConfirm(true)}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {processing ? 'Đang xác thực...' : 'Xác nhận thanh toán thành công'}
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => handleConfirm(false)}
                className="w-full py-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold text-sm transition-colors disabled:opacity-60"
              >
                Hủy / Giả lập thanh toán thất bại
              </button>
            </div>
          ) : result.success ? (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">Thanh toán thành công!</h2>
                <p className="text-sm text-slate-600 mt-1">{result.message}</p>
                {result.transaction_id && (
                  <p className="text-xs text-slate-500 mt-2">
                    Mã giao dịch đối soát: <span className="font-mono font-semibold">{result.transaction_id}</span>
                  </p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <Link
                  to="/my-orders"
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
                >
                  Xem đơn hàng của tôi
                </Link>
                <Link
                  to="/products"
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Tiếp tục mua sắm
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4 py-2">
              <XCircle className="w-14 h-14 text-rose-500 mx-auto" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">Thanh toán chưa hoàn tất</h2>
                <p className="text-sm text-slate-600 mt-1">{result.message}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
                >
                  Thử thanh toán lại
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleSwitchCod}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Đổi sang thanh toán COD
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

