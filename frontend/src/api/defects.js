import client from './client';

export const defectsApi = {
  list: (params) => client.get('/defects', { params }).then((res) => res.data),
  get: (id) => client.get(`/defects/${id}`).then((res) => res.data.data),
  create: (payload) => client.post('/defects', payload).then((res) => res.data.data),
  update: (id, payload) => client.patch(`/defects/${id}`, payload).then((res) => res.data.data),
};
