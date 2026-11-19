const ApiError = require('../utils/ApiError');
const projectRepository = require('../repositories/project.repository');

const testCaseRepository = require('../repositories/testCase.repository');
const suiteRepository = require('../repositories/suite.repository');

/** aadmins bypass membership checks; everyone else must belong to the project */
async function assertProjectAccess(user, projectId) {
  if (user.role === 'admin') return true;
  const member = await projectRepository.isMember(projectId, user.id);
  if (!member) throw ApiError.forbidden('You are not a member of this project');
  return true;
}

async function assertTestCaseAccess(user, testCaseId) {
  const projectId = await testCaseRepository.projectIdFor(testCaseId);
  if (!projectId) throw ApiError.notFound('Test case not found');
  await assertProjectAccess(user, projectId);
  return projectId;
}

async function assertSuiteAccess(user, suiteId) {
  const suite = await suiteRepository.findById(suiteId);
  if (!suite) throw ApiError.notFound('Suite not found');
  await assertProjectAccess(user, suite.project_id);
  return suite;
}

/** null means "all projects" admin only otherwise an explicit id list. */
async function projectScope(user, projectId) {
  if (projectId) {
    await assertProjectAccess(user, projectId);
    return [Number(projectId)];
  }
  if (user.role === 'admin') return null;
  return projectRepository.accessibleProjectIds(user);
}

module.exports = { assertProjectAccess, assertTestCaseAccess, assertSuiteAccess, projectScope };
