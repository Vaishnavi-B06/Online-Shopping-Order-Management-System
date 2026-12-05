# Online Shopping and Order Management System (Cartwell)

A B.Tech IT DBMS project. The website (HTML/CSS/JavaScript) talks to a Node.js + Express API, which reads and writes your **MySQL** database `online_shopping`.

```
OnlineShoppingSystem/
├── frontend/   index, products, login, register, cart, checkout, orders, admin, customers (.html) + style.css + script.js
├── backend/    server.js, db.js, .env.example, package.json, routes/, controllers/, middleware/
├── database/   dbms_queries.sql (all SQL operations for evaluation), sample_data.sql (optional demo products)
└── README.md
```

## 1. Software you need (Windows)
1. **Node.js LTS** (v18 or newer) from https://nodejs.org. Check it with `node -v` in Command Prompt.
2. **MySQL Server + MySQL Workbench** (you already have your `online_shopping` database with the 7 tables).
3. A browser (Chrome or Edge) and optionally VS Code.

## 2. Install the dependencies
Open Command Prompt (or the VS Code terminal) and run:
```
cd path\to\OnlineShoppingSystem\backend
npm install
```
This reads `package.json` and downloads express, mysql2, dotenv, cors, bcryptjs and jsonwebtoken into a `node_modules` folder.

## 3. Configure the `.env` file
1. In the `backend` folder, copy `.env.example` and name the copy `.env`
   (Command Prompt: `copy .env.example .env`).
2. Open `.env` and fill in your values:
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your real MySQL password
DB_NAME=online_shopping
DB_PORT=3306
PORT=5000
JWT_SECRET=any long random text, e.g. my-college-project-secret-2026
ADMIN_EMAIL=admin@cartwell.com
ADMIN_PASSWORD=choose-an-admin-password
```
Never share or upload `.env`. The `.gitignore` already excludes it.

**Why is the admin in `.env`?** Your `Customer` table has no role column and we must not change your schema, so the admin login is checked against `ADMIN_EMAIL` and `ADMIN_PASSWORD` instead. Customers are checked against MySQL.

## 4. (Optional) Add sample products
Products and categories are created from the admin page. For a quick demo, open `database/sample_data.sql` in MySQL Workbench and run it once. It only adds 5 categories and 20 products.

## 5. Start the backend
```
cd path\to\OnlineShoppingSystem\backend
npm start
```
You should see:
```
Server running at http://localhost:5000
MySQL connected.
Schema check passed: all 7 tables and columns found.
```
Keep this window open while you use the site. Press `Ctrl + C` to stop it.

## 6. Open the website
Go to **http://localhost:5000** in your browser. The backend serves the `frontend` folder, so there is nothing else to start.
(Opening the HTML files directly or with VS Code Live Server also works, because `script.js` then calls `http://localhost:5000/api`. The backend must still be running.)

## 7. Test the database connection
Open **http://localhost:5000/api/health**.
- `"database": "connected"` and `"schemaProblems": []` means everything is fine.
- If a table or column does not match the expected schema, `schemaProblems` and the server console list exactly what is different. **The app never changes your tables**, so fix the mismatch yourself in MySQL Workbench.

## 8. How to use each feature
| Who | What to do |
|---|---|
| Customer | **Register** (saves a row in `Customer` and `Address`, password stored as a bcrypt hash) → **Log in** → **Products** (search, category filter, sort by price) → **Add to cart** → **Cart** (change quantity, remove) → **Checkout** (pick or add an address, choose a simulated payment method, Confirm) → **My orders** (history, items, status, cancel while Pending). |
| Admin | Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`. **Admin** page tabs: *Dashboard* (live counts, revenue, recent orders, inventory, status summary), *Products* (add, edit, delete, change stock in the table), *Categories* (add, edit, delete), *Orders* (search, filter, view details, change status). **Customers** page: search, view details, delete. |

Good to know:
- Checkout runs as a **MySQL transaction**: it inserts into `Orders`, `Order_Details`, `Payment` and reduces `Product.stock_quantity`. If anything fails (for example not enough stock), nothing is saved.
- Prices are read from MySQL at checkout, not taken from the browser.
- Card and UPI are marked `Paid` immediately (simulated). Cash on Delivery stays `Pending` until the admin sets the order to `Delivered`.
- Cancelling an order puts the stock back and marks the payment `Refunded` or `Cancelled`.
- The **cart** is kept in the browser (localStorage) until you check out. Everything else lives in MySQL.
- The `Orders` table has no address column, so the chosen address is checked (it must belong to the customer) but is not stored with the order.
- The `Product` table has no image column, so `frontend/script.js` matches each product name to a local photo in `frontend/images/` or a curated product photo URL, falling back to a generated SVG product card if needed.

## 9. API summary
`/api/auth/login` · `/api/customers` (+ `/:id`, `/:id/addresses`) · `/api/products` · `/api/categories` · `/api/orders` · `/api/payments` · `/api/dashboard/stats` · `/api/health`
