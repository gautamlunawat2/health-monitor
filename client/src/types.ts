export interface User {
  id: number;
  name: string;
  email: string;
  role: 'patient' | 'doctor' | 'family';
}

export interface Vitals {
  id?: number;
  patient_id?: number;
  heart_rate: number;
  spo2: number;
  temperature: number;
  systolic_bp: number;
  diastolic_bp: number;
  respiratory_rate: number;
  recorded_at?: string;
}

export interface Alert {
  id: number;
  patient_id: number;
  vital_type: string;
  message: string;
  severity: 'warning' | 'critical';
  is_read: number;
  created_at: string;
}

export interface Message {
  id: number;
  sender_id: number;
  receiver_id: number;
  patient_id: number;
  content: string;
  created_at: string;
  sender_name: string;
  sender_role: string;
  receiver_name: string;
  receiver_role: string;
  is_read: number;
}

export interface Patient {
  id: number;
  name: string;
  email: string;
  role: 'patient';
}

export interface Contact {
  id: number;
  name: string;
  email: string;
  role: 'patient' | 'doctor' | 'family';
  relation_type?: string;
}

export interface MLAnalysis {
  riskScore: number;               // 0–100 from neural network
  anomalyDetected: boolean;        // EWMA control chart
  anomalousVitals: string[];
  zScores: Record<string, number>;
  forecast: Record<string, number> | null;  // linear regression prediction
  patterns: string[];              // clinical pattern labels
  modelInfo: string;
}

export interface VitalsUpdate {
  patient_id: number;
  vitals: Vitals;
  alerts: Alert[];
  ml: MLAnalysis;
}

export type HealthStatus = 'normal' | 'warning' | 'critical';
