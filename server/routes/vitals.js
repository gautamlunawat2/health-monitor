const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/:patientId', authenticate, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 30, 100);
  const vitals = db.prepare(
    'SELECT * FROM vitals WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT ?'
  ).all(parseInt(req.params.patientId), limit);
  res.json(vitals.reverse());
});

module.exports = router;
