import {
  Heart, Droplets, Thermometer, Activity,
  Wind, Gauge,
} from 'lucide-react';
import VitalCard from './VitalCard';
import { HealthStatus, Vitals } from '../types';

interface VitalsGridProps {
  vitals: Vitals;
  prevVitals?: Vitals;
}

function hrStatus(v: number): HealthStatus {
  if (v < 40 || v > 140) return 'critical';
  if (v < 55 || v > 100) return 'warning';
  return 'normal';
}
function spo2Status(v: number): HealthStatus {
  if (v < 88) return 'critical';
  if (v < 93) return 'warning';
  return 'normal';
}
function tempStatus(v: number): HealthStatus {
  if (v < 34 || v > 39.5) return 'critical';
  if (v < 35.5 || v > 38.5) return 'warning';
  return 'normal';
}
function bpStatus(v: number): HealthStatus {
  if (v < 70 || v > 180) return 'critical';
  if (v < 90 || v > 150) return 'warning';
  return 'normal';
}
function rrStatus(v: number): HealthStatus {
  if (v < 8 || v > 30) return 'critical';
  if (v < 10 || v > 22) return 'warning';
  return 'normal';
}

export function getOverallStatus(v: Vitals): HealthStatus {
  const statuses = [
    hrStatus(v.heart_rate),
    spo2Status(v.spo2),
    tempStatus(v.temperature),
    bpStatus(v.systolic_bp),
    rrStatus(v.respiratory_rate),
  ];
  if (statuses.includes('critical')) return 'critical';
  if (statuses.includes('warning'))  return 'warning';
  return 'normal';
}

export default function VitalsGrid({ vitals, prevVitals }: VitalsGridProps) {
  const v = vitals;
  const p = prevVitals;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <VitalCard
        label="Heart Rate"
        value={Math.round(v.heart_rate).toString()}
        unit="bpm"
        status={hrStatus(v.heart_rate)}
        Icon={Heart}
        currentRaw={v.heart_rate}
        prevValue={p?.heart_rate}
        description="Normal: 60–100 bpm"
      />
      <VitalCard
        label="SpO2"
        value={Math.round(v.spo2).toString()}
        unit="%"
        status={spo2Status(v.spo2)}
        Icon={Droplets}
        currentRaw={v.spo2}
        prevValue={p?.spo2}
        description="Normal: ≥95%"
      />
      <VitalCard
        label="Temperature"
        value={v.temperature.toFixed(1)}
        unit="°C"
        status={tempStatus(v.temperature)}
        Icon={Thermometer}
        currentRaw={v.temperature}
        prevValue={p?.temperature}
        description="Normal: 36.1–37.2°C"
      />
      <VitalCard
        label="Blood Pressure"
        value={`${Math.round(v.systolic_bp)}/${Math.round(v.diastolic_bp)}`}
        unit="mmHg"
        status={bpStatus(v.systolic_bp)}
        Icon={Gauge}
        currentRaw={v.systolic_bp}
        prevValue={p?.systolic_bp}
        description="Normal: 90–120 systolic"
      />
      <VitalCard
        label="Respiratory Rate"
        value={Math.round(v.respiratory_rate).toString()}
        unit="/min"
        status={rrStatus(v.respiratory_rate)}
        Icon={Wind}
        currentRaw={v.respiratory_rate}
        prevValue={p?.respiratory_rate}
        description="Normal: 12–20 /min"
      />
      <VitalCard
        label="Overall Status"
        value={getOverallStatus(v).toUpperCase()}
        status={getOverallStatus(v)}
        Icon={Activity}
        description="Composite assessment"
      />
    </div>
  );
}
