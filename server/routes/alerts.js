const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/:patientId', authenticate, (req, res) => {
  const alerts = db.prepare(
    'SELECT * FROM alerts WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50'
  ).all(parseInt(req.params.patientId));
  res.json(alerts);
});

router.patch('/:id/read', authenticate, (req, res) => {
  db.prepare('UPDATE alerts SET is_read = 1 WHERE id = ?').run(parseInt(req.params.id));
  res.json({ success: true });
});

router.patch('/read-all/:patientId', authenticate, (req, res) => {
  db.prepare('UPDATE alerts SET is_read = 1 WHERE patient_id = ?').run(parseInt(req.params.patientId));
  res.json({ success: true });
});

module.exports = router;
