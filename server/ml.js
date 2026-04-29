/**
 * ML Engine for VitalWatch
 *
 * Three models:
 *  1. FeedForward Neural Network  — Health Risk Score (0–100)
 *  2. EWMA Control Chart          — Patient-adaptive anomaly detection
 *  3. Simple Linear Regression    — 30-second vital sign forecast
 */

// ── Normalization ──────────────────────────────────────────────────────────

const RANGES = {
  heart_rate:       { min: 40,  max: 160, center: 75,  half: 25 },
  spo2:             { min: 85,  max: 100, center: 97.5, half: 2.5 },
  temperature:      { min: 34,  max: 41,  center: 36.8, half: 1.5 },
  systolic_bp:      { min: 70,  max: 200, center: 120, half: 30 },
  respiratory_rate: { min: 8,   max: 35,  center: 16,  half: 6 },
};

function norm(key, v) {
  const { min, max } = RANGES[key];
  return Math.max(0, Math.min(1, (v - min) / (max - min)));
}

function toInputVec(vitals) {
  return [
    norm('heart_rate',       vitals.heart_rate),
    norm('spo2',             vitals.spo2),
    norm('temperature',      vitals.temperature),
    norm('systolic_bp',      vitals.systolic_bp),
    norm('respiratory_rate', vitals.respiratory_rate),
  ];
}

// ── Tiny Neural Network (from scratch) ────────────────────────────────────
// Architecture: 5 → 12 → 8 → 1  (sigmoid activations)

function sigmoid(x)       { return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x)))); }
function sigmoidPrime(x)  { const s = sigmoid(x); return s * (1 - s); }

function randMatrix(r, c) {
  const scale = Math.sqrt(2 / c);  // He init
  return Array.from({ length: r }, () =>
    Array.from({ length: c }, () => (Math.random() - 0.5) * 2 * scale)
  );
}

class NeuralNetwork {
  constructor() {
    this.W1 = randMatrix(12, 5);  this.b1 = new Array(12).fill(0);
    this.W2 = randMatrix(8, 12);  this.b2 = new Array(8).fill(0);
    this.W3 = randMatrix(1, 8);   this.b3 = [0];
  }

  _linear(W, b, a) {
    return W.map((row, i) => row.reduce((s, w, j) => s + w * a[j], 0) + b[i]);
  }

  forward(x) {
    const z1 = this._linear(this.W1, this.b1, x);
    const a1 = z1.map(sigmoid);
    const z2 = this._linear(this.W2, this.b2, a1);
    const a2 = z2.map(sigmoid);
    const z3 = this._linear(this.W3, this.b3, a2);
    const a3 = z3.map(sigmoid);
    return { z1, a1, z2, a2, z3, a3 };
  }

  // Stochastic gradient descent — one sample at a time
  _update(x, target, lr) {
    const { z1, a1, z2, a2, z3, a3 } = this.forward(x);

    // Output layer δ
    const d3 = [(a3[0] - target) * sigmoidPrime(z3[0])];

    // Hidden 2 δ
    const d2 = this.W3[0].map((w, j) => w * d3[0] * sigmoidPrime(z2[j]));

    // Hidden 1 δ
    const d1 = this.W2[0].map((_, j) =>
      d2.reduce((s, dk, k) => s + dk * this.W2[k][j], 0) * sigmoidPrime(z1[j])
    );

    // Update W3, b3
    for (let j = 0; j < this.W3[0].length; j++) this.W3[0][j] -= lr * d3[0] * a2[j];
    this.b3[0] -= lr * d3[0];

    // Update W2, b2
    for (let i = 0; i < this.W2.length; i++) {
      for (let j = 0; j < this.W2[i].length; j++) this.W2[i][j] -= lr * d2[i] * a1[j];
      this.b2[i] -= lr * d2[i];
    }

    // Update W1, b1
    for (let i = 0; i < this.W1.length; i++) {
      for (let j = 0; j < this.W1[i].length; j++) this.W1[i][j] -= lr * d1[i] * x[j];
      this.b1[i] -= lr * d1[i];
    }
  }

  train(samples, { epochs = 300, lr = 0.05 } = {}) {
    for (let e = 0; e < epochs; e++) {
      // Shuffle each epoch
      const shuffled = [...samples].sort(() => Math.random() - 0.5);
      for (const { x, y } of shuffled) this._update(x, y, lr);
    }
  }

  predict(x) {
    return this.forward(x).a3[0];
  }
}

// ── Training Data Generator ────────────────────────────────────────────────

function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }

function makeSamples() {
  const samples = [];

  // Normal vitals → low risk (0.0 – 0.15)
  for (let i = 0; i < 350; i++) {
    samples.push({
      x: toInputVec({ heart_rate: rnd(60, 90), spo2: rnd(96, 100),
                       temperature: rnd(36.2, 37.2), systolic_bp: rnd(100, 130),
                       respiratory_rate: rnd(12, 18) }),
      y: rnd(0.0, 0.15),
    });
  }

  // Mild warning → moderate risk (0.3 – 0.55)
  for (let i = 0; i < 250; i++) {
    const picks = [
      { heart_rate: rnd(50, 58), spo2: rnd(93, 95.9), temperature: rnd(37.8, 38.5), systolic_bp: rnd(140, 155), respiratory_rate: rnd(20, 23) },
      { heart_rate: rnd(102, 115), spo2: rnd(93, 95.9), temperature: rnd(37.8, 38.5), systolic_bp: rnd(140, 155), respiratory_rate: rnd(20, 23) },
    ];
    samples.push({ x: toInputVec(picks[i % 2]), y: rnd(0.3, 0.55) });
  }

  // Critical vitals → high risk (0.75 – 1.0)
  for (let i = 0; i < 200; i++) {
    const picks = [
      { heart_rate: rnd(150, 160), spo2: rnd(85, 87), temperature: rnd(39.5, 41), systolic_bp: rnd(180, 200), respiratory_rate: rnd(30, 35) },
      { heart_rate: rnd(40, 48),   spo2: rnd(85, 88), temperature: rnd(34, 35),   systolic_bp: rnd(70, 82),   respiratory_rate: rnd(8, 10) },
    ];
    samples.push({ x: toInputVec(picks[i % 2]), y: rnd(0.75, 1.0) });
  }

  return samples;
}

// Train once at startup
console.log('⚙  Training neural network risk model...');
const nn = new NeuralNetwork();
nn.train(makeSamples(), { epochs: 350, lr: 0.04 });
console.log('✓  Neural network trained (5→12→8→1, SGD, 350 epochs)');

function getRiskScore(vitals) {
  const score = nn.predict(toInputVec(vitals));
  return Math.round(Math.max(0, Math.min(100, score * 100)));
}

// ── EWMA Anomaly Detection ─────────────────────────────────────────────────
// Exponentially Weighted Moving Average control chart
// More sensitive than static thresholds — adapts to each patient's baseline

const ALPHA         = 0.12;   // EWMA smoothing factor
const Z_THRESHOLD   = 3.0;    // standard deviations for anomaly
const WARMUP_STEPS  = 15;     // readings before EWMA kicks in

const ewmaState = {};

function updateEWMA(pid, vitals) {
  const keys = ['heart_rate', 'spo2', 'temperature', 'systolic_bp', 'respiratory_rate'];

  if (!ewmaState[pid]) {
    ewmaState[pid] = {};
    keys.forEach(k => {
      ewmaState[pid][k] = { mu: vitals[k], sigma2: 1, n: 0 };
    });
    return { anomalies: [], zScores: {} };
  }

  const anomalies = [];
  const zScores   = {};

  for (const k of keys) {
    const s   = ewmaState[pid][k];
    const val = vitals[k];
    const prevMu = s.mu;

    // EWMA update
    s.mu     = ALPHA * val + (1 - ALPHA) * s.mu;
    s.sigma2 = (1 - ALPHA) * (s.sigma2 + ALPHA * Math.pow(val - prevMu, 2));
    s.n++;

    if (s.n >= WARMUP_STEPS && s.sigma2 > 0) {
      const z = Math.abs(val - s.mu) / Math.sqrt(s.sigma2);
      zScores[k] = +z.toFixed(2);
      if (z > Z_THRESHOLD) anomalies.push(k);
    }
  }

  return { anomalies, zScores };
}

// ── Linear Regression Forecast ─────────────────────────────────────────────

function linRegForecast(values) {
  const n = values.length;
  if (n < 4) return values[n - 1];
  const xs = Array.from({ length: n }, (_, i) => i);
  const xM = (n - 1) / 2;
  const yM = values.reduce((s, v) => s + v, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - xM) * (values[i] - yM);
    den += (xs[i] - xM) ** 2;
  }
  if (den === 0) return values[n - 1];
  const slope = num / den;
  return +(slope * n + (yM - slope * xM)).toFixed(2);
}

// ── Pattern Recognition ────────────────────────────────────────────────────

function detectPatterns(v) {
  const p = [];
  if (v.heart_rate > 100)          p.push('Tachycardia');
  if (v.heart_rate < 60)           p.push('Bradycardia');
  if (v.spo2 < 95)                 p.push('Hypoxia Risk');
  if (v.spo2 < 90)                 p.push('Severe Hypoxia');
  if (v.temperature > 38.0)        p.push('Fever (Pyrexia)');
  if (v.temperature > 39.5)        p.push('High Fever');
  if (v.temperature < 36.0)        p.push('Hypothermia Risk');
  if (v.systolic_bp > 140)         p.push('Hypertension');
  if (v.systolic_bp > 180)         p.push('Hypertensive Crisis');
  if (v.systolic_bp < 90)          p.push('Hypotension');
  if (v.respiratory_rate > 20)     p.push('Tachypnea');
  if (v.respiratory_rate < 12)     p.push('Bradypnea');
  return p;
}

// ── Per-patient history (for forecasting) ─────────────────────────────────

const patientHistory = {};

function updateHistory(pid, v) {
  if (!patientHistory[pid]) patientHistory[pid] = [];
  patientHistory[pid].push(v);
  if (patientHistory[pid].length > 40) patientHistory[pid].shift();
}

function getForecast(pid) {
  const h = patientHistory[pid];
  if (!h || h.length < 4) return null;
  const clamp = (v, k) => +Math.max(RANGES[k].min, Math.min(RANGES[k].max, v)).toFixed(2);
  return {
    heart_rate:       clamp(linRegForecast(h.map(v => v.heart_rate)),       'heart_rate'),
    spo2:             clamp(linRegForecast(h.map(v => v.spo2)),             'spo2'),
    temperature:      clamp(linRegForecast(h.map(v => v.temperature)),      'temperature'),
    systolic_bp:      clamp(linRegForecast(h.map(v => v.systolic_bp)),      'systolic_bp'),
    respiratory_rate: clamp(linRegForecast(h.map(v => v.respiratory_rate)), 'respiratory_rate'),
  };
}

// ── Public API ─────────────────────────────────────────────────────────────

function analyzePatient(pid, vitals) {
  updateHistory(pid, vitals);

  const riskScore               = getRiskScore(vitals);
  const { anomalies, zScores }  = updateEWMA(pid, vitals);
  const forecast                = getForecast(pid);
  const patterns                = detectPatterns(vitals);

  return {
    riskScore,
    anomalyDetected: anomalies.length > 0,
    anomalousVitals: anomalies,
    zScores,
    forecast,
    patterns,
    modelInfo: '5→12→8→1 NN + EWMA + LinReg',
  };
}

module.exports = { analyzePatient };
