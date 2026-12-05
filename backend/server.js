// server.js - starts the Express API and also serves the frontend folder.
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json());

// API routes (one file per feature)
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));

// Quick way to test the database connection: open http://localhost:5000/api/health
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    const problems = await pool.checkSchema();
    res.json({ status: 'ok', database: 'connected', schemaProblems: problems });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'not connected', message: err.message });
  }
});

// Serve the website so it works at http://localhost:5000
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use('/api', notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connected.');
    const problems = await pool.checkSchema();
    if (problems.length) {
      console.warn('\nSCHEMA MISMATCH (your database was NOT changed):');
      problems.forEach(p => console.warn(' - ' + p));
    } else {
      console.log('Schema check passed: all 7 tables and columns found.');
    }
  } catch (err) {
    console.error('Could not connect to MySQL:', err.message);
    console.error('Check DB_HOST, DB_USER, DB_PASSWORD, DB_NAME and DB_PORT in backend/.env');
  }
});
