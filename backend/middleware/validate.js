// Small input-validation helpers (beginner friendly, no extra libraries).
const { HttpError } = require('./errorHandler');

const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

function required(body, fields) {
  const missing = fields.filter(f => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new HttpError(400, `Missing required field(s): ${missing.join(', ')}`);
}

function positiveInt(value, name) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${name} must be a positive whole number.`);
  return n;
}

function nonNegativeNumber(value, name, integer = false) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || Number.isNaN(n) || n < 0 || (integer && !Number.isInteger(n)))
    throw new HttpError(400, `${name} must be ${integer ? 'a whole number' : 'a number'} of 0 or more.`);
  return n;
}

module.exports = { isEmail, required, positiveInt, nonNegativeNumber };
