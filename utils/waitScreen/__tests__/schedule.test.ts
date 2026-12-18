import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import type { WaitScreenVideo } from "../../../types/wait-screen";
import {
  addDays,
  lisbonDay,
  localFileName,
  nextVideo,
  parseRecords,
  referencedPaths,
  retryDelayMs,
  selectForDay,
  selectForDownload,
} from "../schedule";

const utc = (iso: string) => Date.parse(iso);

const record = (over: Record<string, unknown> = {}) => ({
  title: "Feliz Natal 2026",
  storagePath: "wait_screen/a.mp4",
  startDate: "2026-12-15",
  endDate: "2026-12-26",
  order: 1,
  active: true,
  sizeBytes: 6742068,
  durationMs: 8384,
  createdAt: 1797465600000,
  updatedAt: 1797465600000,
  ...over,
});

const video = (id: string, over: Record<string, unknown> = {}) =>
  parseRecords({
    [id]: record({ storagePath: `wait_screen/${id}.mp4`, ...over }),
  })[0];

const ids = (videos: WaitScreenVideo[]) => videos.map((v) => v.id);

test("dia em Lisboa: inverno (UTC+0)", () => {
  assert.equal(lisbonDay(utc("2026-12-26T23:59:00Z")), "2026-12-26");
  assert.equal(lisbonDay(utc("2026-12-27T00:00:00Z")), "2026-12-27");
});

test("dia em Lisboa: verão (UTC+1)", () => {
  assert.equal(lisbonDay(utc("2026-07-01T22:59:00Z")), "2026-07-01");
  assert.equal(lisbonDay(utc("2026-07-01T23:00:00Z")), "2026-07-02");
});

test("dia em Lisboa: domingos de mudança de hora", () => {
  // 2026: verão de 29 de março a 25 de outubro.
  assert.equal(lisbonDay(utc("2026-03-28T23:30:00Z")), "2026-03-28");
  assert.equal(lisbonDay(utc("2026-03-29T22:59:00Z")), "2026-03-29");
  assert.equal(lisbonDay(utc("2026-03-29T23:00:00Z")), "2026-03-30");
  assert.equal(lisbonDay(utc("2026-10-24T23:00:00Z")), "2026-10-25");
  assert.equal(lisbonDay(utc("2026-10-25T23:30:00Z")), "2026-10-25");
  assert.equal(lisbonDay(utc("2026-10-26T00:00:00Z")), "2026-10-26");
});

test("dia em Lisboa: igual ao Intl de hora a hora, de 2025 a 2030", () => {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  for (
    let t = utc("2025-01-01T00:00:00Z");
    t < utc("2031-01-01T00:00:00Z");
    t += 3_600_000
  ) {
    assert.equal(lisbonDay(t), format.format(t));
  }
});

test("dia em Lisboa: não depende do fuso do equipamento", () => {
  const script = `
    process.env.TS_NODE_PROJECT = ${JSON.stringify(path.join(__dirname, "..", "tsconfig.test.json"))};
    require("ts-node/register");
    const { lisbonDay } = require(${JSON.stringify(path.join(__dirname, "..", "schedule.ts"))});
    process.stdout.write([new Date(0).getTimezoneOffset(),
      lisbonDay(Date.parse("2026-07-01T23:00:00Z")),
      lisbonDay(Date.parse("2026-12-26T23:59:00Z"))].join(","));`;
  for (const [TZ, offset] of [["UTC", 0], ["America/Los_Angeles", 480], ["Asia/Tokyo", -540]]) {
    const out = execFileSync(process.execPath, ["-e", script], {
      env: { ...process.env, TZ: String(TZ) },
    });
    assert.equal(out.toString(), `${offset},2026-07-02,2026-12-26`, String(TZ));
  }
});

test("addDays atravessa meses, anos e anos bissextos", () => {
  assert.equal(addDays("2026-12-30", 7), "2027-01-06");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("registos: um registo completo é aceite", () => {
  assert.deepEqual(parseRecords({ x: record() }), [
    {
      id: "x",
      title: "Feliz Natal 2026",
      storagePath: "wait_screen/a.mp4",
      startDate: "2026-12-15",
      endDate: "2026-12-26",
      order: 1,
      active: true,
      sizeBytes: 6742068,
      createdAt: 1797465600000,
    },
  ]);
});

test("registos: incompletos ou inválidos são ignorados sem afetar os outros", () => {
  const invalid: Record<string, unknown> = {
    nulo: null,
    texto: "abc",
    semEstado: record({ active: undefined }),
    estadoTexto: record({ active: "true" }),
    semFicheiro: record({ storagePath: undefined }),
    foraDaPasta: record({ storagePath: "events/a.mp4" }),
    soPasta: record({ storagePath: "wait_screen/" }),
    caminhoRelativo: record({ storagePath: "wait_screen/../a.mp4" }),
    semInicio: record({ startDate: undefined }),
    semFim: record({ endDate: undefined }),
    formatoData: record({ startDate: "15/12/2026" }),
    dataImpossivel: record({ startDate: "2026-02-30" }),
    mesImpossivel: record({ startDate: "2026-13-01", endDate: "2027-12-31" }),
    inicioDepoisDoFim: record({ startDate: "2026-12-27" }),
    semOrdem: record({ order: undefined }),
    ordemTexto: record({ order: "1" }),
    ordemNaN: record({ order: NaN }),
    semTamanho: record({ sizeBytes: undefined }),
    tamanhoZero: record({ sizeBytes: 0 }),
    tamanhoDecimal: record({ sizeBytes: 1.5 }),
  };
  for (const [name, value] of Object.entries(invalid)) {
    assert.deepEqual(
      ids(parseRecords({ a: record(), [name]: value, z: record() })),
      ["a", "z"],
      name,
    );
  }
});

test("registos: campos informativos em falta não invalidam", () => {
  const [v] = parseRecords({
    x: record({
      title: undefined,
      durationMs: undefined,
      updatedAt: undefined,
      createdAt: undefined,
    }),
  });
  assert.equal(v.id, "x");
  assert.equal(v.title, "");
});

test("registos: lista vazia ou sem dados", () => {
  for (const raw of [null, undefined, {}, [], "x", 3]) {
    assert.deepEqual(parseRecords(raw), []);
    assert.equal(referencedPaths(raw).size, 0);
  }
});

test("seleção: vídeo de um só dia", () => {
  const v = [video("a", { startDate: "2027-01-06", endDate: "2027-01-06" })];
  assert.deepEqual(ids(selectForDay(v, "2027-01-05")), []);
  assert.deepEqual(ids(selectForDay(v, "2027-01-06")), ["a"]);
  assert.deepEqual(ids(selectForDay(v, "2027-01-07")), []);
});

test("seleção: último dia até às 23:59 em Lisboa, inverno e verão", () => {
  const winter = [video("a", { endDate: "2026-12-26" })];
  const at = (v: WaitScreenVideo[], iso: string) =>
    ids(selectForDay(v, lisbonDay(utc(iso))));
  assert.deepEqual(at(winter, "2026-12-26T23:59:59Z"), ["a"]);
  assert.deepEqual(at(winter, "2026-12-27T00:00:00Z"), []);
  const summer = [video("b", { startDate: "2026-07-01", endDate: "2026-07-01" })];
  assert.deepEqual(at(summer, "2026-06-30T23:00:00Z"), ["b"]);
  assert.deepEqual(at(summer, "2026-07-01T22:59:59Z"), ["b"]);
  assert.deepEqual(at(summer, "2026-07-01T23:00:00Z"), []);
});

test("seleção: inativos e lista vazia", () => {
  assert.deepEqual(selectForDay([video("a", { active: false })], "2026-12-20"), []);
  assert.deepEqual(selectForDay([], "2026-12-20"), []);
});

test("ordem: com falhas, repetida, negativa e sem createdAt", () => {
  const list = [
    video("z", { order: 10 }),
    video("semData2", { order: 5, createdAt: undefined }),
    video("semData1", { order: 5, createdAt: undefined }),
    video("recente", { order: 5, createdAt: 200 }),
    video("antigo", { order: 5, createdAt: 100 }),
    video("primeiro", { order: -1 }),
  ];
  const expected = ["primeiro", "antigo", "recente", "semData1", "semData2", "z"];
  assert.deepEqual(ids(selectForDay(list, "2026-12-20")), expected);
  assert.deepEqual(ids(selectForDay([...list].reverse(), "2026-12-20")), expected);
});

test("ordem: empate total decide-se pelo id", () => {
  const list = [video("c"), video("a"), video("b")];
  assert.deepEqual(ids(selectForDay(list, "2026-12-20")), ["a", "b", "c"]);
});

test("descarregar: hoje primeiro, depois até 7 dias, nunca inativos ou passados", () => {
  const list = [
    video("em7", { startDate: "2027-01-06", endDate: "2027-01-06", order: 1 }),
    video("em8", { startDate: "2027-01-07", endDate: "2027-01-09", order: 1 }),
    video("em2", { startDate: "2027-01-01", endDate: "2027-01-01", order: 9 }),
    video("hoje", { startDate: "2026-12-30", endDate: "2026-12-30", order: 50 }),
    video("ontem", { startDate: "2026-12-01", endDate: "2026-12-29" }),
    video("inativo", { endDate: "2027-12-30", active: false }),
  ];
  assert.deepEqual(ids(selectForDownload(list, "2026-12-30")), [
    "hoje",
    "em2",
    "em7",
  ]);
});

test("limpeza: registos inativos e inválidos também protegem o ficheiro", () => {
  const paths = referencedPaths({
    a: record({ storagePath: "wait_screen/a.mp4", active: false }),
    b: { storagePath: "wait_screen/b.mp4" },
    c: null,
  });
  assert.deepEqual([...paths], ["wait_screen/a.mp4", "wait_screen/b.mp4"]);
});

test("nome local: seguro e sem colisões", () => {
  const paths = [
    "wait_screen/a.mp4",
    "wait_screen_a.mp4",
    "wait/screen/a.mp4",
    "wait_screen/-P92ioAA7rhxUCm9RHSu.mp4",
    "wait_screen/á b.mp4",
    "wait_screen/_2f_.mp4",
  ];
  const names = paths.map(localFileName);
  assert.equal(new Set(names).size, paths.length);
  for (const name of names) assert.match(name, /^[A-Za-z0-9._-]+$/);
});

test("seguinte: sequência, volta ao início e um só vídeo", () => {
  const [a, b, c] = ["a", "b", "c"].map((id, order) => video(id, { order }));
  assert.equal(nextVideo([a, b, c], null)?.id, "a");
  assert.equal(nextVideo([a, b, c], a)?.id, "b");
  assert.equal(nextVideo([a, b, c], c)?.id, "a");
  assert.equal(nextVideo([a], a)?.id, "a");
});

test("seguinte: depois de reordenar, segue a nova ordem", () => {
  const before = video("b", { order: 1 });
  const list = [video("b", { order: 0 }), video("c", { order: 1 }), video("a", { order: 2 })];
  assert.equal(nextVideo(list, before)?.id, "c");
});

test("seguinte: vídeo em curso removido e lista vazia", () => {
  const [a, b, c] = ["a", "b", "c"].map((id, order) => video(id, { order }));
  assert.equal(nextVideo([a, c], b)?.id, "c");
  assert.equal(nextVideo([a, b], c)?.id, "a");
  assert.equal(nextVideo([], b), null);
});

test("repetição: intervalos crescentes até 10 minutos", () => {
  assert.deepEqual([1, 2, 3, 4].map(retryDelayMs), [5000, 10000, 20000, 40000]);
  assert.equal(retryDelayMs(50), 600_000);
});
