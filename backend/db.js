// db.js - MySQL connection pool + a read-only schema check.
require('dotenv').config();
const mysql = require('mysql2/promise');

// A pool keeps several connections open and reuses them (faster than opening one per request).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'online_shopping',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true // return DECIMAL columns as numbers instead of strings
});

// The schema the app expects. We only READ information_schema; we never change your tables.
const expected = {
  Customer: ['customer_id', 'customer_name', 'email', 'phone', 'password', 'created_at'],
  Address: ['address_id', 'customer_id', 'street', 'city', 'state', 'pincode'],
  Category: ['category_id', 'category_name', 'description'],
  Product: ['product_id', 'product_name', 'category_id', 'price', 'stock_quantity', 'description'],
  Orders: ['order_id', 'customer_id', 'order_date', 'order_status', 'total_amount'],
  Order_Details: ['order_detail_id', 'order_id', 'product_id', 'quantity', 'unit_price'],
  Payment: ['payment_id', 'order_id', 'payment_date', 'payment_method', 'payment_status', 'amount']
};

// Returns a list of problems (empty list = schema matches).
async function checkSchema() {
  const [rows] = await pool.query(
    'SELECT LOWER(TABLE_NAME) AS t, LOWER(COLUMN_NAME) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?',
    [process.env.DB_NAME]
  );
  const have = {};
  rows.forEach(r => (have[r.t] = have[r.t] || new Set()).add(r.c));
  const problems = [];
  for (const [table, cols] of Object.entries(expected)) {
    const found = have[table.toLowerCase()];
    if (!found) { problems.push(`Missing table: ${table}`); continue; }
    cols.forEach(c => { if (!found.has(c)) problems.push(`Table ${table} is missing column: ${c}`); });
  }
  return problems;
}

module.exports = pool;
module.exports.checkSchema = checkSchema;
