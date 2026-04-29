const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const db = require('./db');
const { JWT_SECRET } = require('./middleware/auth');
const { analyzePatient } = require('./ml');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }
});

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json());

app.use('/api/auth',     require('./routes/auth'));
app.use('/api/vitals',   require('./routes/vitals'));
app.use('/api/alerts',   require('./routes/alerts'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/chat',     require('./routes/chat'));

// ─── Vital Signs Simulator ───────────────────────────────────────────────────

const BASES = {
  heart_rate:       { base: 72,   step: 3,    min: 40,   max: 160  },
  spo2:             { base: 98,   step: 0.8,  min: 85,   max: 100  },
  temperature:      { base: 36.8, step: 0.1,  min: 34,   max: 40.5 },
  systolic_bp:      { base: 120,  step: 4,    min: 70,   max: 200  },
  diastolic_bp:     { base: 80,   step: 3,    min: 50,   max: 130  },
  respiratory_rate: { base: 16,   step: 1.2,  min: 8,    max: 35   },
};

const THRESHOLDS = {
  heart_rate:       { warn: [55, 100], crit: [40, 140] },
  spo2:             { warn: [93, 100], crit: [88, 100] },
  temperature:      { warn: [35.5, 38.5], crit: [34, 39.5] },
  systolic_bp:      { warn: [90, 150],  crit: [70, 180] },
  respiratory_rate: { warn: [10, 22],   crit: [8, 30]  },
};

const VITAL_LABELS = {
  heart_rate: 'Heart Rate', spo2: 'SpO2', temperature: 'Temperature',
  systolic_bp: 'Blood Pressure', respiratory_rate: 'Respiratory Rate',
};

const SPIKES = {
  heart_rate:       [38, 155],
  spo2:             [85, 85],
  temperature:      [39.8, 39.8],
  systolic_bp:      [185, 185],
  respiratory_rate: [32, 32],
};

const patientVitals = {};

function initVitals(pid) {
  patientVitals[pid] = {
    heart_rate: 72, spo2: 98, temperature: 36.8,
    systolic_bp: 120, diastolic_bp: 80, respiratory_rate: 16,
  };
}

function randomWalk(current, { base, step, min, max }) {
  const delta  = (Math.random() - 0.5) * step * 2;
  const revert = (base - current) * 0.08;
  return Math.max(min, Math.min(max, current + delta + revert));
}

function formatValue(key, val) {
  if (key === 'heart_rate')       return `${Math.round(val)} bpm`;
  if (key === 'spo2')             return `${Math.round(val)}%`;
  if (key === 'temperature')      return `${val.toFixed(1)}°C`;
  if (key === 'systolic_bp')      return `${Math.round(val)} mmHg`;
  if (key === 'respiratory_rate') return `${Math.round(val)} breaths/min`;
  return String(val);
}

function checkAlerts(vitals) {
  const results = [];
  for (const [key, ranges] of Object.entries(THRESHOLDS)) {
    const val = vitals[key];
    const [cLow, cHigh] = ranges.crit;
    const [wLow, wHigh] = ranges.warn;
    if (val < cLow || val > cHigh) {
      results.push({ key, severity: 'critical', val });
    } else if (val < wLow || val > wHigh) {
      results.push({ key, severity: 'warning', val });
    }
  }
  return results;
}

// Seed initial vitals rows for demo
function seedInitialVitals() {
  const patients = db.prepare("SELECT id FROM users WHERE role = 'patient'").all();
  for (const { id } of patients) {
    initVitals(id);
    const count = db.prepare('SELECT COUNT(*) as c FROM vitals WHERE patient_id = ?').get(id).c;
    if (count === 0) {
      const v = patientVitals[id];
      db.prepare(`
        INSERT INTO vitals (patient_id, heart_rate, spo2, temperature, systolic_bp, diastolic_bp, respiratory_rate)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, v.heart_rate, v.spo2, v.temperature, v.systolic_bp, v.diastolic_bp, v.respiratory_rate);
    }
  }
}
seedInitialVitals();

setInterval(() => {
  const patients = db.prepare("SELECT id FROM users WHERE role = 'patient'").all();

  for (const { id: pid } of patients) {
    if (!patientVitals[pid]) initVitals(pid);
    const prev = patientVitals[pid];

    // 3% chance of a single-vital spike to trigger an emergency alert
    let newV = {
      heart_rate:       randomWalk(prev.heart_rate,       BASES.heart_rate),
      spo2:             randomWalk(prev.spo2,             BASES.spo2),
      temperature:      randomWalk(prev.temperature,      BASES.temperature),
      systolic_bp:      randomWalk(prev.systolic_bp,      BASES.systolic_bp),
      diastolic_bp:     randomWalk(prev.diastolic_bp,     BASES.diastolic_bp),
      respiratory_rate: randomWalk(prev.respiratory_rate, BASES.respiratory_rate),
    };

    if (Math.random() < 0.03) {
      const keys = Object.keys(SPIKES);
      const key  = keys[Math.floor(Math.random() * keys.length)];
      const vals = SPIKES[key];
      newV[key]  = vals[Math.floor(Math.random() * vals.length)];
    }

    patientVitals[pid] = newV;

    db.prepare(`
      INSERT INTO vitals (patient_id, heart_rate, spo2, temperature, systolic_bp, diastolic_bp, respiratory_rate)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(pid, newV.heart_rate, newV.spo2, newV.temperature,
           newV.systolic_bp, newV.diastolic_bp, newV.respiratory_rate);

    const detected = checkAlerts(newV);
    const savedAlerts = [];

    for (const { key, severity, val } of detected) {
      const dir = val < THRESHOLDS[key].crit[0] || val < THRESHOLDS[key].warn[0] ? 'low' : 'high';
      const msg = `${VITAL_LABELS[key]} is ${severity === 'critical' ? 'critically' : ''} ${dir === 'low' ? 'low' : 'high'}: ${formatValue(key, val)}`;
      const result = db.prepare(
        'INSERT INTO alerts (patient_id, vital_type, message, severity) VALUES (?, ?, ?, ?)'
      ).run(pid, key, msg, severity);

      savedAlerts.push({
        id: result.lastInsertRowid,
        patient_id: pid,
        vital_type: key,
        message: msg,
        severity,
        is_read: 0,
        created_at: new Date().toISOString(),
      });
    }

    const ml = analyzePatient(pid, newV);

    const payload = {
      patient_id: pid,
      vitals: { ...newV, recorded_at: new Date().toISOString() },
      alerts: savedAlerts,
      ml,
    };

    io.to(`patient_${pid}`).emit('vitals_update', payload);
    if (savedAlerts.length > 0) {
      io.to(`patient_${pid}`).emit('alert_created', savedAlerts);
    }
  }
}, 3000);

// ─── Socket.io ───────────────────────────────────────────────────────────────

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Unauthorized'));
  try {
    socket.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const { id, name, role } = socket.user;
  console.log(`[+] ${name} (${role}) connected`);

  socket.join(`user_${id}`);

  if (role === 'patient') {
    socket.join(`patient_${id}`);
  } else {
    const patients = db.prepare(
      'SELECT patient_id FROM patient_relations WHERE related_id = ?'
    ).all(id);
    for (const { patient_id } of patients) {
      socket.join(`patient_${patient_id}`);
    }
  }

  socket.on('join_patient', (patientId) => {
    socket.join(`patient_${patientId}`);
  });

  socket.on('send_message', ({ receiver_id, patient_id, content }) => {
    if (!receiver_id || !patient_id || !content?.trim()) return;

    const result = db.prepare(
      'INSERT INTO messages (sender_id, receiver_id, patient_id, content) VALUES (?, ?, ?, ?)'
    ).run(id, receiver_id, patient_id, content.trim());

    const message = db.prepare(`
      SELECT m.*,
        s.name AS sender_name, s.role AS sender_role,
        r.name AS receiver_name, r.role AS receiver_role
      FROM messages m
      JOIN users s ON m.sender_id = s.id
      JOIN users r ON m.receiver_id = r.id
      WHERE m.id = ?
    `).get(result.lastInsertRowid);

    io.to(`patient_${patient_id}`).emit('new_message', message);
    io.to(`user_${receiver_id}`).emit('new_message', message);
  });

  socket.on('disconnect', () => {
    console.log(`[-] ${name} disconnected`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🏥 Health Monitor Server  →  http://localhost:${PORT}\n`);
});
