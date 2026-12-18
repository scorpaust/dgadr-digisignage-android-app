/**
 * Mensagens de boas-vindas e de despedida de trabalhadores. Nos dias em que as
 * há, têm prioridade sobre o ecrã de espera.
 *
 * Só funções puras, testadas com `pnpm test:wait-screen`.
 */
import { addDays } from "./schedule";

/** Dias de mensagens guardados no totem, para quando reinicia sem rede. */
export const GREETINGS_CACHE_DAYS = 7;

export type Greetings = {
  /** Uma linha por trabalhador que começa hoje. */
  welcome: string[];
  /** Uma linha por trabalhador que sai hoje. */
  farewell: string[];
};

/** Só os campos necessários às mensagens. */
type Person = {
  name: string;
  department?: string;
  startDate?: string;
  endDate?: string;
};

function parsePeople(raw: unknown): [string, Person][] {
  if (raw === null || typeof raw !== "object") return [];
  return Object.entries(raw).flatMap(([id, value]): [string, Person][] => {
    if (value === null || typeof value !== "object") return [];
    const { name, department, startDate, endDate, startYear } = value as Record<
      string,
      unknown
    >;
    if (typeof name !== "string" || !name.trim()) return [];
    const person: Person = { name: name.trim() };
    if (typeof department === "string" && department.trim()) {
      person.department = department.trim();
    }
    if (typeof startDate === "string") person.startDate = startDate;
    // Sem `startYear`, a data de fim não é considerada uma saída.
    if (typeof endDate === "string" && startYear) person.endDate = endDate;
    return [[id, person]];
  });
}

export function greetingsForDay(raw: unknown, day: string): Greetings {
  const people = parsePeople(raw).map(([, person]) => person);
  return {
    welcome: people
      .filter((p) => p.startDate === day)
      .map((p) => (p.department ? `${p.name}\n(${p.department})` : p.name)),
    farewell: people.filter((p) => p.endDate === day).map((p) => p.name),
  };
}

/**
 * O mínimo a guardar no totem: quem tem mensagem entre hoje e os próximos dias,
 * e só os campos dessa mensagem. O resultado pode ser lido por
 * `greetingsForDay` e voltar a ser reduzido noutro dia.
 */
export function upcomingGreetings(
  raw: unknown,
  day: string,
): Record<string, unknown> {
  const limit = addDays(day, GREETINGS_CACHE_DAYS);
  const isUpcoming = (date?: string): date is string =>
    date !== undefined && date >= day && date <= limit;

  const result: Record<string, unknown> = {};
  for (const [id, { name, department, startDate, endDate }] of parsePeople(raw)) {
    const starts = isUpcoming(startDate);
    const leaves = isUpcoming(endDate);
    if (!starts && !leaves) continue;
    result[id] = {
      name,
      ...(starts && { startDate, ...(department && { department }) }),
      ...(leaves && { endDate, startYear: true }),
    };
  }
  return result;
}
