const executionService = require('../services/execution.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await executionService.list(req.user, req.query));
});

const getById = asyncHandler(async (req, res) => {
  res.json({ data: await executionService.getById(req.user, req.params.id) });
});

const history = asyncHandler(async (req, res) => {
  res.json(await executionService.history(req.user, req.params.id, req.query));
});

const assign = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await executionService.assign(req.user, req.body) });
});

const updateResult = asyncHandler(async (req, res) => {
  res.json({ data: await executionService.updateResult(req.user, req.params.id, req.body) });
});

const addComment = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await executionService.addComment(req.user, req.params.id, req.body.body) });
});

const listComments = asyncHandler(async (req, res) => {
  res.json({ data: await executionService.listComments(req.user, req.params.id) });
});

const addAttachment = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await executionService.addAttachment(req.user, req.params.id, req.file) });
});

const listAttachments = asyncHandler(async (req, res) => {
  res.json({ data: await executionService.listAttachments(req.user, req.params.id) });
});

const downloadAttachment = asyncHandler(async (req, res) => {
  const { attachment, filePath } = await executionService.attachmentPath(
    req.user,
    req.params.id,
    req.params.attachmentId
  );
  res.download(filePath, attachment.original_name);
});

const progress = asyncHandler(async (req, res) => {
  res.json({ data: await executionService.progress(req.user, req.query) });
});

module.exports = {
  list,
  getById,
  history,
  assign,
  updateResult,
  addComment,
  listComments,
  addAttachment,
  listAttachments,
  downloadAttachment,
  progress,
};
