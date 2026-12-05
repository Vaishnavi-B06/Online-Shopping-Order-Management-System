const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { required } = require('../middleware/validate');

// GET /api/categories  (includes how many products each category has)
exports.list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.category_id, c.category_name, c.description, COUNT(p.product_id) AS product_count
     FROM Category c LEFT JOIN Product p ON p.category_id = c.category_id
     GROUP BY c.category_id, c.category_name, c.description ORDER BY c.category_name`);
  res.json(rows);
});

exports.create = asyncHandler(async (req, res) => {
  required(req.body, ['category_name']);
  const [r] = await pool.query('INSERT INTO Category (category_name, description) VALUES (?, ?)',
    [req.body.category_name.trim(), req.body.description || null]);
  res.status(201).json({ category_id: r.insertId, message: 'Category added.' });
});

exports.update = asyncHandler(async (req, res) => {
  required(req.body, ['category_name']);
  const [r] = await pool.query('UPDATE Category SET category_name = ?, description = ? WHERE category_id = ?',
    [req.body.category_name.trim(), req.body.description || null, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Category not found.');
  res.json({ message: 'Category updated.' });
});

exports.remove = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM Category WHERE category_id = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Category not found.');
  res.json({ message: 'Category deleted.' });
});
