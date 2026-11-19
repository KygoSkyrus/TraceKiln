const defectRepository = require('../repositories/defect.repository');
const testCaseRepository = require('../repositories/testCase.repository');
const { withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { paginationMeta } = require('../utils/pagination');
const { sanitizeText } = require('../utils/sanitize');
const { assertProjectAccess } = require('./access.service');
const { invalidateAnalytics } = require('./cacheInvalidation.service');

async function list(user, query) {
  if (query.projectId) await assertProjectAccess(user, query.projectId);
  const { rows, total } = await defectRepository.list({ user, ...query });
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function getById(user, id) {
  const defect = await defectRepository.findById(id);
  if (!defect) throw ApiError.notFound('Defect not found');
  await assertProjectAccess(user, defect.project_id);
  return defect;
}

async function create(user, payload) {
  await assertProjectAccess(user, payload.projectId);

  let testCaseId = payload.testCaseId || null;
  let executionId = payload.executionId || null;

  if (executionId) {
    const execution = await defectRepository.projectIdForExecution(executionId);
    if (!execution) throw ApiError.notFound('Execution not found');
    if (execution.project_id !== Number(payload.projectId)) {
      throw ApiError.badRequest('Execution belongs to another project');
    }
    // Product rule: defects can only be logged against failed executions.
    if (execution.status !== 'fail') {
      throw ApiError.badRequest('Defects can only be created from a failed execution');
    }
    testCaseId = testCaseId || execution.test_case_id;
  }

  if (testCaseId) {
    const projectId = await testCaseRepository.projectIdFor(testCaseId);
    if (!projectId) throw ApiError.notFound('Test case not found');
    if (projectId !== Number(payload.projectId)) {
      throw ApiError.badRequest('Test case belongs to another project');
    }
  }

  const defect = await withTransaction(async (client) =>
    defectRepository.create(client, {
      projectId: payload.projectId,
      executionId,
      testCaseId,
      title: sanitizeText(payload.title, 240),
      description: sanitizeText(payload.description, 10000),
      severity: payload.severity,
      status: payload.status,
      reportedBy: user.id,
    })
  );
  await invalidateAnalytics();
  return defectRepository.findById(defect.id);
}

async function update(user, id, payload) {
  const defect = await defectRepository.findById(id);
  if (!defect) throw ApiError.notFound('Defect not found');
  await assertProjectAccess(user, defect.project_id);
  const data = {};
  if (payload.title !== undefined) data.title = sanitizeText(payload.title, 240);
  if (payload.description !== undefined) data.description = sanitizeText(payload.description, 10000);
  if (payload.severity !== undefined) data.severity = payload.severity;
  if (payload.status !== undefined) data.status = payload.status;
  await defectRepository.update(id, data);
  await invalidateAnalytics();
  return defectRepository.findById(id);
}

module.exports = { list, getById, create, update };
