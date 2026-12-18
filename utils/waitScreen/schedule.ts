/**
 * Regras do ecrã de espera: que vídeos passam, por que ordem e quando.
 *
 * Só funções puras, sem React Native nem Firebase, para poderem ser testadas
 * com `pnpm test:wait-screen`.
 */
import type { WaitScreenVideo } from "../../types/wait-screen";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const STORAGE_PREFIX = "wait_screen/";

/** Vídeos com início até este número de dias são descarregados com antecedência. */
export const PREFETCH_DAYS = 7;

/** 01:00 UTC do último domingo do mês (0-11): instante da mudança de hora. */
function lastSundayAt1Utc(year: number, month: number): number {
  const lastDay = new Date(Date.UTC(year, month + 1, 0, 1));
  return lastDay.getTime() - lastDay.getUTCDay() * DAY_MS;
}

/**
 * Dia (AAAA-MM-DD) em Lisboa, seja qual for o fuso do equipamento.
 * Aplica a regra europeia da hora de verão em vez do `Intl`, que no Android
 * depende da base de dados de fusos do sistema, desatualizada em totens antigos.
 */
export function lisbonDay(instantMs: number): string {
  const year = new Date(instantMs).getUTCFullYear();
  const isSummer =
    instantMs >= lastSundayAt1Utc(year, 2) &&
    instantMs < lastSundayAt1Utc(year, 9);
  return new Date(instantMs + (isSummer ? HOUR_MS : 0))
    .toISOString()
    .slice(0, 10);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const ms = Date.parse(`${value}T00:00:00Z`);
  // Rejeita datas impossíveis (2026-02-30), que alguns motores "corrigem".
  return (
    !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value
  );
}

function isStoragePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith(STORAGE_PREFIX) &&
    value.length > STORAGE_PREFIX.length &&
    !value.split("/").includes("..")
  );
}

function rawEntries(raw: unknown): [string, unknown][] {
  return raw !== null && typeof raw === "object" ? Object.entries(raw) : [];
}

function parseRecord(id: string, value: unknown): WaitScreenVideo | null {
  if (value === null || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  if (
    typeof r.active !== "boolean" ||
    !isStoragePath(r.storagePath) ||
    !isDay(r.startDate) ||
    !isDay(r.endDate) ||
    r.startDate > r.endDate ||
    !Number.isFinite(r.order) ||
    !Number.isInteger(r.sizeBytes) ||
    (r.sizeBytes as number) <= 0
  ) {
    return null;
  }
  return {
    id,
    title: typeof r.title === "string" ? r.title : "",
    storagePath: r.storagePath,
    startDate: r.startDate,
    endDate: r.endDate,
    order: r.order as number,
    active: r.active,
    sizeBytes: r.sizeBytes as number,
    createdAt: Number.isFinite(r.createdAt) ? (r.createdAt as number) : Infinity,
  };
}

/** Registos válidos; os incompletos ou inválidos são ignorados. */
export function parseRecords(raw: unknown): WaitScreenVideo[] {
  return rawEntries(raw)
    .map(([id, value]) => parseRecord(id, value))
    .filter((video): video is WaitScreenVideo => video !== null);
}

/** Ordem de passagem: `order`, depois `createdAt`, depois `id`. */
export function compareVideos(a: WaitScreenVideo, b: WaitScreenVideo): number {
  if (a.order !== b.order) return a.order - b.order;
  // Comparação direta: com `Infinity` nos dois, a subtração daria NaN.
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** Vídeos que passam no dia indicado, já ordenados. */
export function selectForDay(
  videos: WaitScreenVideo[],
  day: string,
): WaitScreenVideo[] {
  return videos
    .filter((v) => v.active && v.startDate <= day && day <= v.endDate)
    .sort(compareVideos);
}

/** Vídeos a ter no totem: primeiro os de hoje, depois os dos próximos dias. */
export function selectForDownload(
  videos: WaitScreenVideo[],
  day: string,
): WaitScreenVideo[] {
  const limit = addDays(day, PREFETCH_DAYS);
  const upcoming = videos
    .filter((v) => v.active && v.startDate > day && v.startDate <= limit)
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || compareVideos(a, b),
    );
  return [...selectForDay(videos, day), ...upcoming];
}

/**
 * Caminhos referidos por qualquer registo, mesmo inativo ou inválido. Só o que
 * não está aqui pode ser apagado do totem.
 */
export function referencedPaths(raw: unknown): Set<string> {
  const paths = new Set<string>();
  for (const [, value] of rawEntries(raw)) {
    const path = (value as Record<string, unknown> | null)?.storagePath;
    if (typeof path === "string") paths.add(path);
  }
  return paths;
}

/**
 * Nome do ficheiro local para um `storagePath`. Os caracteres especiais passam
 * a `_<código>_`, o que garante nomes diferentes para caminhos diferentes.
 */
export function localFileName(storagePath: string): string {
  return storagePath.replace(
    /[^A-Za-z0-9.-]/g,
    (char) => `_${char.charCodeAt(0).toString(16)}_`,
  );
}

/**
 * Vídeo a passar depois de `current`, segundo a lista atual. Se `current` já
 * não estiver na lista, continua no ponto onde ele estaria.
 */
export function nextVideo<T extends WaitScreenVideo>(
  playlist: T[],
  current: WaitScreenVideo | null,
): T | null {
  if (playlist.length === 0) return null;
  if (!current) return playlist[0];
  const index = playlist.findIndex((v) => v.id === current.id);
  if (index >= 0) return playlist[(index + 1) % playlist.length];
  return playlist.find((v) => compareVideos(v, current) > 0) ?? playlist[0];
}

/** Espera antes da tentativa seguinte, após `failures` falhas seguidas. */
export function retryDelayMs(failures: number): number {
  return Math.min(5_000 * 2 ** Math.max(0, failures - 1), 10 * 60_000);
}
