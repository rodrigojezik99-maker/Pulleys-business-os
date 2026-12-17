export const DECISION_STATUSES = ["abierta", "pendiente", "decidida", "descartada"] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];
export const DECISION_STATUS_LABEL: Record<DecisionStatus, string> = {
  abierta: "Abierta",
  pendiente: "Pendiente",
  decidida: "Decidida",
  descartada: "Descartada",
};
export const DECISION_STATUS_HINT: Record<DecisionStatus, string> = {
  abierta: "para charlar y definir",
  pendiente: "esperando algo (un dato, una persona, un momento)",
  decidida: "ya se definió",
  descartada: "se dejó de lado",
};

export type Decision = {
  id: string; title: string; details: string | null; status: DecisionStatus; owner_id: string | null;
  due_date: string | null; resolution: string | null; decided_at: string | null; created_at: string; created_by: string | null;
};
