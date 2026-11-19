const crypto = require('crypto');
const suiteRepository = require('../repositories/suite.repository');
const userRepository = require('../repositories/user.repository');
const { withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { paginationMeta } = require('../utils/pagination');
const { sanitizeText } = require('../utils/sanitize');
const { getOrSet, rememberKey, invalidatePattern } = require('../utils/cache');
const { assertProjectAccess, assertSuiteAccess } = require('./access.service');
const { invalidateAnalytics } = require('./cacheInvalidation.service');

const SUITE_TTL_SECONDS = 30 * 60;

async function invalidateSuiteCaches() {
  await invalidatePattern('suites:*');
}

async function list(user, query, req) {
  if (query.projectId) await assertProjectAccess(user, query.projectId);
  const scopeKey = query.projectId || 'all';
  const key = `suites:${scopeKey}:${query.page}:${query.limit}:${query.sortBy || 'created_at'}:${query.order || 'desc'}:${query.q || ''}`;
  const result = await getOrSet(
    key,
    SUITE_TTL_SECONDS,
    async () => {
      const { rows, total } = await suiteRepository.list({ user, ...query });
      return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
    },
    req
  );
  await rememberKey(`suites:${scopeKey}:keys`, key);
  return result;
}

async function getById(user, id) {
  const suite = await suiteRepository.findById(id);
  if (!suite) throw ApiError.notFound('Suite not found');
  await assertProjectAccess(user, suite.project_id);
  const cases = await suiteRepository.listCases(id);
  return { ...suite, cases };
}

async function create(user, payload) {
  await assertProjectAccess(user, payload.projectId);
  const suite = await suiteRepository.create({
    projectId: payload.projectId,
    name: sanitizeText(payload.name, 160),
    description: sanitizeText(payload.description),
    createdBy: user.id,
  });
  await invalidateSuiteCaches();
  return suiteRepository.findById(suite.id);
}

async function update(user, id, payload) {
  await assertSuiteAccess(user, id);
  const data = {};
  if (payload.name !== undefined) data.name = sanitizeText(payload.name, 160);
  if (payload.description !== undefined) data.description = sanitizeText(payload.description);
  const updated = await suiteRepository.update(id, data);
  await invalidateSuiteCaches();
  return suiteRepository.findById(updated.id);
}

async function remove(user, id) {
  await assertSuiteAccess(user, id);
  await suiteRepository.remove(id);
  await invalidateSuiteCaches();
  return { id };
}

async function addCases(user, id, testCaseIds) {
  const suite = await assertSuiteAccess(user, id);
  const testCaseRepository = require('../repositories/testCase.repository');
  const found = await testCaseRepository.findByIds(testCaseIds);
  if (found.length !== testCaseIds.length) throw ApiError.notFound('One or more test cases do not exist');
  if (found.some((row) => row.project_id !== suite.project_id)) {
    throw ApiError.badRequest('Test cases must belong to the same project as the suite');
  }
  await suiteRepository.addCases(id, testCaseIds);
  await invalidateSuiteCaches();
  return suiteRepository.listCases(id);
}

async function removeCase(user, id, testCaseId) {
  await assertSuiteAccess(user, id);
  const removed = await suiteRepository.removeCase(id, testCaseId);
  if (!removed) throw ApiError.notFound('Test case is not in this suite');
  await invalidateSuiteCaches();
  return suiteRepository.listCases(id);
}

async function execute(user, id, { assignedTo }) {
  const suite = await assertSuiteAccess(user, id);

  let assigneeId = assignedTo || null;
  if (assigneeId) {
    if (user.role === 'tester' && Number(assigneeId) !== user.id) {
      throw ApiError.forbidden('Testers can only start runs assigned to themselves');
    }
    const assignee = await userRepository.findById(assigneeId);
    if (!assignee || !assignee.is_active) throw ApiError.badRequest('Assignee must be an active user');
  }

  const cases = await suiteRepository.caseIds(id);
  if (cases.length === 0) throw ApiError.badRequest('Cannot run an empty suite');

  const runId = crypto.randomUUID();
  const executions = await withTransaction(async (client) =>
    require('../repositories/execution.repository').createMany(
      client,
      cases.map((testCase) => ({
        testCaseId: testCase.test_case_id,
        projectId: suite.project_id,
        suiteId: id,
        runId,
        assignedTo: assigneeId,
        changedBy: user.id,
        note: `Suite run started for "${suite.name}"`,
      }))
    )
  );

  await invalidateAnalytics();
  return { runId, suiteId: id, created: executions.length, executions };
}

async function report(user, id) {
  const suite = await suiteRepository.findById(id);
  if (!suite) throw ApiError.notFound('Suite not found');
  await assertProjectAccess(user, suite.project_id);
  return suiteRepository.report(id);
}

module.exports = { list, getById, create, update, remove, addCases, removeCase, execute, report };
