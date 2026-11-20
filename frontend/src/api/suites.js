import client from './client';

export const suitesApi = {
  list: (params) => client.get('/suites', { params }).then((res) => res.data),
  get: (id) => client.get(`/suites/${id}`).then((res) => res.data.data),
  create: (payload) => client.post('/suites', payload).then((res) => res.data.data),
  update: (id, payload) => client.put(`/suites/${id}`, payload).then((res) => res.data.data),
  remove: (id) => client.delete(`/suites/${id}`).then((res) => res.data.data),
  addCases: (id, testCaseIds) =>
    client.post(`/suites/${id}/cases`, { testCaseIds }).then((res) => res.data.data),
  removeCase: (id, testCaseId) =>
    client.delete(`/suites/${id}/cases/${testCaseId}`).then((res) => res.data.data),
  execute: (id, assignedTo) =>
    client.post(`/suites/${id}/execute`, { assignedTo }).then((res) => res.data.data),
  report: (id) => client.get(`/suites/${id}/report`).then((res) => res.data.data),
};
