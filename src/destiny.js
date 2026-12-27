import { DESTINY_CUISINES } from './constants.js';

export const DESTINY_DECAY = 0.6;
export const DESTINY_HISTORY_LIMIT = 100;

export function normalizeDestinyHistory(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((cuisine) => DESTINY_CUISINES.includes(cuisine)).slice(-DESTINY_HISTORY_LIMIT);
}

export function appendDestinyHistory(history, cuisine) {
  const clean = normalizeDestinyHistory(history);
  if (!DESTINY_CUISINES.includes(cuisine)) return clean;
  return [...clean, cuisine].slice(-DESTINY_HISTORY_LIMIT);
}

export function destinyWeights(history = []) {
  const counts = new Map();
  for (const cuisine of normalizeDestinyHistory(history)) {
    counts.set(cuisine, (counts.get(cuisine) ?? 0) + 1);
  }
  return DESTINY_CUISINES.map((cuisine) => DESTINY_DECAY ** (counts.get(cuisine) ?? 0));
}

export function pickDestinyCuisine(random = Math.random, history = []) {
  let raw = 0;
  try {
    raw = Number(random());
  } catch {
    raw = 0;
  }
  if (!Number.isFinite(raw)) raw = 0;
  raw = Math.min(1, Math.max(0, raw));

  const weights = destinyWeights(history);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const target = raw * total;
  let cumulative = 0;
  for (let index = 0; index < DESTINY_CUISINES.length; index++) {
    cumulative += weights[index];
    if (target < cumulative) return DESTINY_CUISINES[index];
  }
  return DESTINY_CUISINES[DESTINY_CUISINES.length - 1];
}
