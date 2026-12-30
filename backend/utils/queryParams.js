import { ApiError } from './ApiError.js';

const MAX_LIMIT = 100;

function single(query, name) {
  const value = query[name];
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw new ApiError(400, `"${name}" must be a single value`);
  return value.trim() || undefined;
}

function positiveInt(query, name, fallback, max) {
  const value = single(query, name);
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > max) {
    throw new ApiError(400, `"${name}" must be a whole number from 1 to ${max}`);
  }
  return number;
}

export function parsePagination(query) {
  const page = positiveInt(query, 'page', 1, 1_000_000);
  const limit = positiveInt(query, 'limit', 10, MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

export function parseLimit(query, fallback) {
  return positiveInt(query, 'limit', fallback, MAX_LIMIT);
}

/** Returns a filter matching any number that contains the typed digits. */
export function parseNumberSearch(query) {
  const value = single(query, 'search');
  if (value === undefined) return undefined;
  const digits = value.replace(/[\s()+-]/g, '');
  if (!/^\d{1,15}$/.test(digits)) {
    throw new ApiError(400, '"search" must be a full or partial mobile number');
  }
  return { $regex: digits };
}

export function parseEnum(query, name, allowed, fallback) {
  const value = single(query, name);
  if (value === undefined) return fallback;
  if (!allowed.includes(value)) {
    throw new ApiError(400, `"${name}" must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

export function parseDate(query, name) {
  const value = single(query, name);
  if (value === undefined) return undefined;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // The round trip rejects impossible dates such as 2026-02-31.
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `"${name}" must be a valid date in YYYY-MM-DD format`);
  }
  return value;
}

export function paginationMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
