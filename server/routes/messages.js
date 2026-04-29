const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const MSG_JOIN = `
  SELECT m.*,
    s.name AS sender_name, s.role AS sender_role,
    r.name AS receiver_name, r.role AS receiver_role
  FROM messages m
  JOIN users s ON m.sender_id = s.id
  JOIN users r ON m.receiver_id = r.id
`;

router.get('/:patientId', authenticate, (req, res) => {
  const messages = db.prepare(
    MSG_JOIN + ' WHERE m.patient_id = ? ORDER BY m.created_at ASC LIMIT 200'
  ).all(parseInt(req.params.patientId));
  res.json(messages);
});

router.post('/', authenticate, (req, res) => {
  const { receiver_id, patient_id, content } = req.body;
  if (!receiver_id || !patient_id || !content?.trim())
    return res.status(400).json({ error: 'Missing fields' });

  const result = db.prepare(
    'INSERT INTO messages (sender_id, receiver_id, patient_id, content) VALUES (?, ?, ?, ?)'
  ).run(req.user.id, receiver_id, patient_id, content.trim());

  const message = db.prepare(MSG_JOIN + ' WHERE m.id = ?').get(result.lastInsertRowid);
  res.json(message);
});

module.exports = router;
