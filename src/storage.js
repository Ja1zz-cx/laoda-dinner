import { isValidTicket, normalizeDraft } from './ticket.js';

export const INVITE_RE = /^[A-Za-z0-9_-]{8,24}$/;

export function createInviteId(cryptoObj = globalThis.crypto) {
  const bytes = new Uint8Array(8);
  cryptoObj.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function ensureInviteId(urlLike, historyLike, cryptoObj = globalThis.crypto) {
  const existing = urlLike.searchParams.get('i');
  if (existing && INVITE_RE.test(existing)) return existing;

  const id = createInviteId(cryptoObj);
  urlLike.searchParams.set('i', id);
  historyLike.replaceState(null, '', urlLike.pathname + urlLike.search + urlLike.hash);
  return id;
}

export function draftKey(inviteId) {
  return `laoda:v1:${inviteId}:draft`;
}

export function ticketKey(inviteId) {
  return `laoda:v1:${inviteId}:ticket`;
}

export function loadDraft(inviteId, storage) {
  try {
    const raw = storage.getItem(draftKey(inviteId));
    if (!raw) return null;
    return normalizeDraft(JSON.parse(raw), inviteId);
  } catch {
    return null;
  }
}

export function saveDraft(draft, storage) {
  try {
    storage.setItem(draftKey(draft.inviteId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(inviteId, storage) {
  try {
    storage.removeItem(draftKey(inviteId));
  } catch {
    // Storage may be unavailable in private or embedded modes.
  }
}

export function loadTicket(inviteId, storage) {
  try {
    const raw = storage.getItem(ticketKey(inviteId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidTicket(parsed) && parsed.inviteId === inviteId ? parsed : null;
  } catch {
    return null;
  }
}

export function saveTicket(ticket, storage) {
  try {
    storage.setItem(ticketKey(ticket.inviteId), JSON.stringify(ticket));
    return true;
  } catch {
    return false;
  }
}
