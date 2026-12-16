"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Paperclip, Trash2 } from "lucide-react";
import { Field, FormMessage, field, primaryButton } from "@/components/form";
import { createClient } from "@/lib/supabase/client";
import {
  copyBudgetFromPrevious, createPartyFromGym, saveAccount, saveBudget, saveCategory, saveInvestment, saveMovement, saveParty, saveTransfer, settleMovement,
  trashInvestment, trashMovement, trashTransfer, updateCategory, type FormState,
} from "./actions";
import {
  ACCOUNT_KINDS, ACCOUNT_KIND_LABEL, COST_BEHAVIORS, CURRENCIES, DIRECTION_HINT, FIXED_DIRECTION, MOVEMENT_TYPES,
  PARTY_KINDS, PARTY_KIND_LABEL, PAYMENT_METHODS, PAYMENT_METHOD_LABEL, TYPE_LABEL,
  type Account, type Category, type Currency, type Direction, type Investment, type Movement, type MovementType, type Party,
} from "./constants";

const MAX_RECEIPT = 10 * 1024 * 1024;
const RECEIPT_TYPES = "application/pdf,image/jpeg,image/png,image/webp,image/heic";

/** Sube el comprobante directo al bucket privado (la sesión del usuario lo autoriza). */
async function uploadReceipt(file: File) {
  if (file.size > MAX_RECEIPT) throw new Error("El comprobante supera los 10 MB.");
  const safe = file.name.normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-80);
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}-${safe}`;
  const { error } = await createClient().storage.from("comprobantes").upload(path, file, { contentType: file.type });
  if (error) throw new Error("No se pudo subir el comprobante.");
  return { path, name: file.name.slice(0, 255) };
}

type Lookups = { accounts: Account[]; categories: Category[]; parties: Party[]; investments: Investment[] };

export function MovementForm({ movement, lookups, today }: { movement?: Movement; lookups: Lookups; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMovement, {});
  const [type, setType] = useState<MovementType>(movement?.type ?? "gasto_operativo");
  const [direction, setDirection] = useState<Direction>(movement?.direction ?? "salida");
  const [accountId, setAccountId] = useState(movement?.account_id ?? "");
  const [currency, setCurrency] = useState<Currency>(movement?.currency ?? "ARS");
  const [settled, setSettled] = useState(movement ? movement.status !== "pendiente" : true);
  const [date, setDate] = useState(movement?.occurred_on ?? today);
  const [period, setPeriod] = useState(movement?.period.slice(0, 7) ?? today.slice(0, 7));
  const [periodTouched, setPeriodTouched] = useState(!!movement);
  const [upload, setUpload] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const [, startUpload] = useTransition();

  const account = lookups.accounts.find((a) => a.id === accountId);
  const effCurrency = account?.currency ?? currency;
  const fixed = FIXED_DIRECTION[type];
  const effDirection = fixed ?? direction;
  const cats = lookups.categories.filter((c) => c.type === type && (c.is_active || c.id === movement?.category_id));
  const parties = lookups.parties.filter((p) => p.kind === "ambos" || p.kind === (effDirection === "entrada" ? "cliente" : "proveedor"));
  const settledLabel = effDirection === "entrada" ? "Ya se cobró" : "Ya se pagó";

  async function submit(fd: FormData) {
    const file = fd.get("receipt") as File | null;
    fd.delete("receipt");
    if (file && file.size > 0) {
      setUpload({ busy: true });
      try {
        const r = await uploadReceipt(file);
        fd.set("receipt_path", r.path);
        fd.set("receipt_name", r.name);
        setUpload({ busy: false });
      } catch (e) {
        setUpload({ busy: false, error: (e as Error).message });
        return;
      }
    }
    startUpload(() => action(fd));
  }

  return (
    <form action={submit} className="space-y-5">
      <input type="hidden" name="id" value={movement?.id ?? ""} />
      <input type="hidden" name="currency" value={effCurrency} />
      <input type="hidden" name="receipt_path" value={movement?.receipt_path ?? ""} />
      <input type="hidden" name="receipt_name" value={movement?.receipt_name ?? ""} />

      <section className="space-y-4 rounded-xl border border-line bg-panel p-4">
        <div className="flex flex-wrap gap-1.5">
          {MOVEMENT_TYPES.map((t) => (
            <label key={t} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${type === t ? "border-brand bg-brand/15 font-medium text-brand" : "border-line text-fg-soft"}`}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
              {TYPE_LABEL[t]}
            </label>
          ))}
        </div>
        {!fixed && (
          <div className="flex gap-4 text-sm">
            {(["salida", "entrada"] as Direction[]).map((d) => (
              <label key={d} className="flex items-center gap-2">
                <input type="radio" name="direction" value={d} checked={direction === d} onChange={() => setDirection(d)} className="accent-[var(--brand)]" />
                {DIRECTION_HINT[type]?.[d] ?? d}
              </label>
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Descripción *" className="sm:col-span-2"><input name="description" required maxLength={300} defaultValue={movement?.description} className={field} /></Field>
          <Field label="Categoría">
            <select name="category_id" defaultValue={movement?.category_id ?? ""} key={type} className={field}>
              <option value="">Sin categoría</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label={effDirection === "entrada" ? "Cliente" : "Proveedor"}>
            <select name="party_id" defaultValue={movement?.party_id ?? ""} className={field}>
              <option value="">—</option>
              {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Fecha *">
            <input name="occurred_on" type="date" required value={date}
              onChange={(e) => { setDate(e.target.value); if (!periodTouched && e.target.value) setPeriod(e.target.value.slice(0, 7)); }} className={field} />
          </Field>
          <Field label="Período al que corresponde *">
            <input name="period" type="month" required value={period} onChange={(e) => { setPeriod(e.target.value); setPeriodTouched(true); }} className={field} />
          </Field>
          <Field label={`Importe (${effCurrency}) *`}>
            <input name="amount" required inputMode="decimal" placeholder="0" defaultValue={movement?.amount ?? ""} className={`${field} tabular-nums`} />
          </Field>
          {account ? (
            <Field label="Moneda"><input disabled value={`${effCurrency} (de la cuenta)`} className={field} /></Field>
          ) : (
            <Field label="Moneda">
              <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={field}>
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          )}
          {effCurrency === "USD" && (
            <Field label="Tipo de cambio (ARS por USD) *">
              <input name="fx_rate" required inputMode="decimal" placeholder="Ej.: 1200" defaultValue={movement?.fx_rate ?? ""} className={`${field} tabular-nums`} />
            </Field>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-panel p-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="settled" checked={settled} onChange={(e) => setSettled(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          {settledLabel}
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={settled ? "Cuenta *" : "Cuenta (opcional)"}>
            <select name="account_id" value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
              <option value="">—</option>
              {lookups.accounts.filter((a) => a.is_active || a.id === movement?.account_id).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
            </select>
          </Field>
          <Field label="Medio de pago">
            <select name="payment_method" defaultValue={movement?.payment_method ?? ""} className={field}>
              <option value="">—</option>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}
            </select>
          </Field>
          {settled ? (
            <Field label={effDirection === "entrada" ? "Fecha de cobro *" : "Fecha de pago *"}>
              <input name="paid_on" type="date" required defaultValue={movement?.paid_on ?? date} key={`p-${settled}`} className={field} />
            </Field>
          ) : (
            <Field label="Vence">
              <input name="due_date" type="date" defaultValue={movement?.due_date ?? ""} className={field} />
            </Field>
          )}
          <Field label="Comprobante (PDF o foto, hasta 10 MB)">
            <input name="receipt" type="file" accept={RECEIPT_TYPES} className="block w-full text-sm text-fg-soft file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-fg" />
            {movement?.receipt_name && <span className="text-xs text-fg-soft">Actual: {movement.receipt_name} (subí otro para reemplazarlo)</span>}
          </Field>
        </div>
        {lookups.investments.length > 0 && (
          <Field label="Atribuir a una inversión (para medir su recupero)">
            <select name="investment_id" defaultValue={movement?.investment_id ?? ""} className={`${field} sm:max-w-sm`}>
              <option value="">No</option>
              {lookups.investments.filter((i) => i.status === "activa" || i.id === movement?.investment_id).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
        )}
        {account?.kind === "tarjeta_credito" && (
          <p className="text-xs text-fg-soft">Con tarjeta: el gasto cuenta en su período, pero la caja baja recién cuando registres el pago del resumen en Transferencias.</p>
        )}
        <Field label="Notas"><textarea name="notes" rows={2} maxLength={2000} defaultValue={movement?.notes ?? ""} className={field} /></Field>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || upload.busy} className={primaryButton}>
          {upload.busy ? "Subiendo comprobante…" : pending ? "Guardando…" : movement ? "Guardar cambios" : "Registrar movimiento"}
        </button>
        {upload.error ? <p className="text-sm text-danger">{upload.error}</p> : <FormMessage state={state} />}
      </div>
    </form>
  );
}

export function SettleButton({ id, accounts, today, label, defaultAccount }: { id: string; accounts: Account[]; today: string; label: string; defaultAccount?: string | null }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [acc, setAcc] = useState(defaultAccount ?? accounts[0]?.id ?? "");
  const [date, setDate] = useState(today);
  if (!open) return <button onClick={() => setOpen(true)} className="rounded-md border border-line px-2 py-1 text-xs hover:border-brand">{label}</button>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      <select value={acc} onChange={(e) => setAcc(e.target.value)} className="rounded-md border border-line bg-bg px-2 py-1 text-xs">
        {accounts.filter((a) => a.is_active).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-md border border-line bg-bg px-2 py-1 text-xs" />
      <button disabled={pending} onClick={() => start(async () => { try { await settleMovement({ id, account_id: acc, paid_on: date }); setOpen(false); } catch (e) { setError((e as Error).message); } })}
        className="rounded-md bg-brand px-2 py-1 text-xs font-medium text-brand-fg">OK</button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}

export function TrashMovementButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => { if (confirm("¿Eliminar este movimiento? Queda 30 días en la papelera.")) start(() => trashMovement(id)); }}
      className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-fg-soft hover:text-danger"><Trash2 className="size-4" /> Eliminar</button>
  );
}

export function ReceiptLink({ id, name }: { id: string; name: string }) {
  return (
    <a href={`/finanzas/comprobante/${id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-brand">
      <Paperclip className="size-3.5" /> {name}
    </a>
  );
}

export function TransferForm({ accounts, today }: { accounts: Account[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTransfer, {});
  const active = accounts.filter((a) => a.is_active);
  const [from, setFrom] = useState(active[0]?.id ?? "");
  const [to, setTo] = useState(active.find((a) => a.kind === "tarjeta_credito")?.id ?? active[1]?.id ?? "");
  const cur = (id: string) => accounts.find((a) => a.id === id)?.currency;
  const mixed = cur(from) !== cur(to);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Fecha *"><input name="occurred_on" type="date" required defaultValue={today} className={field} /></Field>
      <Field label="Desde *">
        <select name="from_account_id" value={from} onChange={(e) => setFrom(e.target.value)} className={field}>
          {active.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </Field>
      <Field label="Hacia *">
        <select name="to_account_id" value={to} onChange={(e) => setTo(e.target.value)} className={field}>
          {active.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </Field>
      <Field label={`Sale (${cur(from) ?? ""}) *`}><input name="amount_from" required inputMode="decimal" className={`${field} tabular-nums`} /></Field>
      {mixed && <Field label={`Llega (${cur(to) ?? ""}) *`}><input name="amount_to" required inputMode="decimal" className={`${field} tabular-nums`} /></Field>}
      <Field label="Descripción" className={mixed ? "" : "lg:col-span-2"}><input name="description" maxLength={300} placeholder="Ej.: pago resumen de tarjeta, compra de USD" className={field} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : "Registrar transferencia"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TrashTransferButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button aria-label="Eliminar transferencia" disabled={pending} onClick={() => { if (confirm("¿Eliminar esta transferencia?")) start(() => trashTransfer(id)); }}
      className="rounded-md p-1 text-fg-soft hover:text-danger"><Trash2 className="size-4" /></button>
  );
}

export function AccountForm({ account, today, onDone }: { account?: Account; today: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveAccount, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { if (!account) ref.current?.reset(); onDone?.(); } }, [state, account, onDone]);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <input type="hidden" name="id" value={account?.id ?? ""} />
      <Field label="Nombre *"><input name="name" required maxLength={80} defaultValue={account?.name} className={field} /></Field>
      <Field label="Tipo">
        <select name="kind" defaultValue={account?.kind ?? "billetera"} className={field}>
          {ACCOUNT_KINDS.map((k) => <option key={k} value={k}>{ACCOUNT_KIND_LABEL[k]}</option>)}
        </select>
      </Field>
      <Field label="Moneda">
        <select name="currency" defaultValue={account?.currency ?? "ARS"} className={field}>
          {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Saldo inicial"><input name="opening_balance" inputMode="decimal" defaultValue={account?.opening_balance ?? 0} className={`${field} tabular-nums`} /></Field>
      <Field label="Al día"><input name="opening_date" type="date" defaultValue={account?.opening_date ?? today} className={field} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-5">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : account ? "Guardar" : "Crear cuenta"}</button>
        {state.error && <FormMessage state={state} />}
      </div>
    </form>
  );
}

export function AccountEditButton({ account, today }: { account: Account; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-md px-2 py-1 text-xs text-brand">Editar</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-3xl rounded-xl border border-line bg-panel p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 font-semibold">Editar cuenta</h3>
            <AccountForm account={account} today={today} onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

export function CategoryForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategory, {});
  const [type, setType] = useState<MovementType>("gasto_operativo");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const isCost = type === "costo_directo" || type === "gasto_operativo";
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-end gap-2">
      <Field label="Nueva categoría"><input name="name" required maxLength={80} className={field} /></Field>
      <Field label="Tipo">
        <select name="type" value={type} onChange={(e) => setType(e.target.value as MovementType)} className={field}>
          {MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
      </Field>
      {isCost && (
        <Field label="Costo">
          <select name="cost_behavior" defaultValue={type === "costo_directo" ? "variable" : "fijo"} key={type} className={field}>
            {COST_BEHAVIORS.map((b) => <option key={b} value={b}>{b === "fijo" ? "Fijo" : "Variable"}</option>)}
          </select>
        </Field>
      )}
      <button disabled={pending} className={primaryButton}>Agregar</button>
      {state.error && <FormMessage state={state} />}
    </form>
  );
}

export function CategoryControls({ category }: { category: Category }) {
  const [pending, start] = useTransition();
  const isCost = category.type === "costo_directo" || category.type === "gasto_operativo";
  return (
    <span className={`flex items-center gap-2 ${pending ? "opacity-60" : ""}`}>
      {isCost && (
        <select value={category.cost_behavior ?? ""} aria-label="Fijo o variable"
          onChange={(e) => start(() => updateCategory({ id: category.id, cost_behavior: e.target.value as "fijo" | "variable" }))}
          className="rounded-md border border-line bg-bg px-2 py-1 text-xs">
          <option value="fijo">Fijo</option>
          <option value="variable">Variable</option>
        </select>
      )}
      <button onClick={() => start(() => updateCategory({ id: category.id, is_active: !category.is_active }))}
        className="rounded-md px-2 py-1 text-xs text-fg-soft hover:text-fg">{category.is_active ? "Desactivar" : "Activar"}</button>
    </span>
  );
}

export function PartyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveParty, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-end gap-2">
      <Field label="Nombre *"><input name="name" required maxLength={160} className={field} /></Field>
      <Field label="Tipo">
        <select name="kind" defaultValue="proveedor" className={field}>
          {PARTY_KINDS.map((k) => <option key={k} value={k}>{PARTY_KIND_LABEL[k]}</option>)}
        </select>
      </Field>
      <Field label="CUIT"><input name="tax_id" maxLength={20} className={field} /></Field>
      <button disabled={pending} className={primaryButton}>Agregar</button>
      {state.error && <FormMessage state={state} />}
    </form>
  );
}

export function ImportGymButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(() => createPartyFromGym(id))}
      className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand">{pending ? "Agregando…" : `+ ${name}`}</button>
  );
}

export function InvestmentForm({ investment, today }: { investment?: Investment; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveInvestment, {});
  return (
    <form action={action} className="grid gap-4 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-3">
      <input type="hidden" name="id" value={investment?.id ?? ""} />
      <Field label="Nombre *"><input name="name" required maxLength={120} placeholder="Ej.: Desarrollo app v2" defaultValue={investment?.name} className={field} /></Field>
      <Field label="Fecha de inicio *"><input name="started_on" type="date" required defaultValue={investment?.started_on ?? today} className={field} /></Field>
      <Field label="Estado">
        <select name="status" defaultValue={investment?.status ?? "activa"} className={field}>
          <option value="activa">Activa</option><option value="cerrada">Cerrada</option>
        </select>
      </Field>
      <Field label="Tasa de descuento anual (%)"><input name="discount_rate" inputMode="decimal" placeholder="Ej.: 40" defaultValue={investment?.discount_rate ?? ""} className={field} /></Field>
      <Field label="Valor residual estimado (ARS)"><input name="residual_value" inputMode="decimal" placeholder="Opcional" defaultValue={investment?.residual_value ?? ""} className={field} /></Field>
      <Field label="Fecha del valor residual"><input name="residual_on" type="date" defaultValue={investment?.residual_on ?? ""} className={field} /></Field>
      <Field label="Descripción" className="sm:col-span-2 lg:col-span-3"><textarea name="description" rows={2} maxLength={2000} defaultValue={investment?.description ?? ""} className={field} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : investment ? "Guardar" : "Crear inversión"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TrashInvestmentButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => { if (confirm(`¿Eliminar «${name}»? Los movimientos quedan, pero sin inversión asignada.`)) start(() => trashInvestment(id)); }}
      className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-fg-soft hover:text-danger"><Trash2 className="size-4" /> Eliminar</button>
  );
}

export type BudgetLine = { id: string; name: string; type: MovementType; budget: number | null; actual: number; alert: "excedido" | "bajo" | null };

export function BudgetForm({ period, lines, children }: { period: string; lines: BudgetLine[]; children?: React.ReactNode }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBudget, {});
  const fmt = (n: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
  const groups = MOVEMENT_TYPES.filter((t) => lines.some((l) => l.type === t));
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="period" value={period} />
      {groups.map((t) => (
        <div key={t} className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-muted text-left text-fg-soft">
              <tr>
                <th className="px-3 py-2 font-medium">{TYPE_LABEL[t]}</th>
                <th className="w-40 px-3 py-2 font-medium">Presupuesto</th>
                <th className="px-3 py-2 text-right font-medium">Real</th>
                <th className="px-3 py-2 text-right font-medium">Desvío</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lines.filter((l) => l.type === t).map((l) => {
                const dev = l.budget != null ? l.actual - l.budget : null;
                return (
                  <tr key={l.id}>
                    <td className="px-3 py-1.5">{l.name}</td>
                    <td className="px-3 py-1.5">
                      <input name={`b_${l.id}`} inputMode="decimal" defaultValue={l.budget ?? ""} placeholder="—"
                        className="w-full rounded-md border border-line bg-bg px-2 py-1 text-right tabular-nums outline-none focus:border-brand" />
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{fmt(l.actual)}</td>
                    <td className={`px-3 py-1.5 text-right tabular-nums ${l.alert ? "font-medium text-danger" : "text-fg-soft"}`}>
                      {dev == null ? "—" : `${dev > 0 ? "+" : ""}${fmt(dev)}`}
                      {l.budget ? ` (${dev! > 0 ? "+" : ""}${Math.round((dev! / l.budget) * 100)}%)` : ""}
                      {l.alert && <span className="ml-1">⚠</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : "Guardar presupuesto"}</button>
        {children}
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function CopyBudgetButton({ period, previous }: { period: string; previous: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => copyBudgetFromPrevious(period, previous))}
      className="rounded-lg border border-line px-3 py-2 text-sm">{pending ? "Copiando…" : "Copiar del mes anterior"}</button>
  );
}
