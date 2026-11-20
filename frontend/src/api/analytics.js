import client from './client';

export const analyticsApi = {
  summary: (params) => client.get('/analytics/summary', { params }).then((res) => res.data.data),

  trends: (params) => client.get('/analytics/trends', { params }).then((res) => res.data.data),
  byPriority: (params) => client.get('/analytics/by-priority', { params }).then((res) => res.data.data),
  byTester: (params) => client.get('/analytics/by-tester', { params }).then((res) => res.data.data),
  defects: (params) => client.get('/analytics/defects', { params }).then((res) => res.data.data),
};
