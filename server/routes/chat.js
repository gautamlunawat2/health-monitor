const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const { requireAuth } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();
const anthropic = new Anthropic();

// Stable system prompt prefix — gets cached by Claude
const SYSTEM_PROMPT_STABLE = `You are an AI health assistant integrated into a real-time patient health monitoring system. You have access to live vital signs, machine learning analysis, and clinical alerts for the patient being monitored.

Your role:
- Help patients understand their vitals in plain, reassuring language
- Help doctors quickly assess patient status and flag concerns
- Help family members understand what the readings mean and when to act
- Provide evidence-based context about vital sign ranges
- Always recommend contacting a healthcare professional for clinical decisions

Guidelines:
- Be concise and clear — users are often in time-sensitive situations
- Highlight critical findings first
- Never diagnose or prescribe — you provide information and context only
- Use plain language for patients and family; clinical language is acceptable for doctors
- If vitals look critical, always urge contacting emergency services or the treating physician immediately`;

function buildVitalsContext(vitals, ml, alerts) {
  if (!vitals) return 'No current vitals available.';

  const vitalsText = [
    `Heart Rate: ${Math.round(vitals.heart_rate)} bpm`,
    `SpO2: ${Math.round(vitals.spo2)}%`,
    `Temperature: ${vitals.temperature.toFixed(1)}°C`,
    `Blood Pressure: ${Math.round(vitals.systolic_bp)}/${Math.round(vitals.diastolic_bp)} mmHg`,
    `Respiratory Rate: ${Math.round(vitals.respiratory_rate)} breaths/min`,
  ].join('\n');

  let mlText = '';
  if (ml) {
    mlText = `\nML Analysis:
- Neural Network Risk Score: ${ml.riskScore}/100 (${ml.riskScore >= 75 ? 'HIGH RISK' : ml.riskScore >= 45 ? 'Moderate Risk' : ml.riskScore >= 20 ? 'Low Risk' : 'Healthy'})
- EWMA Anomaly Detection: ${ml.anomalyDetected ? `ANOMALY DETECTED in ${ml.anomalousVitals.join(', ')}` : 'No anomalies'}
- Detected Clinical Patterns: ${ml.patterns.length > 0 ? ml.patterns.join(', ') : 'None'}`;

    if (ml.forecast) {
      const forecastLines = Object.entries(ml.forecast)
        .map(([k, v]) => {
          const labels = { heart_rate: 'HR', spo2: 'SpO2', temperature: 'Temp', systolic_bp: 'BP', respiratory_rate: 'RR' };
          return `${labels[k] ?? k}: ${typeof v === 'number' ? v.toFixed(1) : v}`;
        })
        .join(', ');
      mlText += `\n- 30s Forecast: ${forecastLines}`;
    }
  }

  let alertsText = '';
  if (alerts && alerts.length > 0) {
    const recent = alerts.slice(0, 5);
    alertsText = `\nActive Alerts:\n${recent.map(a => `- [${a.severity.toUpperCase()}] ${a.message}`).join('\n')}`;
  }

  return `Current Vitals:\n${vitalsText}${mlText}${alertsText}`;
}

router.post('/', requireAuth, async (req, res) => {
  const { messages, patientId, userRole } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array required' });
  }

  // Fetch latest vitals for the patient
  let vitals = null;
  let alerts = [];
  let ml = null;

  if (patientId) {
    vitals = db.prepare(
      'SELECT * FROM vitals WHERE patient_id = ? ORDER BY id DESC LIMIT 1'
    ).get(patientId);

    alerts = db.prepare(
      "SELECT * FROM alerts WHERE patient_id = ? AND is_read = 0 ORDER BY id DESC LIMIT 10"
    ).all(patientId);

    // ml comes from the in-memory ML state — passed from client in the request
    ml = req.body.ml ?? null;
  }

  const vitalsContext = buildVitalsContext(vitals, ml, alerts);
  const roleHint = userRole === 'doctor'
    ? '\nYou are speaking with the treating physician — clinical detail is appropriate.'
    : userRole === 'family'
    ? '\nYou are speaking with a family member — use compassionate, plain language.'
    : '\nYou are speaking directly with the patient — be reassuring and clear.';

  // SSE setup
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const stream = anthropic.messages.stream({
      model: 'claude-haiku-4-5',
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: SYSTEM_PROMPT_STABLE,
          cache_control: { type: 'ephemeral' },  // Cache the stable instructions
        },
        {
          type: 'text',
          text: `${roleHint}\n\nLive Patient Data (updated every 3 seconds):\n${vitalsContext}`,
        },
      ],
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('[Chat] Error:', err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

module.exports = router;
