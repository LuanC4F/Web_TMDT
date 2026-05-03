# 🏪 KhoBau Digital

> Premium Digital Subscriptions Marketplace — Built with Vanilla PHP + JS

A full-stack e-commerce platform for selling digital subscription services (YouTube Premium, CapCut Pro, Duolingo, Google One, etc.)

---

## ✨ Features

### Customer Side
- 🛒 Product catalog with category filters & search
- 🛍️ Shopping cart (persistent via database)
- 💳 PayOS payment gateway integration
- 📧 OTP email verification (via Gmail SMTP)
- 📦 Order history with pay/cancel actions
- 💬 Real-time chat support (short polling)
- 🌐 Bilingual support (EN/VI)
- 👤 User profile management

### Admin Dashboard
- 📊 KPI dashboard with trend charts (Canvas-based)
- 📦 Product CRUD management
- 👥 User management (block/unblock/reset password)
- 🧾 Order management with status updates
- 🎟️ Voucher system (global + product-specific)
- 💬 Chat inbox with real-time messaging
- 🔔 Telegram bot notifications

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Vanilla HTML/CSS/JS (no framework) |
| **Backend** | PHP 7.4+ (PDO, Session-based auth) |
| **Database** | MySQL / MariaDB |
| **Payment** | PayOS (Vietnamese payment gateway) |
| **Notifications** | Telegram Bot API |
| **Email** | Raw SMTP sockets (Gmail) |
| **Fonts** | Cormorant Garamond + Inter (Google Fonts) |

---

## 📁 Project Structure

```
├── index.html              # Storefront (homepage)
├── checkout.html            # Checkout page
├── receipt.html             # Payment receipt
├── orders.html              # Order history
├── admin.html               # Admin dashboard
├── profile.html             # User profile
├── css/
│   └── style.css            # Design system (2400+ lines)
├── js/
│   ├── app.js               # Storefront logic
│   ├── admin.js             # Admin dashboard logic
│   └── i18n.js              # Internationalization (EN/VI)
├── api/
│   ├── index.php            # API router
│   ├── config.example.php   # Config template (copy to config.php)
│   ├── handlers/            # 17 API handlers
│   └── helpers/
│       └── email.php        # SMTP email sender
├── assets/
│   └── products/            # Product images
├── database/
│   └── schema.sql           # Clean database schema
└── .htaccess                # URL rewriting rules
```

---

## 🚀 Setup

### 1. Clone & Configure

```bash
git clone https://github.com/YOUR_USERNAME/khobau-digital.git
cd khobau-digital

# Create config from template
cp api/config.example.php api/config.php
# Edit api/config.php with your credentials
```

### 2. Database

Import the schema into your MySQL database:

```bash
mysql -u root -p your_database < database/schema.sql
```

### 3. PayOS Setup

1. Register at [payos.vn](https://payos.vn)
2. Get your Client ID, API Key, and Checksum Key
3. Set webhook URL to: `https://your-domain.com/api/index.php?route=webhook/payos`

### 4. Deploy

Upload all files to your PHP hosting (Apache with mod_rewrite).

The `.htaccess` handles:
- `/admin` → `admin.html`
- `/api/*` → `api/index.php` (query string routing)
- Blocks access to sensitive files

---

## 📸 Screenshots

> _Coming soon_

---

## 📝 API Endpoints

### Public
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/products` | List active products |
| GET | `/api/products/:id` | Get single product |

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register (requires OTP) |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Get current user |

### OTP
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/otp/send` | Send OTP to email |
| POST | `/api/otp/verify` | Verify OTP code |

### Cart (Auth required)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/cart` | Get cart |
| POST | `/api/cart/items` | Add item |
| PUT | `/api/cart/items/:id` | Update quantity |
| DELETE | `/api/cart/items/:id` | Remove item |

### Orders (Auth required)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/orders` | Create order (checkout) |
| GET | `/api/orders` | Order history |
| GET | `/api/orders/:id` | Order detail |
| DELETE | `/api/orders/:id` | Cancel unpaid order |

### Payment (Auth required)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/payment/create` | Create PayOS payment |
| POST | `/api/payment/free` | Complete free order |
| GET | `/api/payment/status/:id` | Check payment status |

### Admin (Admin role required)
- Dashboard, Products CRUD, Users, Orders, Vouchers, Chat — all under `/api/admin/*`

---

## 📄 License

This project is for educational/reference purposes.

---

> Built with ❤️ using pure PHP + Vanilla JS — no frameworks needed.
