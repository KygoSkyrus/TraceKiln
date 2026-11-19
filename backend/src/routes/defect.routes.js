const express = require('express');
const defectController = require('../controllers/defect.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { defectBodySchema, defectQuerySchema, updateDefectSchema } = require('../validators/defect.validator');
const { idParamSchema } = require('../validators/common');

const router = express.Router();

router.get('/', validate(defectQuerySchema, 'query'), defectController.list);
router.post('/', permit('createDefects'), validate(defectBodySchema), defectController.create);
router.get('/:id', validate(idParamSchema, 'params'), defectController.getById);
router.patch(
  '/:id',
  permit('createDefects'),
  validate(idParamSchema, 'params'),
  validate(updateDefectSchema),
  defectController.update
);

module.exports = router;
