const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  const { id, role } = req.user;

  if (role === 'patient') {
    const contacts = db.prepare(`
      SELECT u.id, u.name, u.email, u.role, pr.relation_type
      FROM patient_relations pr
      JOIN users u ON pr.related_id = u.id
      WHERE pr.patient_id = ?
    `).all(id);
    return res.json(contacts);
  }

  const patients = db.prepare(`
    SELECT u.id, u.name, u.email, u.role
    FROM patient_relations pr
    JOIN users u ON pr.patient_id = u.id
    WHERE pr.related_id = ?
  `).all(id);
  res.json(patients);
});

module.exports = router;
