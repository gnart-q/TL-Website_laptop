import axiosClient from './axiosClient';

export const productApi = {
  getProducts: (params) => axiosClient.get('/products', { params }),
  getAdminProducts: (params) => axiosClient.get('/products/admin', { params }),
  getProductById: (id) => axiosClient.get(`/products/${id}`),
  createProduct: (data) => axiosClient.post('/products', data),
  uploadImage: (data) => axiosClient.post('/products/upload-image', data),
  updateProduct: (id, data) => axiosClient.put(`/products/${id}`, data),
  updateProductStatus: (id, is_active) => axiosClient.patch(`/products/${id}/status`, { is_active }),
  deleteProduct: (id) => axiosClient.delete(`/products/${id}`),
};

export const brandApi = {
  getAll: () => axiosClient.get('/brands'),
  getById: (id) => axiosClient.get(`/brands/${id}`),
  create: (data) => axiosClient.post('/brands', data),
  uploadImage: (data) => axiosClient.post('/brands/upload-image', data),
  update: (id, data) => axiosClient.put(`/brands/${id}`, data),
  remove: (id) => axiosClient.delete(`/brands/${id}`),
};

export const categoryApi = {
  getAll: () => axiosClient.get('/categories'),
  getById: (id) => axiosClient.get(`/categories/${id}`),
  create: (data) => axiosClient.post('/categories', data),
  uploadImage: (data) => axiosClient.post('/categories/upload-image', data),
  update: (id, data) => axiosClient.put(`/categories/${id}`, data),
  remove: (id) => axiosClient.delete(`/categories/${id}`),
};

