const API = ''; // пусто = тот же origin (через прокси/Vite или Nginx)

function getToken() {
  const me = JSON.parse(localStorage.getItem('me') || 'null');
  return me?.token;
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
  return data;
}

export const api = {
  // Auth
  register: (name, password) => request('/users/register', { method: 'POST', body: JSON.stringify({ name, password }) }),
  login: (name, password) => request('/users/login', { method: 'POST', body: JSON.stringify({ name, password }) }),
  logout: () => request('/users/logout', { method: 'POST' }),

  // Products
    getProducts: (category) => request(category ? `/products?category=${category}` : '/products'),
  getProduct: (id) => request(`/products/${id}`),
  getReviews: (id) => request(`/products/${id}/reviews`),
  addReview: (id, rating, text) => request(`/products/${id}/reviews`, { method: 'POST', body: JSON.stringify({ user_id: 0, rating, text }) }),
  
  // Admin (Products CRUD)
  createProduct: (data) => request('/products', { method: 'POST', body: JSON.stringify(data) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Cart
  getCart: () => request('/cart'),
  addToCart: (productId, qty = 1) => request('/cart/items', { method: 'POST', body: JSON.stringify({ product_id: productId, qty }) }),
  removeFromCart: (itemId) => request(`/cart/items/${itemId}`, { method: 'DELETE' }),
  checkout: () => request('/cart/checkout', { method: 'POST' }),

  // Orders
  getMyOrders: () => request('/my/orders'),
  setOrderStatus: (id, status) => request(`/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  clearMyOrders: () => request('/my/orders', { method: 'DELETE' }),

  // Admin (Users)
  getUsers: () => request('/users'),
  setUserRole: (id, isAdmin) => request(`/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ is_admin: isAdmin }) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  getAllOrders: () => request('/orders/all'),
};