# ReshamRachna: Ethnic Wear E-Commerce Platform

A full-stack online store for sarees, suits, lehengas, dupattas, kurtis and accessories, with Razorpay payments and an admin dashboard.

**[Live site](https://reshamrachna.onrender.com/)**

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?logo=razorpay&logoColor=white)

## Features

**Shoppers**
- Browse by category, search, filter and sort products
- Cart, wishlist and product reviews
- Checkout as a guest or a signed-in user
- Online payment through Razorpay
- Order tracking and order history
- Contact form and newsletter signup

**Admin**
- Manage products (up to 5 images each) and categories
- Update order status
- View revenue, order, user and review statistics
- Manage reviews, subscribers and contact messages

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript (ES modules, no framework) |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Auth | JWT, express-session, bcrypt |
| Payments | Razorpay |
| Images | Multer, Sharp (stored in MongoDB) |
| Email | Resend |

## How it works

```
Browser ──► Express (static frontend + REST API) ──► MongoDB
   │                 │
   └── Razorpay      └── Resend (email)
```

**Payment flow**
1. The server calculates the cart total and creates a Razorpay order.
2. The customer pays in the Razorpay window.
3. The server verifies the HMAC-SHA256 signature.
4. The order is saved and a confirmation email is attempted.

## Project structure

```
ReshamRachna/
├── backend/
│   ├── config/       # database, email, constants
│   ├── middleware/   # auth, uploads, error handling
│   ├── models/       # Mongoose schemas
│   ├── routes/       # REST API
│   ├── seed/         # sample data
│   └── server.js
└── frontend/
    ├── css/
    ├── js/           # cart, checkout, auth, shop modules
    ├── pages/        # product, admin, about, contact, policies
    └── index.html
```

## Run locally

You need Node.js, MongoDB and a Razorpay test account.

```bash
git clone https://github.com/mayur25shrivastava/ReshamRachna.git
cd ReshamRachna/backend
npm install
cp .env.example .env
```

Set these in `.env`:

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 3000) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET`, `SESSION_SECRET` | Long random strings |
| `FRONTEND_URL` | Allowed origin |
| `ADMIN_PATH` | URL of the admin panel (default `/admin`) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay test keys |
| `RESEND_API_KEY` | Email sending (optional) |

Before seeding, set your own admin email and password in `seed/seed.js`.

```bash
npm run seed    # creates the admin, categories and sample products
npm run dev
```

Open `http://localhost:3000`. The same server serves the frontend and the API.

## API overview

| Base path | Handles |
|---|---|
| `/api/auth` | Register, login, profile, wishlist, password reset |
| `/api/products` | Catalog, images, product management |
| `/api/categories` | Categories |
| `/api/payment` | Razorpay order creation and verification, cash on delivery |
| `/api/orders` | Order history, tracking, status |
| `/api/reviews` | Reviews and subscribers |
| `/api/contact` | Contact messages |
| `/api/admin` | Dashboard statistics and users |

## Author

**Mayur Shrivastava** · [GitHub](https://github.com/mayur25shrivastava) · [LinkedIn](https://linkedin.com/in/mayur25shrivastava)
