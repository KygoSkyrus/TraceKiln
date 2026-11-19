const { invalidatePattern } = require('../utils/cache');

/** analytics is cached for only 15 minutes and keyed per project scope */
async function invalidateAnalytics() {
  await invalidatePattern('analytics:*');
}

async function invalidateProject(projectId) {
  const { deleteKeys } = require('../utils/cache');
  await deleteKeys([`project:${projectId}`]);
}

module.exports = { invalidateAnalytics, invalidateProject };
