const express = require('express');
const projectController = require('../controllers/project.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const {
  projectBodySchema,
  projectUpdateSchema,
  projectQuerySchema,
  memberSchema,
} = require('../validators/project.validator');
const { projectIdParamSchema, memberParamSchema } = require('../validators/params.validator');

const router = express.Router();

router.get('/', validate(projectQuerySchema, 'query'), projectController.list);
router.post('/', permit('manageProjects'), validate(projectBodySchema), projectController.create);
router.get('/:id', validate(projectIdParamSchema, 'params'), projectController.getById);
router.put(
  '/:id',
  permit('manageProjects'),
  validate(projectIdParamSchema, 'params'),
  validate(projectUpdateSchema),
  projectController.update
);
router.get('/:id/members', validate(projectIdParamSchema, 'params'), projectController.listMembers);
router.post(
  '/:id/members',
  permit('manageProjects'),
  validate(projectIdParamSchema, 'params'),
  validate(memberSchema),
  projectController.addMember
);
router.delete(
  '/:id/members/:userId',
  permit('manageProjects'),
  validate(memberParamSchema, 'params'),
  projectController.removeMember
);

module.exports = router;
