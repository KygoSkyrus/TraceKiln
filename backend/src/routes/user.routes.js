const express = require('express');
const userController = require('../controllers/user.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { userQuerySchema } = require('../validators/user.validator');
const { updateRoleSchema, updateStatusSchema } = require('../validators/auth.validator');
const { idParamSchema } = require('../validators/common');

const router = express.Router();

router.get('/assignable', permit('assignTests'), userController.listAssignable);
router.get('/', permit('manageUsers'), validate(userQuerySchema, 'query'), userController.list);
router.patch(
  '/:id/role',
  permit('manageUsers'),
  validate(idParamSchema, 'params'),
  validate(updateRoleSchema),
  userController.updateRole
);
router.patch(
  '/:id/status',
  permit('manageUsers'),
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  userController.updateStatus
);

module.exports = router;
