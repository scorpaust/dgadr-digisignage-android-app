import assert from "node:assert/strict";
import test from "node:test";
import { greetingsForDay, upcomingGreetings } from "../greetings";
import { lisbonDay } from "../schedule";

const DAY = "2026-12-18";
const none = { welcome: [], farewell: [] };
const starts = {
  name: "Ana",
  department: "DSI",
  startDate: DAY,
  startYear: 2026,
};
const leaves = {
  name: "Rui",
  department: "DSTAR",
  startDate: "2001-03-01",
  endDate: DAY,
  startYear: 2001,
};

test("mensagens: só boas-vindas, só despedida, ambas e nenhuma", () => {
  assert.deepEqual(greetingsForDay({ a: starts }, DAY), {
    welcome: ["Ana\n(DSI)"],
    farewell: [],
  });
  assert.deepEqual(greetingsForDay({ b: leaves }, DAY), {
    welcome: [],
    farewell: ["Rui"],
  });
  assert.deepEqual(greetingsForDay({ a: starts, b: leaves }, DAY), {
    welcome: ["Ana\n(DSI)"],
    farewell: ["Rui"],
  });
  for (const raw of [{}, null, undefined, "x", []]) {
    assert.deepEqual(greetingsForDay(raw, DAY), none);
  }
});

test("mensagens: só no próprio dia, em Lisboa", () => {
  const at = (iso: string) =>
    greetingsForDay({ a: starts }, lisbonDay(Date.parse(iso))).welcome.length;
  assert.equal(at("2026-12-17T23:59:59Z"), 0);
  assert.equal(at("2026-12-18T00:00:00Z"), 1);
  assert.equal(at("2026-12-18T23:59:59Z"), 1);
  assert.equal(at("2026-12-19T00:00:00Z"), 0);
});

test("mensagens: registos incompletos não falham nem afetam os outros", () => {
  const raw = {
    nulo: null,
    semNome: { startDate: DAY },
    nomeVazio: { name: " ", startDate: DAY },
    semDatas: { name: "Zé" },
    dataErrada: { name: "Zé", startDate: 20261218 },
    saidaSemAnoDeInicio: { name: "Zé", endDate: DAY },
    semDepartamento: { name: "Eva", startDate: DAY },
    a: starts,
  };
  assert.deepEqual(greetingsForDay(raw, DAY), {
    welcome: ["Eva", "Ana\n(DSI)"],
    farewell: [],
  });
});

test("cópia local: só os próximos 7 dias e só os campos da mensagem", () => {
  const raw = {
    hoje: { ...starts, email: "ana@exemplo.pt" },
    em7: { ...starts, startDate: "2026-12-25" },
    em8: { ...starts, startDate: "2026-12-26" },
    ontem: { ...starts, startDate: "2026-12-17" },
    sai: { ...leaves, phone: "999" },
  };
  assert.deepEqual(upcomingGreetings(raw, DAY), {
    hoje: { name: "Ana", department: "DSI", startDate: DAY },
    em7: { name: "Ana", department: "DSI", startDate: "2026-12-25" },
    sai: { name: "Rui", endDate: DAY, startYear: true },
  });
});

test("cópia local: dá as mesmas mensagens e esvazia-se com os dias", () => {
  const raw = { a: starts, b: leaves };
  const copy = upcomingGreetings(raw, DAY);
  assert.deepEqual(greetingsForDay(copy, DAY), greetingsForDay(raw, DAY));
  assert.deepEqual(upcomingGreetings(copy, "2026-12-19"), {});
});
