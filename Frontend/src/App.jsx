import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CustomerLayout } from './layouts/CustomerLayout';
import { AdminLayout } from './layouts/AdminLayout';

// Customer pages
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { PaymentSandboxPage } from './pages/PaymentSandboxPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { ProfilePage } from './pages/ProfilePage';

// Admin (Staff) pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminCatalogPage } from './pages/admin/AdminCatalogPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminSuppliersPage } from './pages/admin/AdminSuppliersPage';
import { AdminImportsPage } from './pages/admin/AdminImportsPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminStaffsPage } from './pages/admin/AdminStaffsPage';
import { AdminFeedbackPage } from './pages/admin/AdminFeedbackPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <Routes>
              {/* Customer & Public Routes */}
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  path="/cart"
                  element={
                    <ProtectedRoute allowedRoles={['customer']}>
                      <CartPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute allowedRoles={['customer']}>
                      <CheckoutPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/payment/sandbox"
                  element={
                    <ProtectedRoute allowedRoles={['customer']}>
                      <PaymentSandboxPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-orders"
                  element={
                    <ProtectedRoute allowedRoles={['customer']}>
                      <MyOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute allowedRoles={['customer', 'staff']}>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              {/* Admin / Staff Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['staff']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="products" element={<AdminProductsPage />} />
                <Route path="catalog" element={<AdminCatalogPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="suppliers" element={<AdminSuppliersPage />} />
                <Route path="imports" element={<AdminImportsPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="staffs" element={<AdminStaffsPage />} />
                <Route path="feedback" element={<AdminFeedbackPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
