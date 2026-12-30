const timeZone = import.meta.env.VITE_IVR_TIMEZONE || 'Asia/Kolkata';

const dateOptions = { day: '2-digit', month: 'short', year: 'numeric' };
const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };

// callDate / callTime are already local wall-clock values, so format them as UTC unchanged.
const callDateFormat = new Intl.DateTimeFormat('en-GB', { ...dateOptions, timeZone: 'UTC' });
const callTimeFormat = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('en-GB', { ...dateOptions, timeZone });
const timeFormat = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone });

export const formatCallDate = (date) => callDateFormat.format(new Date(`${date}T00:00:00Z`));
export const formatCallTime = (time) => callTimeFormat.format(new Date(`1970-01-01T${time}Z`));
export const formatDate = (iso) => dateFormat.format(new Date(iso));
export const formatTime = (iso) => timeFormat.format(new Date(iso));

/** 75 -> "01:15", 3675 -> "1:01:15" */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds || 0));
  const pad = (n) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
