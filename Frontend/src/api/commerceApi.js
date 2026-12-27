import axiosClient from './axiosClient';

export const cartApi = {
  getCart: (params) => axiosClient.get('/cart', { params }),
  calculate: (data) => axiosClient.post('/cart/calculate', data),
  addToCart: (data) => axiosClient.post('/cart', data),
  updateItem: (productId, data) => axiosClient.put(`/cart/${productId}`, data),
  removeItem: (productId, params) => axiosClient.delete(`/cart/${productId}`, { params }),
  clearCart: () => axiosClient.delete('/cart'),
};

export const orderApi = {
  createOrder: (data) => axiosClient.post('/orders', data),
  getMyOrders: () => axiosClient.get('/orders/my-orders'),
  getOrderById: (id) => axiosClient.get(`/orders/${id}`),
  switchToCod: (id) => axiosClient.patch(`/orders/${id}/payment-method`, { payment_method: 'COD' }),
  getAllOrders: (params) => axiosClient.get('/orders', { params }),
  updateOrderStatus: (id, status) => axiosClient.patch(`/orders/${id}/status`, { status }),
};

export const paymentApi = {
  createPaymentUrl: (data) => axiosClient.post('/payments/create-url', data),
  getSandboxInfo: (queryString) => axiosClient.get(`/payments/sandbox-checkout${queryString}`),
  confirmSandbox: (data) => axiosClient.post('/payments/sandbox-confirm', data),
};

