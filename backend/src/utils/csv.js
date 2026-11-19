const { stringify } = require('csv-stringify/sync');

// Prevent spreadsheet formula injection (CSV injection).
function escapeFormula(value) {
  if (typeof value !== 'string') return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function toCsv(headers, rows) {
  const records = rows.map((row) =>
    headers.map((header) => escapeFormula(row[header] === null || row[header] === undefined ? '' : String(row[header])))
  );
  return stringify([headers, ...records]);
}

module.exports = { toCsv, escapeFormula };
