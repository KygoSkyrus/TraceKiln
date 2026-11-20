import client, { saveBlob } from './client';

export const testCasesApi = {
  list: (params) => client.get('/testcases', { params }).then((res) => res.data),
  get: (id) => client.get(`/testcases/${id}`).then((res) => res.data.data),
  create: (payload) => client.post('/testcases', payload).then((res) => res.data.data),
  update: (id, payload) => client.put(`/testcases/${id}`, payload).then((res) => res.data.data),
  remove: (id) => client.delete(`/testcases/${id}`).then((res) => res.data.data),
  bulk: (payload) => client.post('/testcases/bulk', payload).then((res) => res.data.data),
  exportCsv: async (params) => {
    const response = await client.get('/testcases/export', { params, responseType: 'blob' });
    saveBlob(response.data, 'test-cases.csv');
  },
};
