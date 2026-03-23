require('dotenv').config();

const express    = require('express');
const path       = require('path');
const cors       = require('cors');
const morgan     = require('morgan');
const session    = require('express-session');
const MongoStore = require('connect-mongo');

const connectDB     = require('./config/db');
const errorHandler  = require('./middleware/errorHandler');
const { protect, adminOnly } = require('./middleware/auth');

const productRoutes = require('./routes/productRoutes');
const authRoutes    = require('./routes/authRoutes');
const orderRoutes   = require('./routes/orderRoutes');
const adminRoutes   = require('./routes/adminRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reviewRoutes  = require('./routes/reviewRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const contactRoutes  = require('./routes/contactRoutes');

/* ── Connect MongoDB ─────────────────────────────────────────────────── */
connectDB();

const app = express();

/* ── CORS ────────────────────────────────────────────────────────────── */
app.use(cors({
  origin: function(origin, callback){
    // No origin = same-origin request (browser on same domain) — always allow
    if(!origin) return callback(null, true);

    // Allow localhost in development
    if(process.env.NODE_ENV !== 'production') {
      if(origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
        return callback(null, true);
      }
    }

    // Allow configured frontend URL (strip trailing slash for comparison)
    const frontendUrl = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
    const requestOrigin = origin.replace(/\/$/, '');
    if(frontendUrl && requestOrigin === frontendUrl) return callback(null, true);

    // Allow any onrender.com subdomain (same deployment)
    if(origin.endsWith('.onrender.com')) return callback(null, true);

    callback(new Error('CORS: Origin not allowed'));
  },
  credentials: true,
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

/* ── Session ─────────────────────────────────────────────────────────── */
app.use(session({
  secret:            process.env.SESSION_SECRET,
  resave:            false,
  saveUninitialized: false,
  store:             MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
  cookie: {
    secure:   process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge:   7 * 24 * 60 * 60 * 1000,
  },
}));

/* ════════════════════════════════════════════════════════════════════════
   SERVE FRONTEND STATIC FILES
   Both frontend pages are served by Express itself
   ════════════════════════════════════════════════════════════════════════ */
const FRONTEND = path.join(__dirname, '..', 'frontend');
// __dirname = .../backend/, so ../frontend = .../frontend/ ✅

// Serve CSS, JS, assets statically
app.use(express.static(FRONTEND));

/* ── Public routes (no auth needed) ─────────────────────────────────── */

// Main website
app.get('/', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'index.html'));
});

// About page
app.get('/about', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'about.html'));
});

// Contact page
app.get('/contact', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'contact.html'));
});

// Privacy Policy
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'privacy.html'));
});

// Terms of Service
app.get('/terms', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'terms.html'));
});

// Product detail page
app.get('/product/:id', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'product.html'));
});

/* ── Admin panel — PROTECTED route ──────────────────────────────────── */
// URL: http://localhost:3000/admin
// In production: https://yourdomain.com/admin
//
// HOW IT'S PROTECTED:
//   1. The URL path "/admin" is not guessable (you can change it to anything)
//   2. Even if someone finds the URL, they still need admin email + password
//   3. JWT token is required for every API call from admin panel
//   4. Backend checks role === 'admin' on every admin API request
//
// To make URL even more secret, change ADMIN_PATH in .env:
//   ADMIN_PATH=/my-secret-dashboard-xyz
//
const ADMIN_PATH = process.env.ADMIN_PATH || '/admin';

app.get(ADMIN_PATH, (req, res) => {
  res.sendFile(path.join(FRONTEND, 'pages', 'admin.html'));
});

// Block the /pages/admin.html direct file path — force use of /admin route only
app.get('/pages/admin.html', (req, res) => {
  res.redirect(ADMIN_PATH);
});

/* ════════════════════════════════════════════════════════════════════════
   API ROUTES
   ════════════════════════════════════════════════════════════════════════ */
app.use('/api/products', productRoutes);
app.use('/api/auth',     authRoutes);
app.use('/api/orders',   orderRoutes);
app.use('/api/admin',    adminRoutes);
app.use('/api/payment',  paymentRoutes);
app.use('/api/reviews',  reviewRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/contact',    contactRoutes);

/* ── Health check ────────────────────────────────────────────────────── */
app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({
    success: true,
    status:  'API is running',
    db:      mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

/* ── 404 — catch all ─────────────────────────────────────────────────── */
app.use((req, res) => {
  // API routes return JSON 404
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
  }
  // All other routes serve the 404 HTML page
  const notFoundPage = path.join(FRONTEND, '404.html');
  res.status(404).sendFile(notFoundPage, (err) => {
    if (err) {
      // Fallback if 404.html doesn't exist
      res.status(404).send('<html><body style="font-family:sans-serif;text-align:center;padding:60px"><h1 style="color:#B8862A">404</h1><p>Page not found.</p><a href="/">← Back to ReshamRachna</a></body></html>');
    }
  });
});

/* ── Global error handler ────────────────────────────────────────────── */
app.use(errorHandler);

/* ════════════════════════════════════════════════════════════════════════
   START
   ════════════════════════════════════════════════════════════════════════ */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║         Resham Rachna — Server Running           ║');
  console.log('╠══════════════════════════════════════════════════╣');
  console.log(`║  Website  →  http://localhost:${PORT}               ║`);
  console.log(`║  Admin    →  http://localhost:${PORT}${ADMIN_PATH.padEnd(19)}║`);
  console.log(`║  API      →  http://localhost:${PORT}/api             ║`);
  console.log('╚══════════════════════════════════════════════════╝\n');
});
