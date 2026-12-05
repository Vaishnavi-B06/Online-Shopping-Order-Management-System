const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { required, positiveInt, nonNegativeNumber } = require('../middleware/validate');

// GET /api/products?search=&category=&sort=price_asc|price_desc
exports.list = asyncHandler(async (req, res) => {
  const { search, category, sort } = req.query;
  const params = [];
  let sql = `SELECT p.product_id, p.product_name, p.category_id, c.category_name, p.price, p.stock_quantity, p.description
             FROM Product p LEFT JOIN Category c ON p.category_id = c.category_id WHERE 1=1`;
  if (search) { sql += ' AND (p.product_name LIKE ? OR p.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (category) { sql += ' AND p.category_id = ?'; params.push(Number(category)); }
  // ORDER BY cannot use "?" so we pick from a fixed list (prevents SQL injection)
  const orders = { price_asc: 'p.price ASC', price_desc: 'p.price DESC' };
  sql += ' ORDER BY ' + (orders[sort] || 'p.product_id DESC');
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

exports.get = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.*, c.category_name FROM Product p LEFT JOIN Category c ON p.category_id = c.category_id WHERE p.product_id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Product not found.');
  res.json(rows[0]);
});

function readBody(b) {
  required(b, ['product_name', 'price']);
  return [
    b.product_name.trim(),
    b.category_id ? positiveInt(b.category_id, 'category_id') : null,
    nonNegativeNumber(b.price, 'Price'),
    b.stock_quantity === undefined || b.stock_quantity === '' ? 0 : nonNegativeNumber(b.stock_quantity, 'Stock', true),
    b.description || null
  ];
}

exports.create = asyncHandler(async (req, res) => {
  const [r] = await pool.query(
    'INSERT INTO Product (product_name, category_id, price, stock_quantity, description) VALUES (?, ?, ?, ?, ?)', readBody(req.body));
  res.status(201).json({ product_id: r.insertId, message: 'Product added.' });
});

exports.update = asyncHandler(async (req, res) => {
  const [r] = await pool.query(
    'UPDATE Product SET product_name = ?, category_id = ?, price = ?, stock_quantity = ?, description = ? WHERE product_id = ?',
    [...readBody(req.body), req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Product not found.');
  res.json({ message: 'Product updated.' });
});

exports.remove = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM Product WHERE product_id = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Product not found.');
  res.json({ message: 'Product deleted.' });
});
