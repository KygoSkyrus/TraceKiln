import client from './client';

export const authApi = {
  register: (payload) => client.post('/auth/register', payload)
    .then((res) => res.data.data),
  login: (payload) => client.post('/auth/login', payload)
    .then((res) => res.data.data),
  me: () => client.get('/auth/me')
    .then((res) => res.data.data),
};
