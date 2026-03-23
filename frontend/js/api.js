/**
 * LUXE Shop — API Service
 * Centralises all HTTP calls to the Express backend.
 * js/api.js
 */

// Auto-detect — works on localhost AND production on any domain
const BASE_URL = window.location.origin + '/api';

/* ── Token helpers ───────────────────────────────────────────────────── */
export const getToken   = ()  => localStorage.getItem('luxe_token');
export const setToken   = (t) => localStorage.setItem('luxe_token', t);
export const clearToken = ()  => localStorage.removeItem('luxe_token');

/* ── Core fetch wrapper ──────────────────────────────────────────────── */
async function request(method, path, body = null, isFormData = false) {
  const headers = {};

  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData) headers['Content-Type'] = 'application/json';

  const options = { method, headers, credentials: 'include' };
  if (body) options.body = isFormData ? body : JSON.stringify(body);

  try {
    const res  = await fetch(`${BASE_URL}${path}`, options);
    const data = await res.json();
    return data;
  } catch (err) {
    console.error(`[API] ${method} ${path} failed:`, err);
    return { success: false, message: 'Network error — is the server running?' };
  }
}

/* ════════════════════════════════════════════════════════════════════════
   PRODUCTS
   ════════════════════════════════════════════════════════════════════════ */

/**
 * Fetch product list.
 * @param {Object} params - { category, badge, search, sort, order, page, limit }
 */
export const fetchProducts = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v) qs.set(k, v); });
  return request('GET', `/products?${qs.toString()}`);
};

/** Fetch single product by MongoDB _id */
export const fetchProduct = (id) => request('GET', `/products/${id}`);

/** Serve full image — returns a URL string, not JSON */
export const productImageUrl     = (id) => `${BASE_URL}/products/${id}/image`;

/** Serve thumbnail — returns a URL string */
export const productThumbnailUrl = (id) => `${BASE_URL}/products/${id}/thumbnail`;

/** Add a review (requires auth) */
export const addReview = (id, payload) => request('POST', `/products/${id}/reviews`, payload);

/* ── Admin product management ────────────────────────────────────────── */

/**
 * Create a new product (admin).
 * @param {FormData} formData - must include `image` file field
 */
export const createProduct = (formData) =>
  request('POST', '/products', formData, true);

/**
 * Update a product (admin).
 * @param {string}   id
 * @param {FormData} formData
 */
export const updateProduct = (id, formData) =>
  request('PUT', `/products/${id}`, formData, true);

/** Soft-delete a product (admin) */
export const deleteProduct = (id) => request('DELETE', `/products/${id}`);

/* ════════════════════════════════════════════════════════════════════════
   AUTH
   ════════════════════════════════════════════════════════════════════════ */

export const register = (payload) => request('POST', '/auth/register', payload);
export const login    = (payload) => request('POST', '/auth/login',    payload);
export const logout   = ()        => request('POST', '/auth/logout');
export const getMe    = ()        => request('GET',  '/auth/me');
export const updateMe = (payload) => request('PUT',  '/auth/me', payload);

/** Toggle wishlist item — returns { action: 'added'|'removed', wishlist } */
export const toggleWishlistItem = (productId) =>
  request('PUT', `/auth/wishlist/${productId}`);

/* ════════════════════════════════════════════════════════════════════════
   ORDERS
   ════════════════════════════════════════════════════════════════════════ */

/**
 * Place an order.
 * @param {{ items, shipping, payment }} payload
 */
export const placeOrder = (payload) => request('POST', '/orders', payload);

/** Get logged-in user's order history */
export const fetchMyOrders = () => request('GET', '/orders/my');

/** Get a single order by orderId string */
export const fetchOrder = (orderId) => request('GET', `/orders/${orderId}`);

/* ════════════════════════════════════════════════════════════════════════
   ADMIN
   ════════════════════════════════════════════════════════════════════════ */

export const fetchAdminStats = () => request('GET', '/admin/stats');
export const fetchAllUsers   = () => request('GET', '/admin/users');

export const fetchAllOrders = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request('GET', `/orders?${qs}`);
};

export const updateOrderStatus = (orderId, status) =>
  request('PUT', `/orders/${orderId}/status`, { status });

/* ════════════════════════════════════════════════════════════════════════
   RAZORPAY PAYMENT
   ════════════════════════════════════════════════════════════════════════ */

/**
 * Step 1 — Create Razorpay order on backend
 * Returns { orderId, amount, currency, keyId, breakdown }
 */
export const createRazorpayOrder = (items) =>
  request('POST', '/payment/create-order', { items });

/**
 * Step 2 — Verify payment after Razorpay popup closes
 * Returns { success, order }
 */
export const verifyRazorpayPayment = (payload) =>
  request('POST', '/payment/verify', payload);

/**
 * COD order — no Razorpay needed
 */
export const placeCODOrder = (payload) =>
  request('POST', '/payment/cod', payload);

/* ════════════════════════════════════════════════════════════════════════
   REVIEWS & NEWSLETTER
   ════════════════════════════════════════════════════════════════════════ */

/** Fetch featured reviews from all products */
export const fetchFeaturedReviews = () => request('GET', '/reviews/featured');

/** Subscribe to newsletter */
export const subscribeEmail = (email) => request('POST', '/reviews/subscribe', { email });

/* ── CATEGORIES ── */
export const fetchCategories    = ()       => request('GET',    '/categories');
export const createCategory     = (data)   => request('POST',   '/categories', data);
export const updateCategory     = (id, d)  => request('PUT',    `/categories/${id}`, d);
export const deleteCategory     = (id)     => request('DELETE', `/categories/${id}`);
