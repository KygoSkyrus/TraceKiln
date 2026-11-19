const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePagination(query = {}, options = {}) {
  const defaultLimit = options.defaultLimit || DEFAULT_LIMIT;
  const maxLimit = options.maxLimit || MAX_LIMIT;
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;

  return { page, limit, offset: (page - 1) * limit };
}

function paginationMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
    hasNext: page * limit < total,
  };
}

const SORT_ORDERS = new Set(['asc', 'desc']);

function parseSort(query, allowed, fallback) {
  const sortBy = allowed.includes(query.sortBy) ? query.sortBy : fallback;
  const order = SORT_ORDERS.has(String(query.order || '').toLowerCase())
    ? String(query.order).toLowerCase()
    : 'desc';
  return { sortBy, order };
}

module.exports = { parsePagination, paginationMeta, parseSort, DEFAULT_LIMIT, MAX_LIMIT };
