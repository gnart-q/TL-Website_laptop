import axiosClient from './axiosClient';

export const feedbackApi = {
  getProductFeedback: (productId) => axiosClient.get(`/feedback/product/${productId}`),
  createFeedback: (productId, data) => axiosClient.post(`/products/${productId}/feedback`, data),
  getAllAdmin: (params) => axiosClient.get('/feedback/admin', { params }),
  deleteFeedback: (id) => axiosClient.delete(`/feedback/${id}`),
};

export const chatbotApi = {
  getSuggestions: () => axiosClient.get('/chatbot/suggestions'),
  ask: (data) => axiosClient.post('/chatbot', data),
};

export const adminApi = {
  getStats: (params) => axiosClient.get('/stats', { params }),
  // Suppliers
  getSuppliers: (params) => axiosClient.get('/suppliers', { params }),
  getSupplierById: (id) => axiosClient.get(`/suppliers/${id}`),
  createSupplier: (data) => axiosClient.post('/suppliers', data),
  updateSupplier: (id, data) => axiosClient.put(`/suppliers/${id}`, data),
  updateSupplierStatus: (id, is_active) => axiosClient.patch(`/suppliers/${id}/status`, { is_active }),
  // Imports
  getImports: (params) => axiosClient.get('/imports', { params }),
  getImportById: (id) => axiosClient.get(`/imports/${id}`),
  createImport: (data) => axiosClient.post('/imports', data),
  // Customers
  getCustomers: (params) => axiosClient.get('/customers', { params }),
  getCustomerById: (id) => axiosClient.get(`/customers/${id}`),
  updateCustomer: (id, data) => axiosClient.put(`/customers/${id}`, data),
  updateCustomerStatus: (id, is_active) => axiosClient.patch(`/customers/${id}/status`, { is_active }),
  // Staffs
  getStaffs: (params) => axiosClient.get('/staffs', { params }),
  getStaffById: (id) => axiosClient.get(`/staffs/${id}`),
  createStaff: (data) => axiosClient.post('/staffs', data),
  updateStaff: (id, data) => axiosClient.put(`/staffs/${id}`, data),
};

