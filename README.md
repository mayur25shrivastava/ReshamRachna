# LUXE Shop — Full-Stack Luxury Shopping App

> **Express.js + MongoDB Backend · Vanilla JS ES Module Frontend**

---

## 📁 Folder Structure

```
luxe-shop/
│
├── frontend/                   ← Pure HTML/CSS/JS (no framework)
│   ├── index.html              ← Main SPA page
│   ├── pages/                  ← (reserved for future pages)
│   ├── assets/                 ← Fonts, icons, static assets
│   ├── css/
│   │   ├── style.css           ← Global variables, reset, typography, buttons
│   │   ├── nav.css             ← Navigation & search overlay
│   │   ├── shop.css            ← Hero, product grid, filter bar, product cards
│   │   └── modals.css          ← Cart drawer, product modal, auth, payment
│   └── js/
│       ├── main.js             ← Entry point — bootstraps all modules
│       ├── api.js              ← All fetch calls to Express API (centralised)
│       ├── store.js            ← Client state: cart, wishlist, auth (localStorage)
│       ├── utils.js            ← Helpers: formatINR, toast, debounce, validators
│       ├── cursor.js           ← Custom cursor animation
│       ├── shop.js             ← Product grid, filters, search, quick-view modal
│       ├── cart.js             ← Cart drawer: open/close, render, add/remove
│       ├── auth.js             ← Auth modal: login, register, logout, my orders
│       └── checkout.js         ← 3-step payment flow → place order API call
│
└── backend/                    ← Express.js REST API
    ├── server.js               ← Entry point, middleware, route mounting
    ├── package.json
    ├── .env                    ← Environment variables (edit before running)
    ├── .gitignore
    ├── config/
    │   ├── db.js               ← Mongoose connection
    │   └── constants.js        ← Shared config (tax rate, categories, etc.)
    ├── models/
    │   ├── Product.js          ← Schema with image Buffer stored in MongoDB
    │   ├── User.js             ← Schema with bcrypt password hashing
    │   └── Order.js            ← Schema with auto-generated orderId
    ├── routes/
    │   ├── productRoutes.js    ← CRUD + /image + /thumbnail + reviews
    │   ├── authRoutes.js       ← Register, login, logout, profile, wishlist
    │   ├── orderRoutes.js      ← Place order, my orders, admin all orders
    │   └── adminRoutes.js      ← Dashboard stats, all users
    ├── middleware/
    │   ├── auth.js             ← JWT protect, adminOnly, optionalAuth
    │   ├── upload.js           ← Multer memory storage (→ MongoDB binary)
    │   └── errorHandler.js     ← Global Express error handler
    ├── seed/
    │   └── seed.js             ← Seeds 12 products with generated PNG images
    └── uploads/                ← (empty — images stored in MongoDB, not disk)
```

---

## 🚀 Quick Start

### 1. Install backend dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
```bash
# backend/.env (already pre-filled for local dev)
PORT=3000
MONGODB_URI=mongodb://localhost:27017/luxe_shop
SESSION_SECRET=change_this_in_production
JWT_SECRET=change_this_in_production
FRONTEND_URL=http://localhost:5500
```

### 3. Start MongoDB
```bash
# macOS (Homebrew)
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Windows
net start MongoDB
```

### 4. Seed the database
```bash
npm run seed
```
Creates **12 products** with programmatically generated PNG images stored
**directly in MongoDB** as binary buffers. Also creates an admin account.

```
Admin email:    admin@luxe.com
Admin password: admin123
```

### 5. Start the API server
```bash
npm run dev       # with auto-restart (nodemon)
npm start         # production
```

API running at: `http://localhost:3000/api`

### 6. Open the frontend
Open `frontend/index.html` with **Live Server** (VS Code extension) or any
static file server:

```bash
# Using npx
npx serve frontend

# Using Python
cd frontend && python3 -m http.server 5500
```

Then visit: `http://localhost:5500`

---

## 🖼 How Images Work

Images are stored as **binary `Buffer` data inside MongoDB** — no filesystem needed.

| Step | What happens |
|------|-------------|
| Admin uploads image | Multer stores it in RAM (`memoryStorage`) |
| `sharp` resizes | Generates a 400px thumbnail |
| Saved to MongoDB | Both `image.data` and `thumbnail.data` as `Buffer` |
| Frontend requests | `GET /api/products/:id/thumbnail` → returns binary with correct `Content-Type` |
| `<img src="...">` | Browser fetches image live from MongoDB via Express |

---

## 📡 API Reference

### Products
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/api/products` | — | List products (`?category=&badge=&search=&sort=&order=&page=&limit=`) |
| GET | `/api/products/:id` | — | Single product detail |
| GET | `/api/products/:id/image` | — | Serve full-size image from MongoDB |
| GET | `/api/products/:id/thumbnail` | — | Serve 400px thumbnail from MongoDB |
| POST | `/api/products` | Admin | Create product (multipart + `image` file) |
| PUT | `/api/products/:id` | Admin | Update product |
| DELETE | `/api/products/:id` | Admin | Soft-delete |
| POST | `/api/products/:id/reviews` | User | Add review |

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | `{ name, email, password }` |
| POST | `/api/auth/login` | `{ email, password }` → JWT |
| POST | `/api/auth/logout` | Destroy session |
| GET | `/api/auth/me` | My profile + wishlist |
| PUT | `/api/auth/me` | Update profile |
| PUT | `/api/auth/wishlist/:productId` | Toggle wishlist |

### Orders
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/orders` | Optional | Place order |
| GET | `/api/orders/my` | User | My order history |
| GET | `/api/orders/:orderId` | User/Admin | Single order |
| GET | `/api/orders` | Admin | All orders |
| PUT | `/api/orders/:orderId/status` | Admin | Update status |

### Admin
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/admin/stats` | Revenue, totals, recent orders |
| GET | `/api/admin/users` | All users |

---

## ➕ Upload a Product via cURL (Admin)

```bash
curl -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer YOUR_JWT" \
  -F "name=New Bag" \
  -F "brand=My Brand" \
  -F "description=A luxury bag." \
  -F "price=9999" \
  -F "oldPrice=14999" \
  -F "category=accessories" \
  -F "badge=new" \
  -F "sizes=S,M,L" \
  -F "image=@/path/to/product.jpg"
```

---

## 🎨 Frontend Architecture

All JS uses **ES Modules** (`type="module"`) — no bundler needed.

| Module | Responsibility |
|--------|---------------|
| `main.js` | Boots all modules on DOMContentLoaded |
| `api.js` | Centralised `fetch()` calls — single source of truth for all API URLs |
| `store.js` | Cart, wishlist, auth state — persisted in `localStorage` |
| `utils.js` | Pure helpers — `formatINR`, `showToast`, `debounce`, validators, counters |
| `cursor.js` | Custom animated cursor with hover effects |
| `shop.js` | Product grid fetch/render, filters, search, quick-view modal |
| `cart.js` | Cart drawer open/close, render items, qty controls |
| `auth.js` | Auth modal, login/register/logout, My Orders view |
| `checkout.js` | 3-step payment flow with form validation → place order |

---

## 🔒 Production Checklist

- [ ] Change `SESSION_SECRET` and `JWT_SECRET` in `.env`
- [ ] Set `NODE_ENV=production`
- [ ] Use **MongoDB Atlas** instead of local MongoDB
- [ ] Enable HTTPS
- [ ] Add `express-rate-limit`
- [ ] Update `FRONTEND_URL` to your deployed domain in CORS config
- [ ] Set `cookie.secure = true` (handled automatically when `NODE_ENV=production`)
