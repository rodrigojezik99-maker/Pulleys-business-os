// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { GROUPS, type Stage } from "../src/modules/crm/constants.ts";
import { computeFunnel } from "../src/modules/crm/funnel.ts";

const deal = (id: string, stage: Stage, created_at = "2026-12-10T12:00:00Z") => ({ id, stage, created_at });

test("embudo cuenta hasta la etapa más lejana alcanzada, aunque después se haya perdido", () => {
  const deals = [deal("a", "contactado"), deal("b", "propuesta_enviada"), deal("c", "perdido"), deal("d", "ganado"), deal("viejo", "ganado", "2026-01-01T12:00:00Z")];
  const history = [
    { deal_id: "c", to_stage: "primera_reunion" as Stage },
    { deal_id: "c", to_stage: "perdido" as Stage },
  ];
  const f = computeFunnel(deals, history, GROUPS, Date.parse("2026-12-01T00:00:00Z"));
  assert.deepEqual(Object.fromEntries(f.map((x) => [x.key, x.reached])), { contactado: 4, reunion: 3, demo: 2, propuesta: 2, prueba: 1, cliente: 1 });
  assert.equal(f.find((x) => x.key === "cliente")!.now, 2);
});

test("las etapas viejas caen en su grupo nuevo", () => {
  const f = computeFunnel([deal("x", "negociacion"), deal("y", "nuevo")], [], GROUPS, 0);
  assert.equal(f.find((x) => x.key === "propuesta")!.now, 1);
  assert.equal(f.find((x) => x.key === "contactado")!.now, 1);
});
