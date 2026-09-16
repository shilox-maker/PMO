'use strict';
const express = require('express');
const {
  getFeedbacks,
  getFeedbackSummary,
  createFeedback,
  updateFeedbackStatus,
  deleteFeedback
} = require('../controllers/feedback.controller');

const router = express.Router();

router.get('/feedbacks', getFeedbacks);
router.get('/feedbacks/summary', getFeedbackSummary);
router.post('/feedbacks', createFeedback);
router.patch('/feedbacks/:id/status', updateFeedbackStatus);
router.delete('/feedbacks/:id', deleteFeedback);

module.exports = router;
