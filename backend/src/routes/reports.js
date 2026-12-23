const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { validateReport, validateVerification, validateIdParam, validatePagination } = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, validatePagination, reportController.getReports);
router.get('/:id', authMiddleware, validateIdParam(), reportController.getReportById);
router.post('/', authMiddleware, validateReport, reportController.createReport);
router.post('/:id/verify', authMiddleware, validateVerification, reportController.verifyReport);
router.post('/:id/dispute', authMiddleware, validateVerification, reportController.disputeReport);

module.exports = router;