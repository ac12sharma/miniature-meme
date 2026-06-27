/**
 * The in-progress workout session.
 *
 * All logging behaviour lives here rather than in the screen: starting a
 * session pre-loads the planned exercises, looks up each exercise's last session
 * and computes a progressive-overload suggestion; finishing persists the sets,
 * detects PRs, and advances the rotation. The screen is left as a thin view over
 * this state.
 */

import { create } from 'zustand';

import { addSet, createWorkout, completeWorkout } from '@/db/workouts';
import { datedHistoryForExercise, lastSessionSets } from '@/db/workouts';
import { listPlannedExercises, getSplit, setRotationIndex } from '@/db/splits';
import { detectPRs, suggestNextTarget, toPerformedSets } from '@/lib/progression';
import type { ProgressionSuggestion } from '@/lib/progression';
import { nextRotationIndex, orderedDays } from '@/lib/scheduling';
import { listDays } from '@/db/splits';
import { todayISO } from '@/lib/format';
import type {
  DraftSet,
  PersonalRecord,
  PlannedExercise,
  WorkoutSet,
} from '@/types';

export interface ExerciseLog {
  planned: PlannedExercise;
  /** Sets performed for this exercise last time (reference, read-only). */
  lastSets: WorkoutSet[];
  suggestion: ProgressionSuggestion;
  /** The sets being logged this session. */
  sets: DraftSet[];
}

type Status = 'idle' | 'loading' | 'ready' | 'saving';

interface WorkoutState {
  status: Status;
  splitId: number | null;
  splitDayId: number | null;
  dayName: string;
  logs: ExerciseLog[];

  start: (splitId: number, splitDayId: number, dayName: string) => Promise<void>;
  addSet: (exerciseIndex: number) => void;
  updateSet: (exerciseIndex: number, setIndex: number, patch: Partial<DraftSet>) => void;
  removeSet: (exerciseIndex: number, setIndex: number) => void;
  copyPreviousSet: (exerciseIndex: number, setIndex: number) => void;
  finish: () => Promise<PersonalRecord[]>;
  reset: () => void;
}

function emptyDraft(isWarmup = false): DraftSet {
  return { reps: '', weight: '', rpe: '', isWarmup };
}

/** Seed the first working set's weight from the suggestion, if there is one. */
function initialDrafts(suggestion: ProgressionSuggestion): DraftSet[] {
  const draft = emptyDraft();
  if (suggestion.weight > 0) draft.weight = String(suggestion.weight);
  return [draft];
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  status: 'idle',
  splitId: null,
  splitDayId: null,
  dayName: '',
  logs: [],

  start: async (splitId, splitDayId, dayName) => {
    set({ status: 'loading', splitId, splitDayId, dayName, logs: [] });
    const planned = await listPlannedExercises(splitDayId);

    const logs: ExerciseLog[] = await Promise.all(
      planned.map(async (p): Promise<ExerciseLog> => {
        const lastSets = await lastSessionSets(p.exerciseId);
        const suggestion = suggestNextTarget(
          toPerformedSets(lastSets),
          { min: p.targetRepMin, max: p.targetRepMax },
          p.targetSets,
          p.exercise.increment
        );
        return { planned: p, lastSets, suggestion, sets: initialDrafts(suggestion) };
      })
    );

    set({ status: 'ready', logs });
  },

  addSet: (exerciseIndex) => {
    const logs = [...get().logs];
    const log = logs[exerciseIndex];
    const last = log.sets[log.sets.length - 1];
    // New set inherits the previous weight so the user only edits reps.
    const draft = emptyDraft();
    if (last) draft.weight = last.weight;
    logs[exerciseIndex] = { ...log, sets: [...log.sets, draft] };
    set({ logs });
  },

  updateSet: (exerciseIndex, setIndex, patch) => {
    const logs = [...get().logs];
    const log = logs[exerciseIndex];
    const sets = log.sets.map((s, i) => (i === setIndex ? { ...s, ...patch } : s));
    logs[exerciseIndex] = { ...log, sets };
    set({ logs });
  },

  removeSet: (exerciseIndex, setIndex) => {
    const logs = [...get().logs];
    const log = logs[exerciseIndex];
    const sets = log.sets.filter((_, i) => i !== setIndex);
    logs[exerciseIndex] = { ...log, sets: sets.length ? sets : [emptyDraft()] };
    set({ logs });
  },

  copyPreviousSet: (exerciseIndex, setIndex) => {
    const logs = [...get().logs];
    const log = logs[exerciseIndex];
    const source = log.sets[setIndex - 1];
    if (!source) return;
    const sets = log.sets.map((s, i) =>
      i === setIndex ? { ...s, reps: source.reps, weight: source.weight } : s
    );
    logs[exerciseIndex] = { ...log, sets };
    set({ logs });
  },

  finish: async () => {
    const state = get();
    if (state.splitDayId === null) return [];
    set({ status: 'saving' });

    // Capture prior history per exercise *before* this workout is written.
    const priorHistory = new Map<number, { weight: number; reps: number }[]>();
    for (const log of state.logs) {
      const history = await datedHistoryForExercise(log.planned.exerciseId);
      priorHistory.set(
        log.planned.exerciseId,
        history.filter((s) => !s.isWarmup).map((s) => ({ weight: s.weight, reps: s.reps }))
      );
    }

    const date = todayISO();
    const workoutId = await createWorkout(date, state.splitDayId);

    const allPRs: PersonalRecord[] = [];
    for (const log of state.logs) {
      const performed: { weight: number; reps: number }[] = [];
      let setNumber = 1;
      for (const draft of log.sets) {
        const reps = parseInt(draft.reps, 10);
        const weight = parseFloat(draft.weight);
        if (!Number.isFinite(reps) || reps <= 0) continue; // skip blank/invalid sets
        const safeWeight = Number.isFinite(weight) ? weight : 0;
        const rpe = draft.rpe.trim() ? parseFloat(draft.rpe) : null;
        await addSet({
          workoutId,
          exerciseId: log.planned.exerciseId,
          setNumber: setNumber++,
          reps,
          weight: safeWeight,
          rpe: Number.isFinite(rpe as number) ? rpe : null,
          isWarmup: draft.isWarmup,
        });
        if (!draft.isWarmup) performed.push({ weight: safeWeight, reps });
      }

      const history = priorHistory.get(log.planned.exerciseId) ?? [];
      allPRs.push(...detectPRs(log.planned.exerciseId, performed, history, date));
    }

    await completeWorkout(workoutId);

    // Advance the rotation pointer if the active split is in rotating mode.
    if (state.splitId !== null) {
      const split = await getSplit(state.splitId);
      if (split && split.scheduleMode === 'rotating') {
        const days = orderedDays(await listDays(split.id));
        await setRotationIndex(split.id, nextRotationIndex(split.rotationIndex, days.length));
      }
    }

    set({ status: 'idle', logs: [], splitDayId: null, splitId: null, dayName: '' });
    return allPRs;
  },

  reset: () => set({ status: 'idle', logs: [], splitDayId: null, splitId: null, dayName: '' }),
}));
