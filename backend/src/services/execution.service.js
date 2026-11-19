const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const executionRepository = require('../repositories/execution.repository');
const testCaseRepository = require('../repositories/testCase.repository');
const userRepository = require('../repositories/user.repository');
const { withTransaction } = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { paginationMeta } = require('../utils/pagination');
const { sanitizeText } = require('../utils/sanitize');
const { assertProjectAccess, assertSuiteAccess } = require('./access.service');
const { invalidateAnalytics } = require('./cacheInvalidation.service');

async function list(user, query) {
  if (query.projectId) await assertProjectAccess(user, query.projectId);
  const filters = { ...query };
  if (filters.assignedTo === 'me') filters.assignedTo = user.id;
  const { rows, total } = await executionRepository.list({ user, ...filters });
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function getById(user, id) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  const testCase = await testCaseRepository.findById(execution.test_case_id);
  return { ...execution, steps: testCase ? testCase.steps : [] };
}

async function history(user, id, query) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  const { rows, total } = await executionRepository.listHistory(id, query);
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function assign(user, { testCaseIds, assignedTo, suiteId }) {
  const uniqueIds = [...new Set(testCaseIds)];
  const cases = await testCaseRepository.findByIds(uniqueIds);
  if (cases.length !== uniqueIds.length) throw ApiError.notFound('One or more test cases do not exist');

  const projectIds = [...new Set(cases.map((row) => row.project_id))];
  if (projectIds.length !== 1) throw ApiError.badRequest('Assign test cases from a single project at a time');
  const [projectId] = projectIds;
  await assertProjectAccess(user, projectId);

  if (suiteId) {
    const suite = await assertSuiteAccess(user, suiteId);
    if (suite.project_id !== projectId) throw ApiError.badRequest('Suite belongs to another project');
  }

  if (user.role === 'tester' && Number(assignedTo) !== user.id) {
    throw ApiError.forbidden('Testers can only assign work to themselves');
  }
  const assignee = await userRepository.findById(assignedTo);
  if (!assignee || !assignee.is_active) throw ApiError.badRequest('Assignee must be an active user');

  const runId = crypto.randomUUID();
  const executions = await withTransaction(async (client) =>
    executionRepository.createMany(
      client,
      uniqueIds.map((testCaseId) => ({
        testCaseId,
        projectId,
        suiteId: suiteId || null,
        runId,
        assignedTo,
        changedBy: user.id,
        note: `Assigned to ${assignee.name}`,
      }))
    )
  );
  await invalidateAnalytics();
  return { runId, created: executions.length, executions };
}

async function updateResult(user, id, { status, comment }) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);

  if (user.role === 'tester' && execution.assigned_to && execution.assigned_to !== user.id) {
    throw ApiError.forbidden('This execution is assigned to another tester');
  }

  const cleanComment = sanitizeText(comment, 5000);

  const updated = await withTransaction(async (client) => {
    const locked = await executionRepository.lockForUpdate(client, id);
    if (!locked) throw ApiError.notFound('Execution not found');
    const row = await executionRepository.updateResult(client, id, {
      status,
      comment: cleanComment,
      executedBy: user.id,
    });
    await executionRepository.insertHistory(client, {
      executionId: id,
      changedBy: user.id,
      oldStatus: locked.status,
      newStatus: status,
      note: cleanComment || `Status changed from ${locked.status} to ${status}`,
    });
    return row;
  });

  await invalidateAnalytics();
  return getById(user, updated.id);
}

async function addComment(user, id, body) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  return withTransaction(async (client) =>
    executionRepository.insertComment(client, {
      executionId: id,
      userId: user.id,
      body: sanitizeText(body, 2000),
    })
  );
}

async function listComments(user, id) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  return executionRepository.listComments(id);
}

async function addAttachment(user, id, file) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  if (!file) throw ApiError.badRequest('A file is required');

  const attachment = await withTransaction(async (client) =>
    executionRepository.insertAttachment(client, {
      executionId: id,
      originalName: file.originalname,
      storedName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      uploadedBy: user.id,
    })
  );
  return {
    id: attachment.id,
    execution_id: attachment.execution_id,
    original_name: attachment.original_name,
    mime_type: attachment.mime_type,
    size: attachment.size,
    created_at: attachment.created_at,
  };
}

async function listAttachments(user, id) {
  const execution = await executionRepository.findById(id);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  return executionRepository.listAttachments(id);
}

async function attachmentPath(user, executionId, attachmentId) {
  const execution = await executionRepository.findById(executionId);
  if (!execution) throw ApiError.notFound('Execution not found');
  await assertProjectAccess(user, execution.project_id);
  const attachment = await executionRepository.findAttachment(attachmentId);
  if (!attachment || attachment.execution_id !== executionId) {
    throw ApiError.notFound('Attachment not found');
  }
  const filePath = path.resolve(env.uploadDir, attachment.stored_name);
  // defend against path traversal even though stored_name is generated.
  if (!filePath.startsWith(path.resolve(env.uploadDir) + path.sep) || !fs.existsSync(filePath)) {
    throw ApiError.notFound('Attachment file is missing');
  }
  return { attachment, filePath };
}

async function progress(user, query) {
  if (query.projectId) await assertProjectAccess(user, query.projectId);
  if (query.suiteId) await assertSuiteAccess(user, query.suiteId);
  if (query.runId) {
    const result = await executionRepository.list({
      user,
      limit: 1,
      offset: 0,
      runId: query.runId,
    });
    if (result.rows.length) await assertProjectAccess(user, result.rows[0].project_id);
  }
  return executionRepository.progress({ user, ...query });
}

module.exports = {
  list,
  getById,
  history,
  assign,
  updateResult,
  addComment,
  listComments,
  addAttachment,
  listAttachments,
  attachmentPath,
  progress,
};
