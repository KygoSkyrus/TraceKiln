import client from './client';

export const projectsApi = {
  list: (params) => client.get('/projects', { params }).then((res) => res.data),
  get: (id) => client.get(`/projects/${id}`).then((res) => res.data.data),
  create: (payload) => client.post('/projects', payload).then((res) => res.data.data),
  update: (id, payload) => client.put(`/projects/${id}`, payload).then((res) => res.data.data),
  members: (id) => client.get(`/projects/${id}/members`).then((res) => res.data.data),
  addMember: (id, userId) =>
    client.post(`/projects/${id}/members`, { userId }).then((res) => res.data.data),
  removeMember: (id, userId) =>
    client.delete(`/projects/${id}/members/${userId}`).then((res) => res.data.data),
};
