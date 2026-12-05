// Login for customers (checked against MySQL) and the admin (checked against .env).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { required } = require('../middleware/validate');

const sign = payload => jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '8h' });

exports.login = asyncHandler(async (req, res) => {
  required(req.body, ['email', 'password']);
  const email = String(req.body.email).trim().toLowerCase();
  const password = String(req.body.password);

  // Admin account (from .env)
  if (process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.toLowerCase()) {
    if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD)
      throw new HttpError(401, 'Incorrect email or password.');
    const user = { id: 0, name: 'Admin', email, role: 'admin' };
    return res.json({ token: sign(user), user });
  }

  // Customer account (from MySQL)
  const [rows] = await pool.query('SELECT customer_id, customer_name, email, password FROM Customer WHERE email = ?', [email]);
  const ok = rows.length && (await bcrypt.compare(password, rows[0].password));
  if (!ok) throw new HttpError(401, 'Incorrect email or password.'); // same message for both cases on purpose
  const user = { id: rows[0].customer_id, name: rows[0].customer_name, email: rows[0].email, role: 'customer' };
  res.json({ token: sign(user), user });
});
