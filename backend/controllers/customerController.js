const bcrypt = require('bcryptjs');
const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { isEmail, required } = require('../middleware/validate');

// Never select the password column in responses.
const SAFE_COLS = 'customer_id, customer_name, email, phone, created_at';

function checkPhone(phone) {
  if (phone && !/^\d{10,15}$/.test(phone)) throw new HttpError(400, 'Phone must be 10 to 15 digits.');
}
function checkAddress(a) {
  required(a, ['street', 'city', 'state', 'pincode']);
  if (!/^\d{6}$/.test(String(a.pincode))) throw new HttpError(400, 'Pincode must be 6 digits.');
}

// GET /api/customers?search=  (admin)
exports.list = asyncHandler(async (req, res) => {
  const params = [];
  let sql = `SELECT c.customer_id, c.customer_name, c.email, c.phone, c.created_at,
             (SELECT COUNT(*) FROM Orders o WHERE o.customer_id = c.customer_id) AS order_count
             FROM Customer c`;
  if (req.query.search) {
    sql += ' WHERE c.customer_name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?';
    const like = `%${req.query.search}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY c.created_at DESC, c.customer_id DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

// GET /api/customers/:id  -> customer + addresses + orders
exports.get = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`SELECT ${SAFE_COLS} FROM Customer WHERE customer_id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Customer not found.');
  const [addresses] = await pool.query('SELECT * FROM Address WHERE customer_id = ?', [req.params.id]);
  const [orders] = await pool.query(
    'SELECT order_id, order_date, order_status, total_amount FROM Orders WHERE customer_id = ? ORDER BY order_date DESC', [req.params.id]);
  res.json({ ...rows[0], addresses, orders });
});

// POST /api/customers  (registration: saves customer + address in one transaction)
exports.create = asyncHandler(async (req, res) => {
  const b = req.body;
  required(b, ['customer_name', 'email', 'password']);
  if (!isEmail(b.email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (String(b.password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  checkPhone(b.phone);
  checkAddress(b);

  const hash = await bcrypt.hash(String(b.password), 10); // never store plain passwords
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [c] = await conn.query('INSERT INTO Customer (customer_name, email, phone, password) VALUES (?, ?, ?, ?)',
      [b.customer_name.trim(), b.email.trim().toLowerCase(), b.phone || null, hash]);
    await conn.query('INSERT INTO Address (customer_id, street, city, state, pincode) VALUES (?, ?, ?, ?, ?)',
      [c.insertId, b.street.trim(), b.city.trim(), b.state.trim(), String(b.pincode)]);
    await conn.commit();
    res.status(201).json({ customer_id: c.insertId, message: 'Registration successful.' });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
});

// PUT /api/customers/:id  (any field is optional; password is re-hashed if sent)
exports.update = asyncHandler(async (req, res) => {
  const b = req.body;
  if (b.email !== undefined && !isEmail(b.email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (b.phone !== undefined) checkPhone(b.phone);
  if (b.password && String(b.password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  const [r] = await pool.query(
    `UPDATE Customer SET customer_name = COALESCE(?, customer_name), email = COALESCE(?, email), phone = COALESCE(?, phone)
     WHERE customer_id = ?`,
    [b.customer_name || null, b.email ? b.email.trim().toLowerCase() : null, b.phone || null, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Customer not found.');
  if (b.password) await pool.query('UPDATE Customer SET password = ? WHERE customer_id = ?', [await bcrypt.hash(String(b.password), 10), req.params.id]);
  res.json({ message: 'Customer updated.' });
});

// DELETE /api/customers/:id (admin). Fails with 409 if the customer has orders.
exports.remove = asyncHandler(async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM Address WHERE customer_id = ?', [req.params.id]);
    const [r] = await conn.query('DELETE FROM Customer WHERE customer_id = ?', [req.params.id]);
    if (!r.affectedRows) throw new HttpError(404, 'Customer not found.');
    await conn.commit();
    res.json({ message: 'Customer deleted.' });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
});

exports.listAddresses = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Address WHERE customer_id = ?', [req.params.id]);
  res.json(rows);
});

exports.addAddress = asyncHandler(async (req, res) => {
  checkAddress(req.body);
  const b = req.body;
  const [r] = await pool.query('INSERT INTO Address (customer_id, street, city, state, pincode) VALUES (?, ?, ?, ?, ?)',
    [req.params.id, b.street.trim(), b.city.trim(), b.state.trim(), String(b.pincode)]);
  res.status(201).json({ address_id: r.insertId, message: 'Address saved.' });
});
