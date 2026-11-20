import client from './client';

export const executionsApi = {
  list: (params) => client.get('/testexecutions', { params }).then((res) => res.data),
  get: (id) => client.get(`/testexecutions/${id}`).then((res) => res.data.data),
  history: (id, params) =>
    client.get(`/testexecutions/${id}/history`, { params }).then((res) => res.data),
  assign: (payload) => client.post('/testexecutions/assign', payload).then((res) => res.data.data),
  updateResult: (id, payload) =>
    client.patch(`/testexecutions/${id}`, payload).then((res) => res.data.data),
  comments: (id) => client.get(`/testexecutions/${id}/comments`).then((res) => res.data.data),
  addComment: (id, body) =>
    client.post(`/testexecutions/${id}/comments`, { body }).then((res) => res.data.data),
  attachments: (id) => client.get(`/testexecutions/${id}/attachments`).then((res) => res.data.data),
  uploadAttachment: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return client
      .post(`/testexecutions/${id}/attachments`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data.data);
  },
  downloadAttachment: (executionId, attachmentId, filename) =>
    client
      .get(`/testexecutions/${executionId}/attachments/${attachmentId}/download`, {
        responseType: 'blob',
      })
      .then((res) => {
        const url = URL.createObjectURL(res.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }),
  progress: (params) => client.get('/testexecutions/progress', { params }).then((res) => res.data.data),
};
