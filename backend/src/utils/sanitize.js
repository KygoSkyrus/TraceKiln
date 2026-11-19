const sanitizeHtml = require('sanitize-html');

const SANITIZE_OPTIONS = {
  allowedTags: [],
  allowedAttributes: {},
  disallowedTagsMode: 'discard',
};

/** Strips all HTML from free text and trims whitespace. */
function sanitizeText(value, maxLength) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') return '';
  const clean = sanitizeHtml(value, SANITIZE_OPTIONS).trim();
  return maxLength ? clean.slice(0, maxLength) : clean;
}

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  return [...new Set(tags.map((tag) => sanitizeText(String(tag), 30)).filter(Boolean))].slice(0, 20);
}

module.exports = { sanitizeText, sanitizeTags };
