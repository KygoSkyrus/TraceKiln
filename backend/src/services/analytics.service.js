const analyticsRepository = require('../repositories/analytics.repository');
const { getOrSet } = require('../utils/cache');
const { projectScope } = require('./access.service');

const ANALYTICS_TTL_SECONDS = 15 * 60;

function scopeKey(projectIds) {
  if (projectIds === null) return 'all';
  return projectIds.length ? [...projectIds].sort((a, b) => a - b).join('_') : 'none';
}

async function summary(user, query, req) {
  const projectIds = await projectScope(user, query.projectId);
  const key = `analytics:${scopeKey(projectIds)}:summary`;
  return getOrSet(key, ANALYTICS_TTL_SECONDS, () => analyticsRepository.summary(projectIds), req);
}

async function trends(user, query, req) {
  const projectIds = await projectScope(user, query.projectId);
  const days = query.days || 30;
  const key = `analytics:${scopeKey(projectIds)}:trends:${days}`;
  return getOrSet(key, ANALYTICS_TTL_SECONDS, () => analyticsRepository.trends(projectIds, days), req);
}

async function byPriority(user, query, req) {
  const projectIds = await projectScope(user, query.projectId);
  const key = `analytics:${scopeKey(projectIds)}:priority-type`;
  return getOrSet(
    key,
    ANALYTICS_TTL_SECONDS,
    async () => {
      const [priorities, types] = await Promise.all([
        analyticsRepository.byPriority(projectIds),
        analyticsRepository.byType(projectIds),
      ]);
      return { priorities, types };
    },
    req
  );
}

async function byTester(user, query, req) {
  const projectIds = await projectScope(user, query.projectId);
  const key = `analytics:${scopeKey(projectIds)}:testers`;
  return getOrSet(key, ANALYTICS_TTL_SECONDS, () => analyticsRepository.byTester(projectIds), req);
}

async function defects(user, query, req) {
  const projectIds = await projectScope(user, query.projectId);
  const key = `analytics:${scopeKey(projectIds)}:defects`;
  return getOrSet(key, ANALYTICS_TTL_SECONDS, () => analyticsRepository.defects(projectIds), req);
}

module.exports = { summary, trends, byPriority, byTester, defects };
