/**
 * ShiftAssists — lightweight timed "Tap-to-Assist" micro-tasks for the Shift Challenge.
 * Spaced between HEARD/Curveball/Branch training moments so the lobby always feels alive.
 * All tasks and bonuses are synthetic gameplay flavor only.
 */

export type ShiftAssistKind = 'kiosk_help' | 'form_check' | 'quick_calm';

export interface ShiftAssistTemplate {
  kind: ShiftAssistKind;
  badge: string;
  label: string;
  durationSeconds: number;
  scoreDelta: number;
  patienceDelta: number;
  serviceBoost?: number;
}

export interface ShiftAssistTask {
  id: string;
  kind: ShiftAssistKind;
  ticketId: string;
  ticketNumber: string;
  label: string;
  badge: string;
  remainingSeconds: number;
  durationSeconds: number;
  scoreDelta: number;
  patienceDelta: number;
  serviceBoost?: number;
}

export const SHIFT_ASSIST_TEMPLATES: Record<ShiftAssistKind, ShiftAssistTemplate> = {
  kiosk_help: {
    kind: 'kiosk_help',
    badge: 'KIOSK',
    label: 'Bantu Kiosk',
    durationSeconds: 9,
    scoreDelta: 55,
    patienceDelta: 18,
    serviceBoost: 0.88,
  },
  form_check: {
    kind: 'form_check',
    badge: 'BORANG',
    label: 'Semak Borang',
    durationSeconds: 9,
    scoreDelta: 50,
    patienceDelta: 16,
    serviceBoost: 0.85,
  },
  quick_calm: {
    kind: 'quick_calm',
    badge: 'SAPA',
    label: 'Sapa Mesra',
    durationSeconds: 8,
    scoreDelta: 45,
    patienceDelta: 20,
  },
};

/** Trigger timestamps spaced away from HEARD/Curveball/Branch moments (22, 54, 86). */
export const SHIFT_ASSIST_TRIGGER_TIMES: readonly number[] = [10, 28, 46, 66, 84, 102];
