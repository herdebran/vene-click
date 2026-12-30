"use client";

import { useEffect, useState } from "react";
import { Check, History, Pencil, Plus, Power, Trash2, Wallet, X } from "lucide-react";
import { fmtMoney } from "@/lib/finance";

export type MoneyAccount = {
  id: number; name: string; description: string | null; currency: string;
  isActive: boolean; balance: string; movementCount: number;
};
type Category = { id: number; name: string };
type Movement = {
  id: number; direction: string; amount: string; balance: string; occurredAt: string; comment: string | null;
  source: string; categoryName: string | null; creditId: number | null;
  paymentBatchId: string | null; createdByName: string;
};

export function AccountSelect({ accounts, currency, value, onChange, label }: {
  accounts: MoneyAccount[]; currency: string; value: string; onChange: (value: string) => void; label: string;
}) {
  const available = accounts.filter((account) => account.isActive && account.currency === currency);
  return <div>
    <label className="lbl" htmlFor="operating-account">{label} ({currency})</label>
    <select id="operating-account" className="input" required value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Seleccioná una cuenta</option>
      {available.map((account) => <option key={account.id} value={account.id}>{account.name} · {fmtMoney(account.balance, currency)}</option>)}
    </select>
    {!available.length && <p className="mt-1 text-sm text-rose-700" role="alert">No hay cuentas activas en {currency}.</p>}
  </div>;
}

function AccountDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-label={title} className="modal-panel !rounded-lg" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <button type="button" title="Cerrar" aria-label="Cerrar" className="btn-ghost !p-2" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="p-5">{children}</div>
    </section>
  </div>;
}

async function request(path: string, method: string, body?: unknown) {
  const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "No se pudo completar la operación");
  return result;
}

export default function AccountsView({ accounts, onChanged }: { accounts: MoneyAccount[]; onChanged: () => Promise<void> }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState("activas");
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<MoneyAccount | "new" | null>(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [historyBalances, setHistoryBalances] = useState<{ accountId: number; balance: string; openingBalance: string; closingBalance: string } | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const selected = accounts.find((account) => account.id === selectedId);
  const visible = accounts.filter((account) => (filter === "todas" || account.isActive === (filter === "activas")) && `${account.name} ${account.currency}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    const params = new URLSearchParams({ accountId: String(selectedId), from, to });
    request(`/api/account-movements?${params}`, "GET")
      .then((result) => { if (!cancelled) { setMovements(result.movements); setHistoryBalances({ accountId: selectedId, balance: result.balance, openingBalance: result.openingBalance, closingBalance: result.closingBalance }); } })
      .catch((failure) => { if (!cancelled) setError(failure.message); })
      .finally(() => { if (!cancelled) setHistoryLoading(false); });
    return () => { cancelled = true; };
  }, [selectedId, revision, from, to]);

  function changeDates(nextFrom: string, nextTo: string) {
    setFrom(nextFrom); setTo(nextTo); setMovements([]); setHistoryBalances(null); setError("");
    setHistoryLoading(true);
  }

  async function mutate(path: string, method: string, body: unknown) {
    setError(""); setSuccess(""); setBusy(true);
    try {
      await request(path, method, body);
      await onChanged();
      setSuccess("Cuenta actualizada");
      if (method === "DELETE") setSelectedId(null);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Error actualizando cuenta"); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><Wallet size={22} className="text-teal-700" /><h2 className="font-display text-xl font-bold">Cuentas</h2></div>
      <button className="btn-primary" onClick={() => setEditor("new")}><Plus size={16} /> Nueva cuenta</button>
    </div>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {success && <p role="status" className="text-sm text-teal-700">{success}</p>}
    <div className="flex flex-wrap gap-3">
      <input aria-label="Buscar cuenta" className="input !w-auto min-w-0 flex-1" placeholder="Buscar cuenta o moneda" value={query} onChange={(event) => setQuery(event.target.value)} />
      <select aria-label="Estado de las cuentas" className="input !w-auto" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="activas">Activas</option><option value="inactivas">Inactivas</option><option value="todas">Todas</option></select>
    </div>
    <div className="overflow-x-auto border-y border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Cuenta</th><th className="p-3">Moneda</th><th className="p-3 text-right">Saldo</th><th className="p-3">Estado</th><th className="p-3 text-right">Acciones</th></tr></thead>
        <tbody>{visible.map((account) => <tr key={account.id} className={`border-t border-slate-100 ${selectedId === account.id ? "bg-teal-50" : ""}`}>
          <td className="p-3"><button className="text-left font-bold text-teal-800 hover:underline" onClick={() => { setSelectedId(account.id); setMovements([]); setHistoryBalances(null); setError(""); setHistoryLoading(true); setRevision((value) => value + 1); }}>{account.name}</button><p className="max-w-64 break-words text-xs text-slate-500">{account.description}</p></td>
          <td className="p-3">{account.currency}</td><td className={`whitespace-nowrap p-3 text-right font-bold tabular-nums ${Number(account.balance) < 0 ? "text-rose-700" : "text-slate-900"}`}>{fmtMoney(account.balance, account.currency)}</td>
          <td className="p-3"><span className={`badge ${account.isActive ? "badge-green" : "badge-slate"}`}>{account.isActive ? "Activa" : "Inactiva"}</span></td>
          <td className="p-3"><div className="flex justify-end gap-1">
            <button title="Ver movimientos" aria-label={`Ver movimientos de ${account.name}`} className="btn-ghost !p-2" onClick={() => { setSelectedId(account.id); setMovements([]); setHistoryBalances(null); setError(""); setHistoryLoading(true); setRevision((value) => value + 1); }}><History size={16} /></button>
            <button title="Editar cuenta" aria-label={`Editar ${account.name}`} className="btn-ghost !p-2" onClick={() => setEditor(account)}><Pencil size={16} /></button>
            <button disabled={busy} title={account.isActive ? "Desactivar cuenta" : "Activar cuenta"} aria-label={`${account.isActive ? "Desactivar" : "Activar"} ${account.name}`} className="btn-ghost !p-2" onClick={() => { if (window.confirm(`${account.isActive ? "Desactivar" : "Activar"} la cuenta ${account.name}?`)) void mutate("/api/accounts", "PUT", { ...account, isActive: !account.isActive }); }}><Power size={16} /></button>
            <button disabled={busy || Number(account.movementCount) > 0} title={Number(account.movementCount) > 0 ? "Cuenta con movimientos: solo se puede desactivar" : "Eliminar cuenta"} aria-label={`Eliminar ${account.name}`} className="btn-ghost !p-2 text-rose-700 disabled:opacity-30" onClick={() => { if (window.confirm(`Eliminar la cuenta ${account.name}?`)) void mutate("/api/accounts", "DELETE", { id: account.id }); }}><Trash2 size={16} /></button>
          </div></td>
        </tr>)}</tbody>
      </table>
      {!visible.length && <p className="p-6 text-center text-sm text-slate-500">Sin cuentas {filter === "todas" ? "" : filter}.</p>}
    </div>
    {selected && <section className="space-y-4 border-t border-slate-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-display text-lg font-bold">{selected.name}</h3><p className="text-sm text-slate-500">Saldo actual: <strong className={Number(selected.balance) < 0 ? "text-rose-700" : "text-slate-900"}>{fmtMoney(historyBalances?.accountId === selected.id ? historyBalances.balance : selected.balance, selected.currency)}</strong></p></div><button disabled={!selected.isActive} className="btn-primary disabled:opacity-40" onClick={() => setMovementOpen(true)}><Plus size={16} /> Nuevo movimiento</button></div>
      <div className="flex flex-wrap items-end gap-3">
        <div><label htmlFor="history-from" className="lbl">Desde</label><input id="history-from" type="date" className="input !w-auto" value={from} max={to || undefined} onChange={(event) => changeDates(event.target.value, to)} /></div>
        <div><label htmlFor="history-to" className="lbl">Hasta</label><input id="history-to" type="date" className="input !w-auto" value={to} min={from || undefined} onChange={(event) => changeDates(from, event.target.value)} /></div>
        <button type="button" className="btn-ghost" disabled={!from && !to} onClick={() => changeDates("", "")}><X size={16} /> Limpiar filtros</button>
      </div>
      {!historyLoading && historyBalances?.accountId === selected.id && <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600"><p>Saldo al inicio del período: <strong className="tabular-nums">{fmtMoney(historyBalances.openingBalance, selected.currency)}</strong></p><p>Saldo al cierre del período: <strong className="tabular-nums">{fmtMoney(historyBalances.closingBalance, selected.currency)}</strong></p></div>}
      <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Fecha</th><th className="p-3">Rubro / origen</th><th className="p-3">Comentario</th><th className="p-3">Asesor</th><th className="p-3 text-right">Ingreso</th><th className="p-3 text-right">Egreso</th><th className="p-3 text-right">Saldo</th></tr></thead>
        <tbody>{movements.map((movement) => <tr key={movement.id} className="border-t border-slate-100"><td className="whitespace-nowrap p-3">{movement.occurredAt.slice(0, 10)}</td><td className="p-3">{movement.categoryName || (movement.source === "desembolso" ? `Desembolso crédito #${movement.creditId}` : "Cobro de cuotas")}{movement.paymentBatchId && <p className="text-xs text-slate-500">Operación {movement.paymentBatchId.slice(0, 8)}</p>}</td><td className="max-w-64 break-words p-3">{movement.comment || "-"}</td><td className="p-3">{movement.createdByName}</td><td className="whitespace-nowrap p-3 text-right tabular-nums text-teal-700">{movement.direction === "ingreso" ? fmtMoney(movement.amount, selected.currency) : "-"}</td><td className="whitespace-nowrap p-3 text-right tabular-nums text-rose-700">{movement.direction === "egreso" ? fmtMoney(movement.amount, selected.currency) : "-"}</td><td className={`whitespace-nowrap p-3 text-right font-bold tabular-nums ${Number(movement.balance) < 0 ? "text-rose-700" : "text-slate-900"}`}>{fmtMoney(movement.balance, selected.currency)}</td></tr>)}</tbody>
      </table>{historyLoading ? <p role="status" className="p-5 text-sm text-slate-500">Cargando movimientos...</p> : !movements.length && <p className="p-5 text-sm text-slate-500">Sin movimientos.</p>}</div>
    </section>}
    {editor && <AccountEditor key={editor === "new" ? "new" : editor.id} account={editor} onClose={() => setEditor(null)} onSaved={async () => { await onChanged(); setEditor(null); setSuccess("Cuenta guardada"); }} />}
    {movementOpen && selected && <MovementEditor account={selected} onClose={() => setMovementOpen(false)} onSaved={async () => { await onChanged(); setMovementOpen(false); setMovements([]); setHistoryBalances(null); setHistoryLoading(true); setRevision((value) => value + 1); setSuccess("Movimiento registrado"); }} />}
  </div>;
}

function AccountEditor({ account, onClose, onSaved }: { account: MoneyAccount | "new"; onClose: () => void; onSaved: () => Promise<void> }) {
  const existing = account === "new" ? null : account;
  const [name, setName] = useState(existing?.name || "");
  const [description, setDescription] = useState(existing?.description || "");
  const [currency, setCurrency] = useState(existing?.currency || "USD");
  const [active, setActive] = useState(existing?.isActive ?? true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <AccountDialog title={existing ? "Editar cuenta" : "Nueva cuenta"} onClose={onClose}>
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true); setError("");
      try { await request("/api/accounts", existing ? "PUT" : "POST", { id: existing?.id, name, description, currency, isActive: active }); await onSaved(); }
      catch (failure) { setError(failure instanceof Error ? failure.message : "Error guardando cuenta"); }
      finally { setBusy(false); }
    }}>
      <div><label htmlFor="account-name" className="lbl">Nombre</label><input id="account-name" autoFocus className="input" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></div>
      <div><label htmlFor="account-currency" className="lbl">Moneda</label><select id="account-currency" className="input" disabled={!!existing} value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="USD">USD</option><option value="VES">VES</option><option value="ARS">ARS</option></select></div>
      <div><label htmlFor="account-description" className="lbl">Descripción (opcional)</label><textarea id="account-description" className="input" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
      {existing && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Cuenta activa</label>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2"><button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button><button disabled={busy} className="btn-primary flex-1 disabled:opacity-50"><Check size={16} /> {busy ? "Guardando..." : "Guardar"}</button></div>
    </form>
  </AccountDialog>;
}

function MovementEditor({ account, onClose, onSaved }: { account: MoneyAccount; onClose: () => void; onSaved: () => Promise<void> }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [direction, setDirection] = useState("ingreso");
  const [date, setDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [amount, setAmount] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    request("/api/movement-categories", "GET").then((result) => { if (!cancelled) setCategories(result.categories); })
      .catch((failure) => { if (!cancelled) setError(failure.message); });
    return () => { cancelled = true; };
  }, []);
  return <AccountDialog title={`Movimiento · ${account.name}`} onClose={onClose}>
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true); setError("");
      try { await request("/api/account-movements", "POST", { accountId: account.id, categoryId, direction, date, amount, comment }); await onSaved(); }
      catch (failure) { setError(failure instanceof Error ? failure.message : "Error registrando movimiento"); }
      finally { setBusy(false); }
    }}>
      <fieldset className="flex gap-4 text-sm"><legend className="lbl">Tipo de movimiento</legend>{["ingreso", "egreso"].map((value) => <label key={value} className="flex items-center gap-2"><input type="radio" name="direction" checked={direction === value} onChange={() => setDirection(value)} />{value === "ingreso" ? "Ingreso" : "Egreso"}</label>)}</fieldset>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label htmlFor="movement-date" className="lbl">Fecha</label><input id="movement-date" className="input" type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></div><div><label htmlFor="movement-amount" className="lbl">Monto ({account.currency})</label><input id="movement-amount" className="input" type="number" min="0.01" max="999999999999.99" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></div></div>
      <div><label htmlFor="movement-category" className="lbl">Rubro</label><div className="flex gap-2"><select id="movement-category" className="input min-w-0 flex-1" required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">Seleccioná un rubro</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><button type="button" title="Agregar rubro" aria-label="Agregar rubro" className="btn-ghost !p-3" onClick={() => setCategoryOpen(!categoryOpen)}><Plus size={18} /></button></div></div>
      {categoryOpen && <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><label htmlFor="new-category" className="lbl">Nuevo rubro</label><input id="new-category" className="input" maxLength={120} value={newCategory} onChange={(event) => setNewCategory(event.target.value)} /></div><button type="button" title="Guardar rubro" aria-label="Guardar rubro" disabled={categoryBusy || !newCategory.trim()} className="btn-primary !p-3 disabled:opacity-50" onClick={async () => {
        setCategoryBusy(true); setError("");
        try { const result = await request("/api/movement-categories", "POST", { name: newCategory }); setCategories((current) => [...current, result.category].sort((first, second) => first.name.localeCompare(second.name))); setCategoryId(String(result.category.id)); setCategoryOpen(false); setNewCategory(""); }
        catch (failure) { setError(failure instanceof Error ? failure.message : "Error guardando rubro"); }
        finally { setCategoryBusy(false); }
      }}><Check size={18} /></button></div>}
      <div><label htmlFor="movement-comment" className="lbl">Comentario (opcional)</label><textarea id="movement-comment" className="input" rows={2} value={comment} onChange={(event) => setComment(event.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2"><button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancelar</button><button disabled={busy || categoryBusy} className="btn-primary flex-1 disabled:opacity-50"><Check size={16} />{busy ? "Registrando..." : "Registrar"}</button></div>
    </form>
  </AccountDialog>;
}