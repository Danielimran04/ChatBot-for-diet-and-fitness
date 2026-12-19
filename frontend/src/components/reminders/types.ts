// The shapes the backend sends for /api/reminders (see backend/src/reminders/reminders.js).
export type PlanDay = { day: number; title: string; time: string; rest: boolean; next_event_at: string | null };
export type Plan = { lead_minutes: number; break_from: string | null; break_until: string | null; days: PlanDay[] };
export type Session = { id: string; title: string; date: string; time: string; lead_minutes: number; next_event_at: string; active: boolean; sent: boolean };
export type RemindersData = { email: string; email_verified: boolean; plan: Plan | null; sessions: Session[] };

/** How the dialog reports progress and runs requests, shared by its sections. */
export type Tools = {
  busy: boolean;
  notify: (message: string, isError?: boolean) => void;
  /** Runs a request: clears the notice, disables the buttons meanwhile, and shows any failure in the dialog. */
  run: (task: () => Promise<void>) => Promise<void>;
  refresh: () => Promise<void>;
};

export const LEAD_OPTIONS = [
  [30, '30 minutes before'], [60, '1 hour before'], [120, '2 hours before'], [720, '12 hours before']
] as const;
