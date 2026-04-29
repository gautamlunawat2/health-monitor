const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, 'health.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'family')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS patient_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    related_id INTEGER NOT NULL,
    relation_type TEXT NOT NULL CHECK(relation_type IN ('doctor', 'family')),
    UNIQUE(patient_id, related_id),
    FOREIGN KEY (patient_id) REFERENCES users(id),
    FOREIGN KEY (related_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS vitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    heart_rate REAL,
    spo2 REAL,
    temperature REAL,
    systolic_bp REAL,
    diastolic_bp REAL,
    respiratory_rate REAL,
    recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    vital_type TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('warning', 'critical')),
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    patient_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
  );
`);

// Wrap db.prepare so lastInsertRowid is always a Number (node:sqlite returns BigInt)
const _prepare = db.prepare.bind(db);
db.prepare = (sql) => {
  const stmt = _prepare(sql);
  const _run = stmt.run.bind(stmt);
  stmt.run = (...args) => {
    const r = _run(...args);
    return { ...r, lastInsertRowid: Number(r.lastInsertRowid), changes: Number(r.changes) };
  };
  return stmt;
};

function seedUsers() {
  const row = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (Number(row.count) > 0) return;

  const hash = (pwd) => bcrypt.hashSync(pwd, 10);

  const users = [
    { name: 'John Smith',       email: 'patient@demo.com',  password: hash('demo123'), role: 'patient' },
    { name: 'Sarah Johnson',    email: 'patient2@demo.com', password: hash('demo123'), role: 'patient' },
    { name: 'Dr. Emily Chen',   email: 'doctor@demo.com',   password: hash('demo123'), role: 'doctor'  },
    { name: 'Dr. Robert Walsh', email: 'doctor2@demo.com',  password: hash('demo123'), role: 'doctor'  },
    { name: 'Mary Smith',       email: 'family@demo.com',   password: hash('demo123'), role: 'family'  },
    { name: 'Tom Johnson',      email: 'family2@demo.com',  password: hash('demo123'), role: 'family'  },
  ];

  const insert = db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)');
  users.forEach(u => insert.run(u.name, u.email, u.password, u.role));

  const rel = db.prepare('INSERT OR IGNORE INTO patient_relations (patient_id, related_id, relation_type) VALUES (?, ?, ?)');
  rel.run(1, 3, 'doctor');  // John  → Dr. Emily
  rel.run(1, 5, 'family');  // John  → Mary
  rel.run(2, 3, 'doctor');  // Sarah → Dr. Emily
  rel.run(2, 4, 'doctor');  // Sarah → Dr. Robert
  rel.run(2, 6, 'family');  // Sarah → Tom

  console.log('✓ Database seeded with demo accounts');
}

seedUsers();

module.exports = db;
