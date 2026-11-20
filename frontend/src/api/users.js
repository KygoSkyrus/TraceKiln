import client from './client';

export const usersApi = {
  list: (params) => client.get('/users', { params }).then((res) => res.data),
  assignable: () => client.get('/users/assignable').then((res) => res.data.data),
  updateRole: (id, role) => client.patch(`/users/${id}/role`, { role }).then((res) => res.data.data),
  updateStatus: (id, isActive) =>
    client.patch(`/users/${id}/status`, { isActive }).then((res) => res.data.data),
};
