const testCaseRepository = require('../repositories/testCase.repository');
const suiteRepository = require('../repositories/suite.repository');
const { withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');

const { paginationMeta } = require('../utils/pagination');


const { sanitizeText, sanitizeTags } = require('../utils/sanitize');
const { toCsv } = require('../utils/csv');
const { assertProjectAccess, assertTestCaseAccess } = require('./access.service');
const { invalidateAnalytics } = require('./cacheInvalidation.service');
const { invalidatePattern } = require('../utils/cache');

function cleanFields(payload) {
  const cleaned = {};
  for (const key of ['title', 'description', 'preconditions', 'postconditions']) {
    if (payload[key] !== undefined) cleaned[key] = sanitizeText(payload[key]);
  }
  if (payload.title !== undefined) cleaned.title = sanitizeText(payload.title, 200);
  if (payload.tags !== undefined) cleaned.tags = sanitizeTags(payload.tags);
  if (payload.priority !== undefined) cleaned.priority = payload.priority;
  if (payload.type !== undefined) cleaned.type = payload.type;
  if (payload.steps !== undefined) {
    cleaned.steps = payload.steps.map((step) => ({
      action: sanitizeText(step.action, 2000),
      expectedResult: sanitizeText(step.expectedResult, 2000),
    }));
  }
  return cleaned;
}

async function invalidateSuites() {
  await invalidatePattern('suites:*');
}

async function list(user, query) {
  if (query.projectId) await assertProjectAccess(user, query.projectId);
  const { rows, total } = await testCaseRepository.list({ user, ...query });
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function getById(user, id) {
  const testCase = await testCaseRepository.findById(id);
  if (!testCase) throw ApiError.notFound('Test case not found');
  await assertProjectAccess(user, testCase.project_id);
  return testCase;
}

async function create(user, payload) {
  await assertProjectAccess(user, payload.projectId);
  const data = cleanFields(payload);
  const created = await withTransaction(async (client) => {
    const testCase = await testCaseRepository.create(client, {
      ...data,
      projectId: payload.projectId,
      createdBy: user.id,
      tags: data.tags || [],
      description: data.description || '',
      preconditions: data.preconditions || '',
      postconditions: data.postconditions || '',
      priority: data.priority || 'medium',
      type: data.type || 'functional',
    });
    await testCaseRepository.insertSteps(client, testCase.id, data.steps || []);
    return testCase;
  });
  await invalidateAnalytics();
  return testCaseRepository.findById(created.id);
}

async function update(user, id, payload) {
  const existing = await testCaseRepository.findById(id);
  if (!existing) throw ApiError.notFound('Test case not found');
  await assertProjectAccess(user, existing.project_id);

  const data = cleanFields(payload);
  await withTransaction(async (client) => {
    await testCaseRepository.update(id, data);
    if (data.steps) await testCaseRepository.replaceSteps(client, id, data.steps);
  });
  await invalidateAnalytics();
  return testCaseRepository.findById(id);
}

async function remove(user, id) {
  const existing = await testCaseRepository.findById(id);
  if (!existing) throw ApiError.notFound('Test case not found');
  await assertProjectAccess(user, existing.project_id);
  await testCaseRepository.remove([id]);
  await Promise.all([invalidateAnalytics(), invalidateSuites()]);
  return { id };
}

async function bulk(user, { action, ids, priority, suiteId }) {
  const uniqueIds = [...new Set(ids)];
  const found = await testCaseRepository.findByIds(uniqueIds);
  if (found.length !== uniqueIds.length) {
    throw ApiError.notFound('One or more test cases do not exist');
  }
  for (const projectId of [...new Set(found.map((row) => row.project_id))]) {
    await assertProjectAccess(user, projectId);
  }

  if (action === 'delete') {
    await testCaseRepository.remove(uniqueIds);
    await Promise.all([invalidateAnalytics(), invalidateSuites()]);
    return { action, affected: uniqueIds.length };
  }

  if (action === 'updatePriority') {
    await testCaseRepository.updatePriorityBulk(uniqueIds, priority);
    await invalidateAnalytics();
    return { action, affected: uniqueIds.length, priority };
  }

  if (action === 'assignToSuite') {
    const suite = await suiteRepository.findById(suiteId);
    if (!suite) throw ApiError.notFound('Suite not found');
    await assertProjectAccess(user, suite.project_id);
    const mismatched = found.filter((row) => row.project_id !== suite.project_id);
    if (mismatched.length) throw ApiError.badRequest('All test cases must belong to the suite project');
    const added = await suiteRepository.addCases(suiteId, uniqueIds);
    await invalidateSuites();
    return { action, affected: added.length, suiteId };
  }

  throw ApiError.badRequest('Unsupported bulk action');
}

async function exportCsv(user, query) {
  await assertProjectAccess(user, query.projectId);
  const rows = await testCaseRepository.exportRows({ user, ...query });
  const headers = [
    'id',
    'title',
    'description',
    'priority',
    'type',
    'preconditions',
    'postconditions',
    'tags',
    'project_name',
    'step_count',
    'last_status',
    'created_at',
  ];
  return toCsv(
    headers,
    rows.map((row) => ({
      ...row,
      tags: (row.tags || []).join(', '),
      created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    }))
  );
}

async function assertAccessForId(user, id) {
  return assertTestCaseAccess(user, id);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  bulk,
  exportCsv,
  assertAccessForId,
  cleanFields,
};
