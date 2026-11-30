export const STATION_STORAGE_KEY = 'cybrix-client-station';

export function normalizeStationCode(value: string | null): string {
  const code = value?.trim().toUpperCase() ?? '';
  return /^[A-Z0-9-]{2,32}$/.test(code) ? code : '';
}

export function savedStationCode(): string {
  try {
    return normalizeStationCode(localStorage.getItem(STATION_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function rememberStation(code: string): void {
  if (!normalizeStationCode(code)) return;
  try {
    localStorage.setItem(STATION_STORAGE_KEY, code);
  } catch {
    // The station in the URL still works when browser storage is unavailable.
  }
}

export function clientStationPath(code: string): string {
  return `/client?station=${encodeURIComponent(code)}`;
}
