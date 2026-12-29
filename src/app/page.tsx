"use client";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  LayoutDashboard, Landmark, Users, CreditCard, Receipt, Calculator, LogOut, Plus, Search,
  X, Check, AlertTriangle, Clock, DollarSign, TrendingUp, Wallet, FileText, ChevronRight,
  Trash2, Pencil, Eye, Banknote, CalendarDays, ShieldCheck, User, Sparkles, ArrowRight,
  CircleDollarSign, BadgeCheck, XCircle, Phone, Mail, MapPin, IdCard, Percent, CalendarClock,
  PiggyBank, History, Menu, Smartphone
} from "lucide-react";
import { fmtMoney, fmtDate, CURRENCIES, buildSchedule } from "@/lib/finance";
import AccountsView, { AccountSelect, type MoneyAccount } from "./accounts-view";

// ─── Tipos ───
type User = { id: number; email: string; fullName: string; role: string; dni: string | null };
type Product = { id?: number; creditLineId?: number; name: string; description: string | null; price: string; isActive?: boolean };
type Line = { id: number; name: string; productType: "cash" | "product"; products: Product[]; repaymentFrequency: "monthly" | "biweekly"; firstDueMinimumDays: number; description: string | null; currency: string; annualRate: string; monthlyRate: string; penaltyDailyRate: string; dueDay: number; graceDays: number; minAmount: string; maxAmount: string; minTerm: number; maxTerm: number; isActive: boolean };
type Client = { id: number; dni: string; firstName: string; lastName: string; email: string; phone: string; address: string | null; rif: string | null };
type Credit = { id: number; clientId: number; creditLineId: number; productId: number | null; productNameSnapshot: string | null; productPriceSnapshot: string | null; requestedAmount: string; approvedAmount: string | null; termMonths: number; status: string; currencySnapshot: string; annualRateSnapshot: string; monthlyRateSnapshot: string; penaltyDailySnapshot: string; dueDaySnapshot: number; repaymentFrequencySnapshot: "monthly" | "biweekly"; firstDueMinimumDaysSnapshot: number; graceDaysSnapshot: number; startDate: string | null; notes: string | null; client: Client | null; line: Line | null };
type Application = { id: number; applicantUserId: number | null; submittedByUserId: number | null; applicantEmail: string; dni: string; firstName: string; lastName: string; phone: string; address: string | null; rif: string | null; creditLineId: number; productId: number | null; productNameSnapshot: string | null; productPriceSnapshot: string | null; requestedAmount: string; requestedTerm: number; currencySnapshot: string; annualRateSnapshot: string; monthlyRateSnapshot: string; penaltyDailySnapshot: string; dueDaySnapshot: number; repaymentFrequencySnapshot: "monthly" | "biweekly"; firstDueMinimumDaysSnapshot: number; graceDaysSnapshot: number; minAmountSnapshot: string; maxAmountSnapshot: string; minTermSnapshot: number; maxTermSnapshot: number; status: "pendiente" | "aceptada" | "rechazada"; approvedProductId: number | null; approvedProductNameSnapshot: string | null; approvedProductPriceSnapshot: string | null; approvedAmount: string | null; approvedTerm: number | null; creditId: number | null; reviewNotes?: string | null; reviewedBy?: number | null; reviewedAt: string | null; notes: string | null; createdAt: string; updatedAt: string; line: Line | null };
type PaymentRecord = { id: number; paymentBatchId: string | null; amount: string; installmentApplied: string; penaltyApplied: string; penaltyForgiven: string; method: string; notes: string | null; createdBy: number | null; paidAt: string };
type Inst = { id: number; creditId: number; number: number; dueDate: string; principal: string; interest: string; total: string; penalty: string; paidAmount: string; basePaidAmount: string; penaltyPaidAmount: string; penaltyForgivenAmount: string; status: string; paidDate: string | null; credit: Credit | null; client: Client | null; daysOverdue: number; computedPenalty: number; baseBalance: number; totalBalance: number; effectiveStatus: string; paymentHistory: PaymentRecord[] };
type Stats = { totalCredits: number; active: number; pending: number; totalClients: number; totalLines: number; overdueCount: number; totalMora: number; collected: number; pendingTotal: number; byCurrency: Record<string, { count: number; amount: number }>; totalPayments: number };

type View = "dashboard" | "solicitudes" | "lineas" | "clientes" | "creditos" | "cuotas" | "simulador" | "cuentas";

const STATUS_BADGE: Record<string, string> = {
  pendiente: "badge-amber", aprobado: "badge-blue", activo: "badge-green", rechazado: "badge-red", cancelado: "badge-slate",
  pagada: "badge-green", vencida: "badge-red", parcial: "badge-amber",
};
const STATUS_LABEL: Record<string, string> = {
  pendiente: "Pendiente", aprobado: "Aprobado", activo: "Activo", rechazado: "Rechazado", cancelado: "Cancelado",
  pagada: "Pagada", vencida: "Vencida", parcial: "Parcial",
};
const APPLICATION_STATUS_LABEL: Record<Application["status"], string> = {
  pendiente: "Pendiente", aceptada: "Aceptada", rechazada: "Rechazada",
};

function Badge({ s }: { s: string }) {
  return <span className={`badge ${STATUS_BADGE[s] || "badge-slate"}`}>{STATUS_LABEL[s] || s}</span>;
}
function Empty({ icon: Icon, title, desc, action }: { icon: any; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <div className="card p-10 text-center animate-fade-up">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-600"><Icon size={30} /></div>
      <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
function Skeleton() {
  return <div className="space-y-4"><div className="skeleton h-28 w-full" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><div className="skeleton h-24" /><div className="skeleton h-24" /><div className="skeleton h-24" /><div className="skeleton h-24" /></div><div className="skeleton h-64 w-full" /></div>;
}
function Modal({ open, onClose, title, children, large }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; large?: boolean }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop animate-fade-in" onClick={onClose}>
      <div className={`modal-panel ${large ? "modal-panel-lg" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
          <h3 className="font-display text-base font-bold text-slate-900 sm:text-lg">{title}</h3>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"><X size={18} /></button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

// ─── App principal ───
export default function Home() {
  // 1. TODOS LOS ESTADOS
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState<View>("dashboard");
  const [lines, setLines] = useState<Line[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [insts, setInsts] = useState<Inst[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [lineModal, setLineModal] = useState<Line | null | "new" | null>(null);
  const [clientModal, setClientModal] = useState<Client | null | "new" | null>(null);
  const [applicationModal, setApplicationModal] = useState(false);
  const [reviewApplication, setReviewApplication] = useState<Application | null>(null);
  const [detailCredit, setDetailCredit] = useState<Credit | null>(null);
  const [payInst, setPayInst] = useState<Inst | null>(null);
  const [creditFilter, setCreditFilter] = useState("todos");
  const [applicationFilter, setApplicationFilter] = useState("todas");
  const [instFilter, setInstFilter] = useState("todas");

  // 2. DERIVADOS Y HELPERS
  const isAsesor = user?.role === "asesor";
  const showToast = (msg: string, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3500); };

  // 3. CALLBACKS Y EFECTOS
  const loadAccounts = useCallback(async () => {
    const response = await fetch("/api/accounts");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Error cargando cuentas");
    setAccounts(result.accounts || []);
  }, []);

  useEffect(() => {
    if (user?.role !== "asesor") return;
    let cancelled = false;
    fetch("/api/accounts").then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Error cargando cuentas");
      if (!cancelled) setAccounts(result.accounts || []);
    }).catch(() => { if (!cancelled) showToast("Error cargando cuentas", false); });
    return () => { cancelled = true; };
  }, [user?.role]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [l, c, appResponse, cr, ins, d] = await Promise.all([
        fetch("/api/credit-lines").then((r) => r.json()),
        fetch("/api/clients").then((r) => r.json()),
        fetch("/api/credit-applications").then((r) => r.json()),
        fetch("/api/credits").then((r) => r.json()),
        fetch("/api/installments").then((r) => r.json()),
        fetch("/api/dashboard").then((r) => r.json()),
      ]);
      setLines(l.lines || []); setClients(c.clients || []); setApplications(appResponse.applications || []); setCredits(cr.credits || []);
      setInsts(ins.installments || []); setStats(d.stats || null);
    } catch { showToast("Error cargando datos", false); }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then(async (d) => {
      setUser(d.user);
      if (d.user) await loadAll();
      setAuthLoading(false);
    }).catch(() => setAuthLoading(false));
  }, [loadAll]);

  const logout = async () => { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); setAccounts([]); setView("dashboard"); };

  const registerPayment = async (inst: Inst, amount: number, method: string, penaltyForgiven: number, notes: string, accountId: number) => {
    const r = await fetch("/api/installments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ installmentId: inst.id, amount, method, penaltyForgiven, notes, accountId }) });
    if (r.ok) { showToast("Pago y asignaciones registrados correctamente"); setPayInst(null); loadAll(); void loadAccounts().catch(() => showToast("Error actualizando cuentas", false)); }
    else { const result = await r.json().catch(() => ({})); showToast(result.error || "No se pudo registrar el pago", false); }
  };

  // 4. MEMOS (¡DEBEN IR ANTES DE CUALQUIER RETURN!)
  const filteredCredits = useMemo(() => {
    let arr = credits;
    if (creditFilter !== "todos") arr = arr.filter((c) => c.status === creditFilter);
    if (search) { const q = search.toLowerCase(); arr = arr.filter((c) => (c.client?.firstName + " " + c.client?.lastName + " " + c.client?.dni).toLowerCase().includes(q)); }
    return arr;
  }, [credits, creditFilter, search]);

  const filteredApplications = useMemo(() => {
    let arr = applications;
    if (applicationFilter !== "todas") arr = arr.filter((application) => application.status === applicationFilter);
    if (search) {
      const query = search.toLowerCase();
      arr = arr.filter((application) => `${application.firstName} ${application.lastName} ${application.dni} ${application.applicantEmail}`.toLowerCase().includes(query));
    }
    return arr;
  }, [applications, applicationFilter, search]);

  const filteredInsts = useMemo(() => {
    let arr = insts;
    if (instFilter === "vencidas") arr = arr.filter((i) => i.effectiveStatus === "vencida");
    if (instFilter === "pendientes") arr = arr.filter((i) => i.effectiveStatus === "pendiente" || i.effectiveStatus === "parcial");
    if (instFilter === "pagadas") arr = arr.filter((i) => i.effectiveStatus === "pagada");
    if (search) { const q = search.toLowerCase(); arr = arr.filter((i) => ((i.client?.firstName || "") + " " + (i.client?.lastName || "")).toLowerCase().includes(q)); }
    return arr;
  }, [insts, instFilter, search]);

  const filteredClients = useMemo(() => {
    if (!search) return clients;
    const q = search.toLowerCase();
    return clients.filter((c) => (c.firstName + " " + c.lastName + " " + c.dni + " " + c.email).toLowerCase().includes(q));
  }, [clients, search]);

  const navItems: { id: View; label: string; icon: any; asesorOnly?: boolean }[] = [
    { id: "dashboard" as View, label: "Panel", icon: LayoutDashboard },
    { id: "solicitudes" as View, label: "Solicitudes", icon: FileText },
    { id: "creditos" as View, label: "Créditos", icon: CreditCard },
    { id: "cuotas" as View, label: "Cuotas y Mora", icon: Receipt },
    { id: "simulador" as View, label: "Simulador", icon: Calculator },
    { id: "lineas" as View, label: "Líneas", icon: Landmark, asesorOnly: true },
    { id: "clientes" as View, label: "Clientes", icon: Users, asesorOnly: true },
    { id: "cuentas" as View, label: "Cuentas", icon: Wallet, asesorOnly: true },
  ].filter((n) => !n.asesorOnly || isAsesor);

  // 5. RETURNS CONDICIONALES (Después de todos los hooks)
  if (authLoading) return <div className="flex min-h-screen items-center justify-center bg-slate-100"><div className="text-center"><div className="mx-auto mb-4 flex h-14 w-14 animate-pulse-soft items-center justify-center rounded-2xl bg-teal-700 text-white"><Landmark size={28} /></div><p className="text-sm font-semibold text-slate-500">Cargando CrediGest…</p></div></div>;
  if (!user) return <AuthScreen onLogin={(authenticatedUser) => { setUser(authenticatedUser); void loadAll(); }} />;

  // 6. RENDER PRINCIPAL
  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-[#0B1F3A] text-white lg:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500 text-white shadow-lg shadow-teal-500/30"><Landmark size={22} /></div>
          <div><p className="font-display text-lg font-extrabold leading-none">CrediGest</p><p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-slate-400">Gestión de créditos</p></div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {navItems.map((n) => (
            <button key={n.id} onClick={() => setView(n.id)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${view === n.id ? "bg-teal-500/15 text-teal-300 shadow-inner" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
              <n.icon size={19} />{n.label}
              {n.id === "solicitudes" && stats && stats.pending > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">{stats.pending}</span>}
              {n.id === "cuotas" && stats && stats.overdueCount > 0 && <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-extrabold text-white">{stats.overdueCount}</span>}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300"><User size={18} /></div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{user.fullName}</p><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{isAsesor ? "Asesor comercial" : "Cliente final"}</p></div>
            <button onClick={logout} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white" title="Cerrar sesión"><LogOut size={17} /></button>
          </div>
          <p className="mt-3 px-1 text-[10px] text-slate-500">Persistencia: MariaDB-ready · v1.0</p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
            <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 lg:hidden" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={20} /></button>
            <div className="flex-1">
              <h1 className="font-display text-base font-extrabold text-slate-900 sm:text-xl">{navItems.find((n) => n.id === view)?.label}</h1>
              <p className="hidden text-xs text-slate-500 sm:block">{isAsesor ? "Panel del asesor comercial" : "Tu espacio de créditos"}</p>
            </div>
            <div className="relative hidden w-64 sm:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre o DNI…" className="input !py-2.5 !pl-9 !rounded-xl" />
            </div>
            <button onClick={() => setApplicationModal(true)} className="btn-primary !px-4 !py-2.5"><Plus size={17} /><span className="hidden sm:inline">Nueva solicitud</span><span className="sm:hidden">Solicitar</span></button>
          </div>
          {mobileMenu && (
            <div className="animate-fade-in border-t border-slate-100 px-4 py-3 lg:hidden">
              <div className="relative mb-3 sm:hidden"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar…" className="input !py-2.5 !pl-9" /></div>
              <div className="grid grid-cols-3 gap-2">
                {navItems.map((n) => <button key={n.id} onClick={() => { setView(n.id); setMobileMenu(false); }} className={`flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-xs font-bold ${view === n.id ? "bg-teal-50 text-teal-700" : "bg-slate-50 text-slate-600"}`}><n.icon size={20} />{n.label}</button>)}
              </div>
              <button onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white"><LogOut size={16} /> Cerrar sesión · {user.fullName}</button>
            </div>
          )}
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10">
          {loading ? <Skeleton /> : (
            <>
              {view === "dashboard" && <Dashboard stats={stats} credits={credits} insts={insts} isAsesor={isAsesor} go={setView} onDetail={setDetailCredit} onPay={setPayInst} />}
              {view === "solicitudes" && <ApplicationsView applications={filteredApplications} filter={applicationFilter} setFilter={setApplicationFilter} search="" isAsesor={isAsesor} onReview={setReviewApplication} onNew={() => setApplicationModal(true)} />}
              {view === "lineas" && <LinesView lines={lines} onEdit={setLineModal} onDelete={async (id: number) => { await fetch("/api/credit-lines", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); showToast("Línea eliminada"); loadAll(); }} onNew={() => setLineModal("new")} />}
              {view === "clientes" && <ClientsView clients={filteredClients} onEdit={setClientModal} onDelete={async (id: number) => { await fetch("/api/clients", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); showToast("Cliente eliminado"); loadAll(); }} onNew={() => setClientModal("new")} />}
              {view === "creditos" && <CreditsView credits={filteredCredits} filter={creditFilter} setFilter={setCreditFilter} onDetail={setDetailCredit} onNew={() => setApplicationModal(true)} />}
              {view === "cuotas" && <InstallmentsView insts={filteredInsts} filter={instFilter} setFilter={setInstFilter} onPay={setPayInst} isAsesor={isAsesor} />}
              {view === "simulador" && <Simulator lines={lines} />}
              {isAsesor && view === "cuentas" && <AccountsView accounts={accounts} onChanged={loadAccounts} />}
            </>
          )}
        </main>
      </div>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${Math.min(navItems.length, 5)}, minmax(0, 1fr))` }}>
          {navItems.slice(0, 5).map((n) => (
            <button key={n.id} onClick={() => setView(n.id)} className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold ${view === n.id ? "text-teal-700" : "text-slate-400"}`}>
              {view === n.id && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-teal-600" />}
              <n.icon size={21} />{n.label.split(" ")[0]}
              {n.id === "cuotas" && stats && stats.overdueCount > 0 && <span className="absolute right-4 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">{stats.overdueCount}</span>}
            </button>
          ))}
        </div>
      </nav>

      <LineModal key={lineModal === "new" ? "new" : lineModal?.id ?? "closed"} data={lineModal} onClose={() => setLineModal(null)} onSave={async (payload: any) => {
        const method = lineModal === "new" ? "POST" : "PUT";
        const r = await fetch("/api/credit-lines", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (r.ok) { showToast(lineModal === "new" ? "Línea creada" : "Línea actualizada"); setLineModal(null); loadAll(); } else showToast("Error al guardar", false);
      }} />
      <ClientModal key={clientModal === "new" ? "new" : clientModal?.id ?? "closed"} data={clientModal} onClose={() => setClientModal(null)} onSave={async (payload: any) => {
        const method = clientModal === "new" ? "POST" : "PUT";
        const r = await fetch("/api/clients", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (r.ok) { showToast(clientModal === "new" ? "Cliente creado" : "Cliente actualizado"); setClientModal(null); loadAll(); } else showToast("Error al guardar", false);
      }} />
      <ApplicationModal key={applicationModal ? "open" : "closed"} open={applicationModal} onClose={() => setApplicationModal(false)} lines={lines} clients={clients} isAsesor={isAsesor} user={user} onSave={async (payload: any) => {
        const r = await fetch("/api/credit-applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (r.ok) { showToast("Solicitud enviada correctamente"); setApplicationModal(false); await loadAll(); setView("solicitudes"); }
        else { const result = await r.json().catch(() => ({})); showToast(result.error || "No se pudo enviar la solicitud", false); }
      }} />
      {isAsesor && <ApplicationReviewModal accounts={accounts} key={reviewApplication?.id ?? "closed"} application={reviewApplication} onClose={() => setReviewApplication(null)} onResolve={async (payload: any) => {
        const r = await fetch("/api/credit-applications", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (r.ok) { showToast(payload.action === "approve" ? "Solicitud aceptada y crédito creado" : "Solicitud rechazada"); setReviewApplication(null); loadAll(); void loadAccounts().catch(() => showToast("Error actualizando cuentas", false)); }
        else { const result = await r.json().catch(() => ({})); showToast(result.error || "No se pudo resolver la solicitud", false); }
      }} />}
      <DetailModal credit={detailCredit} insts={insts.filter((i) => i.creditId === detailCredit?.id)} onClose={() => setDetailCredit(null)} onPay={setPayInst} isAsesor={isAsesor} />
      {isAsesor && <PayModal accounts={accounts} key={payInst?.id ?? "closed"} inst={payInst} onClose={() => setPayInst(null)} onSave={registerPayment} />}

      {toast && <div className={`toast fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 lg:bottom-8 ${toast.ok ? "bg-slate-900" : "bg-rose-600"} flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white shadow-2xl`}>{toast.ok ? <BadgeCheck size={18} /> : <XCircle size={18} />}{toast.msg}</div>}
    </div>
  );
}

// ─── Auth ───
function AuthScreen({ onLogin }: { onLogin: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "asesor@demo.com", password: "asesor123", fullName: "", role: "cliente", dni: "", phone: "", address: "", rif: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<string | null>(null);
  
  const doLogin = async (email: string, password: string) => {
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const d = await r.json();
    if (r.ok) { onLogin(d.user); return true; }
    setErr(d.error || "No se pudo ingresar. Intentá de nuevo.");
    return false;
  };
  
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const d = await r.json();
    setBusy(false);
    if (r.ok) onLogin(d.user); else setErr(d.error || "Error");
  };
  
  const quickLogin = async (role: "asesor" | "cliente") => {
    setErr(""); setDemoBusy(role);
    const email = role === "asesor" ? "asesor@demo.com" : "cliente@demo.com";
    const password = role === "asesor" ? "asesor123" : "cliente123";
    await doLogin(email, password);
    setDemoBusy(null);
  };
  
  return (
    <div className="flex min-h-screen bg-slate-100">
      <div className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-[#0B1F3A] p-10 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500"><Landmark size={22} /></div><span className="font-display text-xl font-extrabold">CrediGest</span></div>
        <div className="relative">
          <span className="badge badge-teal mb-4"><Sparkles size={12} /> Plataforma financiera</span>
          <h2 className="font-display text-4xl font-extrabold leading-tight">Créditos personales,<br />sin fricción.</h2>
          <p className="mt-4 max-w-md text-slate-300">Solicitá, aprobá y gestioná créditos con cálculo de cuotas en tiempo real, mora automática y líneas configurables por moneda.</p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <button disabled={!!demoBusy} onClick={() => quickLogin("asesor")} className="rounded-2xl bg-teal-500 px-4 py-4 text-left text-white shadow-xl shadow-teal-500/25 transition hover:bg-teal-400 disabled:opacity-60">
              <ShieldCheck size={20} /><p className="mt-2 text-sm font-extrabold">{demoBusy === "asesor" ? "Entrando…" : "Entrar como Asesor"}</p><p className="text-xs text-teal-100">Panel completo</p>
            </button>
            <button disabled={!!demoBusy} onClick={() => quickLogin("cliente")} className="rounded-2xl bg-white/10 px-4 py-4 text-left text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60">
              <User size={20} /><p className="mt-2 text-sm font-extrabold">{demoBusy === "cliente" ? "Entrando…" : "Entrar como Cliente"}</p><p className="text-xs text-slate-300">Solicitar crédito</p>
            </button>
          </div>
          <div className="mt-6 space-y-3">
            {[{ i: Calculator, t: "Simulador de cuotas en vivo" }, { i: CalendarClock, t: "Punitorio diario configurable" }, { i: ShieldCheck, t: "Roles asesor / cliente" }, { i: CircleDollarSign, t: "USD · VES · ARS" }].map((x) => (
              <div key={x.t} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3"><x.i size={18} className="text-teal-300" /><span className="text-sm font-semibold">{x.t}</span></div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">Arquitectura lista para MariaDB · Drizzle ORM</p>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-6 flex items-center gap-3 lg:hidden"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-700 text-white"><Landmark size={22} /></div><span className="font-display text-xl font-extrabold">CrediGest</span></div>
          <div className="card p-6 sm:p-8">
            <h1 className="font-display text-2xl font-extrabold">{mode === "login" ? "Bienvenido de nuevo" : "Crear cuenta"}</h1>
            <p className="mt-1 text-sm text-slate-500">{mode === "login" ? "Ingresá para gestionar tus créditos." : "Registrate como cliente o asesor comercial."}</p>
            <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
              <button onClick={() => setMode("login")} className={`rounded-xl py-2.5 text-sm font-bold transition ${mode === "login" ? "bg-white shadow text-slate-900" : "text-slate-500"}`}>Ingresar</button>
              <button onClick={() => setMode("register")} className={`rounded-xl py-2.5 text-sm font-bold transition ${mode === "register" ? "bg-white shadow text-slate-900" : "text-slate-500"}`}>Registrarse</button>
            </div>
            {mode === "login" && (
              <div className="mt-5 rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/60 p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-teal-800"><Sparkles size={14} /> Acceso rápido a la demo — un clic</p>
                <div className="grid grid-cols-2 gap-2">
                  <button disabled={!!demoBusy} onClick={() => quickLogin("asesor")} className="rounded-xl bg-teal-700 px-3 py-3 text-left text-white shadow-lg shadow-teal-700/25 transition hover:bg-teal-600 disabled:opacity-60">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold"><ShieldCheck size={14} /> {demoBusy === "asesor" ? "Entrando…" : "Asesor"}</p>
                    <p className="mt-0.5 text-[11px] text-teal-100">Ver todo el panel →</p>
                  </button>
                  <button disabled={!!demoBusy} onClick={() => quickLogin("cliente")} className="rounded-xl bg-white px-3 py-3 text-left text-slate-800 shadow transition hover:bg-slate-50 disabled:opacity-60 border border-slate-200">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold"><User size={14} className="text-indigo-600" /> {demoBusy === "cliente" ? "Entrando…" : "Cliente"}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Solicitar crédito →</p>
                  </button>
                </div>
                <p className="mt-2.5 text-center text-[11px] text-slate-500">asesor@demo.com / asesor123 · cliente@demo.com / cliente123</p>
              </div>
            )}
            <form onSubmit={submit} className="mt-5 space-y-4">
              {mode === "register" && <>
                <div><label className="lbl">Nombre completo</label><input className="input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Ej: María González" /></div>
                <div><label className="lbl">Perfil</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setForm({ ...form, role: "cliente" })} className={`rounded-xl border-2 px-3 py-3 text-left ${form.role === "cliente" ? "border-teal-500 bg-teal-50" : "border-slate-200"}`}><User size={16} className="mb-1 text-teal-700" /><p className="text-xs font-extrabold">Cliente final</p><p className="text-[11px] text-slate-500">Solicita créditos</p></button>
                    <button type="button" onClick={() => setForm({ ...form, role: "asesor" })} className={`rounded-xl border-2 px-3 py-3 text-left ${form.role === "asesor" ? "border-teal-500 bg-teal-50" : "border-slate-200"}`}><ShieldCheck size={16} className="mb-1 text-teal-700" /><p className="text-xs font-extrabold">Asesor comercial</p><p className="text-[11px] text-slate-500">Acceso total</p></button>
                  </div>
                </div>
                {form.role === "cliente" && <div className="grid grid-cols-2 gap-3">
                  <div><label className="lbl">DNI</label><input className="input" value={form.dni} onChange={(e) => setForm({ ...form, dni: e.target.value })} placeholder="30111222" /></div>
                  <div><label className="lbl">Celular</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+54 11…" /></div>
                  <div className="col-span-2"><label className="lbl">Domicilio</label><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Calle y número" /></div>
                  <div className="col-span-2"><label className="lbl">RIF (opcional)</label><input className="input" value={form.rif} onChange={(e) => setForm({ ...form, rif: e.target.value })} placeholder="J-12345678-9" /></div>
                </div>}
              </>}
              <div><label className="lbl">Email</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="tu@email.com" /></div>
              <div><label className="lbl">Contraseña</label><input className="input" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" /></div>
              {err && <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertTriangle size={16} />{err}</div>}
              <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? "Procesando…" : mode === "login" ? "Ingresar" : "Crear cuenta"} <ArrowRight size={17} /></button>
            </form>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">O ingresá manualmente con tu email y contraseña de arriba.</p>
        </div>
      </div>
    </div>
  );
}

// ─── Dashboard ───
function Dashboard({ stats, credits, insts, isAsesor, go, onDetail, onPay }: { stats: Stats | null; credits: Credit[]; insts: Inst[]; isAsesor: boolean; go: (v: View) => void; onDetail: (c: Credit) => void; onPay: (i: Inst) => void }) {
  if (!stats) return null;
  const overdue = insts.filter((i) => i.effectiveStatus === "vencida").slice(0, 5);
  const upcoming = insts.filter((i) => i.effectiveStatus === "pendiente").sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate)).slice(0, 5);
  const cards = [
    { label: "Créditos activos", value: String(stats.active), sub: `${stats.totalCredits} totales`, icon: CreditCard, bg: "bg-teal-50 text-teal-700" },
    { label: "Solicitudes pendientes", value: String(stats.pending), sub: "Por revisar", icon: Clock, bg: "bg-amber-50 text-amber-700" },
    { label: "Cuotas en mora", value: String(stats.overdueCount), sub: "Requieren atención", icon: AlertTriangle, bg: "bg-rose-50 text-rose-700" },
    { label: "Cobrado", value: fmtMoney(stats.collected, "USD"), sub: "Acumulado", icon: Wallet, bg: "bg-indigo-50 text-indigo-700" },
  ];
  return (
    <div className="space-y-5 animate-fade-up">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1F3A] via-[#0F2E52] to-teal-900 p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-teal-300">{isAsesor ? "Panel del asesor" : "Tu panel"}</p>
        <h2 className="font-display mt-2 text-2xl font-extrabold sm:text-3xl">{isAsesor ? "Cartera bajo control" : "Tus finanzas al día"}</h2>
        <div className="mt-5 flex flex-wrap gap-3">
          <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Mora acumulada</p><p className="font-display text-xl font-extrabold">{fmtMoney(stats.totalMora, "USD")}</p></div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Pendiente de cobro</p><p className="font-display text-xl font-extrabold">{fmtMoney(stats.pendingTotal, "USD")}</p></div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Clientes</p><p className="font-display text-xl font-extrabold">{stats.totalClients}</p></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => <div key={c.label} className="card card-hover p-4 sm:p-5"><div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${c.bg}`}><c.icon size={19} /></div><p className="font-display text-xl font-extrabold sm:text-2xl">{c.value}</p><p className="text-xs font-bold text-slate-700">{c.label}</p><p className="text-[11px] text-slate-400">{c.sub}</p></div>)}
      </div>
      {overdue.length > 0 && (
        <div className="card overflow-hidden border-rose-200">
          <div className="flex items-center justify-between bg-rose-50 px-5 py-3"><p className="flex items-center gap-2 text-sm font-extrabold text-rose-800"><AlertTriangle size={16} /> Cuotas vencidas — mora activa</p><button onClick={() => go("cuotas")} className="text-xs font-bold text-rose-700 hover:underline">Ver todas →</button></div>
          <div className="divide-y divide-slate-100">
            {overdue.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{i.client?.firstName} {i.client?.lastName} <span className="font-medium text-slate-400">· Cuota {i.number}</span></p><p className="text-xs text-slate-500">Venció {fmtDate(i.dueDate)} · {i.daysOverdue} días de mora</p></div>
                <div className="text-right"><p className="text-sm font-extrabold text-rose-700">+{fmtMoney(i.computedPenalty, i.credit?.currencySnapshot || "USD")}</p><p className="text-[11px] text-slate-400">punitorio</p></div>
                {isAsesor && <button onClick={() => onPay(i)} className="btn-primary !px-3.5 !py-2 !text-xs"><Banknote size={14} /> Pagar</button>}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-display font-extrabold">Créditos recientes</h3><button onClick={() => go("creditos")} className="text-xs font-bold text-teal-700">Ver todos →</button></div>
          {credits.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Sin créditos aún.</p> : (
            <div className="space-y-2">{credits.slice(0, 5).map((c) => (
              <button key={c.id} onClick={() => onDetail(c)} className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 px-4 py-3 text-left hover:border-teal-200 hover:bg-teal-50/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 font-display text-sm font-extrabold text-slate-600">{(c.client?.firstName || "?")[0]}{(c.client?.lastName || "?")[0]}</div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{c.client?.firstName} {c.client?.lastName}</p><p className="text-xs text-slate-500">{c.line?.name} · {c.termMonths} cuotas</p></div>
                <div className="text-right"><p className="text-sm font-extrabold">{fmtMoney(c.approvedAmount || c.requestedAmount, c.currencySnapshot)}</p><Badge s={c.status} /></div>
              </button>))}</div>
          )}
        </div>
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-display font-extrabold">Próximos vencimientos</h3><button onClick={() => go("cuotas")} className="text-xs font-bold text-teal-700">Ver cuotas →</button></div>
          {upcoming.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Sin vencimientos próximos.</p> : (
            <div className="space-y-2">{upcoming.map((i) => (
              <div key={i.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 px-4 py-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><CalendarDays size={17} /></div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{i.client?.firstName} {i.client?.lastName} · Cuota {i.number}</p><p className="text-xs text-slate-500">{fmtDate(i.dueDate)}</p></div>
                <p className="text-sm font-extrabold">{fmtMoney(i.total, i.credit?.currencySnapshot || "USD")}</p>
              </div>))}</div>
          )}
          <div className="mt-4 rounded-2xl bg-slate-50 p-4">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Cartera por moneda</p>
            <div className="flex flex-wrap gap-2">{Object.entries(stats.byCurrency).map(([cur, v]) => <span key={cur} className="badge badge-slate !text-xs">{CURRENCIES[cur]?.symbol || ""} {cur} · {v.count} créditos</span>)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Líneas ───
function LinesView({ lines, onEdit, onDelete, onNew }: { lines: Line[]; onEdit: (l: Line) => void; onDelete: (id: number) => void; onNew: () => void }) {
  if (lines.length === 0) return <Empty icon={Landmark} title="Sin líneas de crédito" desc="Creá tu primera línea configurando moneda, tasas, día de vencimiento y punitorio diario." action={<button onClick={onNew} className="btn-primary"><Plus size={16} /> Crear línea</button>} />;
  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{lines.length} líneas configuradas</p><button onClick={onNew} className="btn-primary !py-2.5"><Plus size={16} /> Nueva línea</button></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {lines.map((l) => (
          <div key={l.id} className="card card-hover flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">{l.productType === "product" ? <Smartphone size={22} /> : <Banknote size={22} />}</div>
              <span className={`badge ${l.isActive ? "badge-green" : "badge-slate"}`}>{l.isActive ? "Activa" : "Inactiva"}</span>
            </div>
            <h3 className="font-display mt-3 text-base font-extrabold">{l.name}</h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{l.description || "Sin descripción"}</p>
            <span className={`mt-2 w-fit badge ${l.productType === "product" ? "badge-blue" : "badge-slate"}`}>
              {l.productType === "product" ? "Financiación de producto" : "Entrega de efectivo"}
            </span>
            {l.productType === "product" && <p className="mt-2 text-xs text-slate-600">{l.products.length} productos: {l.products.map((product) => product.name).join(", ")}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-2.5"><p className="font-bold text-slate-400">Moneda</p><p className="mt-0.5 font-extrabold">{CURRENCIES[l.currency]?.label}</p></div>
              <div className="rounded-xl bg-slate-50 p-2.5"><p className="font-bold text-slate-400">Tasa anual</p><p className="mt-0.5 font-extrabold">{l.annualRate}% TEA</p></div>
              <div className="rounded-xl bg-slate-50 p-2.5"><p className="font-bold text-slate-400">Frecuencia</p><p className="mt-0.5 font-extrabold">{l.repaymentFrequency === "biweekly" ? "Quincenal" : "Mensual"}{l.repaymentFrequency === "monthly" ? ` · día ${l.dueDay}` : " · 15 y fin de mes"}</p></div>
              <div className="rounded-xl bg-rose-50 p-2.5"><p className="font-bold text-rose-400">Punitorio</p><p className="mt-0.5 font-extrabold text-rose-700">{l.penaltyDailyRate}% / día</p></div>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Primer vencimiento: mínimo {l.firstDueMinimumDays} días · Gracia: {l.graceDays} días</p>
            <p className="mt-3 text-[11px] text-slate-400">{fmtMoney(l.minAmount, l.currency)} – {fmtMoney(l.maxAmount, l.currency)} · {l.minTerm}–{l.maxTerm} cuotas</p>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
              <button onClick={() => onEdit(l)} className="btn-ghost flex-1 !py-2 !text-xs"><Pencil size={14} /> Editar</button>
              <button onClick={() => { if (confirm("¿Eliminar esta línea?")) onDelete(l.id); }} className="btn-danger !py-2 !text-xs"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineModal({ data, onClose, onSave }: { data: Line | "new" | null; onClose: () => void; onSave: (p: any) => void }) {
  const [f, setF] = useState<any>(() => data === "new"
    ? { name: "", productType: "cash", products: [], repaymentFrequency: "monthly", firstDueMinimumDays: 40, description: "", currency: "USD", annualRate: 24, monthlyRate: 1.8, penaltyDailyRate: 0.15, dueDay: 10, graceDays: 3, minAmount: 100, maxAmount: 10000, minTerm: 3, maxTerm: 36, isActive: true }
    : data ? { ...data, repaymentFrequency: data.repaymentFrequency || "monthly", firstDueMinimumDays: data.firstDueMinimumDays ?? 40, products: data.products || [], annualRate: Number(data.annualRate), monthlyRate: Number(data.monthlyRate), penaltyDailyRate: Number(data.penaltyDailyRate), minAmount: Number(data.minAmount), maxAmount: Number(data.maxAmount) } : {});
  if (!data) return null;
  const set = (k: string, v: any) => setF((s: any) => ({ ...s, [k]: v }));
  return (
    <Modal open={!!data} onClose={onClose} title={data === "new" ? "Nueva línea de crédito" : "Editar línea"} large>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...f, products: f.productType === "product" ? f.products : [], id: data === "new" ? undefined : (data as Line).id }); }} className="space-y-4">
        <div><label className="lbl">Nombre de la línea</label><input className="input" required value={f.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="Ej: Crédito Personal USD" /></div>
        <div><label className="lbl">Descripción</label><textarea className="input" rows={2} value={f.description || ""} onChange={(e) => set("description", e.target.value)} placeholder="Condiciones generales…" /></div>
        <div><label className="lbl">Tipo de producto financiero</label><select className="input" value={f.productType || "cash"} onChange={(e) => set("productType", e.target.value)}><option value="cash">Entrega de efectivo · préstamo personal</option><option value="product">Financiación de producto</option></select></div>
        {f.productType === "product" && (
          <section className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-extrabold">Productos financiables</h4><p className="text-xs text-slate-500">Agregá los productos disponibles y su precio de financiación.</p></div><button type="button" className="btn-ghost !py-2 !text-xs" onClick={() => set("products", [...(f.products || []), { name: "", description: "", price: "" }])}><Plus size={14} /> Agregar</button></div>
            {(f.products || []).map((product: Product, index: number) => (
              <div key={product.id || `new-${index}`} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_140px_auto]">
                <input className="input" required maxLength={255} aria-label="Nombre del producto" placeholder="Ej: Smartphone modelo X" value={product.name} onChange={(e) => set("products", f.products.map((item: Product, i: number) => i === index ? { ...item, name: e.target.value } : item))} />
                <input className="input" aria-label="Descripción del producto" placeholder="Descripción (opcional)" value={product.description || ""} onChange={(e) => set("products", f.products.map((item: Product, i: number) => i === index ? { ...item, description: e.target.value } : item))} />
                <input className="input" required type="number" min="0.01" step="0.01" aria-label="Precio del producto" placeholder="Precio" value={product.price} onChange={(e) => set("products", f.products.map((item: Product, i: number) => i === index ? { ...item, price: e.target.value } : item))} />
                <button type="button" className="btn-danger !px-3" title="Quitar producto" onClick={() => set("products", f.products.filter((_: Product, i: number) => i !== index))}><Trash2 size={15} /></button>
              </div>
            ))}
            {(f.products || []).length === 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Agregá al menos un producto para guardar esta línea.</p>}
          </section>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="lbl">Frecuencia de pago</label><select className="input" value={f.repaymentFrequency || "monthly"} onChange={(e) => set("repaymentFrequency", e.target.value)}><option value="monthly">Mensual</option><option value="biweekly">Quincenal (15 y fin de mes)</option></select></div>
          {f.repaymentFrequency === "monthly" && <div><label className="lbl">Día mensual de vencimiento</label><input className="input" type="number" min={1} max={31} required value={f.dueDay} onChange={(e) => set("dueDay", Number(e.target.value))} /></div>}
          <div><label className="lbl">Mínimo hasta primer vencimiento (días)</label><input className="input" type="number" min={1} max={365} required value={f.firstDueMinimumDays} onChange={(e) => set("firstDueMinimumDays", Number(e.target.value))} /></div>
          <div><label className="lbl">Días de gracia antes del punitorio</label><input className="input" type="number" min={0} max={90} required value={f.graceDays} onChange={(e) => set("graceDays", Number(e.target.value))} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="lbl">Moneda</label><select className="input" value={f.currency} onChange={(e) => set("currency", e.target.value)}><option value="USD">Dólares (USD)</option><option value="VES">Bolívares (VES)</option><option value="ARS">Pesos (ARS)</option></select></div>
          <div><label className="lbl">Tasa anual TEA (%)</label><input className="input" type="number" step="0.01" value={f.annualRate} onChange={(e) => set("annualRate", Number(e.target.value))} /></div>
          <div><label className="lbl">Tasa mensual TEM (%)</label><input className="input" type="number" step="0.001" value={f.monthlyRate} onChange={(e) => set("monthlyRate", Number(e.target.value))} /></div>
          <div><label className="lbl">Punitorio diario (%)</label><input className="input" type="number" step="0.01" value={f.penaltyDailyRate} onChange={(e) => set("penaltyDailyRate", Number(e.target.value))} /></div>
          <div><label className="lbl">Monto mínimo</label><input className="input" type="number" value={f.minAmount} onChange={(e) => set("minAmount", Number(e.target.value))} /></div>
          <div><label className="lbl">Monto máximo</label><input className="input" type="number" value={f.maxAmount} onChange={(e) => set("maxAmount", Number(e.target.value))} /></div>
          <div><label className="lbl">Plazo mín. (cuotas)</label><input className="input" type="number" value={f.minTerm} onChange={(e) => set("minTerm", Number(e.target.value))} /></div>
          <div><label className="lbl">Plazo máx. (cuotas)</label><input className="input" type="number" value={f.maxTerm} onChange={(e) => set("maxTerm", Number(e.target.value))} /></div>
        </div>
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold"><input type="checkbox" checked={!!f.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-teal-700" /> Línea activa para nuevas solicitudes</label>
        <div className="flex gap-2 pt-1"><button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button><button className="btn-primary flex-1">Guardar línea</button></div>
      </form>
    </Modal>
  );
}

// ─── Clientes ───
function ClientsView({ clients, onEdit, onDelete, onNew }: { clients: Client[]; onEdit: (c: Client) => void; onDelete: (id: number) => void; onNew: () => void }) {
  if (clients.length === 0) return <Empty icon={Users} title="Sin clientes" desc="Registrá clientes con DNI, datos personales, email, celular, domicilio y RIF." action={<button onClick={onNew} className="btn-primary"><Plus size={16} /> Nuevo cliente</button>} />;
  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{clients.length} clientes</p><button onClick={onNew} className="btn-primary !py-2.5"><Plus size={16} /> Nuevo cliente</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {clients.map((c) => (
          <div key={c.id} className="card card-hover p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 font-display text-base font-extrabold text-white">{c.firstName[0]}{c.lastName[0]}</div>
              <div className="min-w-0 flex-1"><p className="truncate font-display font-extrabold">{c.firstName} {c.lastName}</p><p className="text-xs text-slate-500">DNI {c.dni}{c.rif ? ` · RIF ${c.rif}` : ""}</p></div>
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-slate-600">
              <p className="flex items-center gap-2"><Mail size={13} className="text-slate-400" />{c.email}</p>
              <p className="flex items-center gap-2"><Phone size={13} className="text-slate-400" />{c.phone}</p>
              {c.address && <p className="flex items-center gap-2"><MapPin size={13} className="text-slate-400" />{c.address}</p>}
            </div>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
              <button onClick={() => onEdit(c)} className="btn-ghost flex-1 !py-2 !text-xs"><Pencil size={14} /> Editar</button>
              <button onClick={() => { if (confirm("¿Eliminar cliente?")) onDelete(c.id); }} className="btn-danger !py-2 !text-xs"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ClientModal({ data, onClose, onSave }: { data: Client | "new" | null; onClose: () => void; onSave: (p: any) => void }) {
  const [f, setF] = useState<any>(() => data === "new" ? { dni: "", firstName: "", lastName: "", email: "", phone: "", address: "", rif: "" } : data ? { ...data } : {});
  if (!data) return null;
  const set = (k: string, v: string) => setF((s: any) => ({ ...s, [k]: v }));
  return (
    <Modal open={!!data} onClose={onClose} title={data === "new" ? "Nuevo cliente" : "Editar cliente"}>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...f, id: data === "new" ? undefined : (data as Client).id }); }} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="lbl">DNI *</label><input className="input" required value={f.dni || ""} onChange={(e) => set("dni", e.target.value)} placeholder="30111222" /></div>
          <div><label className="lbl">RIF</label><input className="input" value={f.rif || ""} onChange={(e) => set("rif", e.target.value)} placeholder="J-12345678-9" /></div>
          <div><label className="lbl">Nombre *</label><input className="input" required value={f.firstName || ""} onChange={(e) => set("firstName", e.target.value)} placeholder="Martín" /></div>
          <div><label className="lbl">Apellido *</label><input className="input" required value={f.lastName || ""} onChange={(e) => set("lastName", e.target.value)} placeholder="Gómez" /></div>
          <div className="col-span-2"><label className="lbl">Email *</label><input className="input" type="email" required value={f.email || ""} onChange={(e) => set("email", e.target.value)} placeholder="cliente@mail.com" /></div>
          <div className="col-span-2"><label className="lbl">Celular *</label><input className="input" required value={f.phone || ""} onChange={(e) => set("phone", e.target.value)} placeholder="+54 11 5555-0101" /></div>
          <div className="col-span-2"><label className="lbl">Domicilio</label><input className="input" value={f.address || ""} onChange={(e) => set("address", e.target.value)} placeholder="Calle, número, ciudad" /></div>
        </div>
        <div className="flex gap-2"><button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button><button className="btn-primary flex-1">Guardar cliente</button></div>
      </form>
    </Modal>
  );
}

// ─── Créditos ───
function CreditsView({ credits, filter, setFilter, onDetail, onNew }: { credits: Credit[]; filter: string; setFilter: (s: string) => void; onDetail: (c: Credit) => void; onNew: () => void }) {
  const filters = ["todos", "activo", "cancelado"];
  if (credits.length === 0) return <Empty icon={CreditCard} title="Sin créditos" desc="Los créditos aparecerán aquí una vez que una solicitud sea aceptada." action={<button onClick={onNew} className="btn-primary"><Plus size={16} /> Nueva solicitud</button>} />;
  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {filters.map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-2 text-xs font-extrabold capitalize transition ${filter === f ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"}`}>{f === "todos" ? "Todos" : STATUS_LABEL[f]}</button>)}
        <button onClick={onNew} className="btn-primary ml-auto !py-2 !text-xs"><Plus size={15} /> Nueva solicitud</button>
      </div>
      <div className="space-y-3">
        {credits.map((c) => (
          <div key={c.id} className="card card-hover p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 font-display text-base font-extrabold text-white">{(c.client?.firstName || "?")[0]}{(c.client?.lastName || "?")[0]}</div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold">{c.client?.firstName} {c.client?.lastName} <span className="ml-1 text-xs font-semibold text-slate-400">DNI {c.client?.dni}</span></p>
                <p className="text-xs text-slate-500">{c.line?.name}{c.productNameSnapshot ? ` · ${c.productNameSnapshot}` : ""} · {c.termMonths} cuotas · {c.currencySnapshot} · {c.annualRateSnapshot}% TEA</p>
              </div>
              <div className="text-right"><p className="font-display text-lg font-extrabold">{fmtMoney(c.approvedAmount || c.requestedAmount, c.currencySnapshot)}</p><Badge s={c.status} /></div>
              <div className="flex w-full gap-2 sm:w-auto">
                <button onClick={() => onDetail(c)} className="btn-ghost flex-1 !py-2 !text-xs sm:flex-none"><Eye size={14} /> Detalle</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ApplicationsView({ applications, filter, setFilter, search, isAsesor, onReview, onNew }: { applications: Application[]; filter: string; setFilter: (value: string) => void; search: string; isAsesor: boolean; onReview: (application: Application) => void; onNew: () => void }) {
  const filters: { id: string; label: string }[] = [
    { id: "todas", label: "Todas" }, { id: "pendiente", label: "Pendientes" },
    { id: "aceptada", label: "Aceptadas" }, { id: "rechazada", label: "Rechazadas" },
  ];
  const query = search.trim().toLowerCase();
  const visibleApplications = applications.filter((application) => {
    if (filter !== "todas" && application.status !== filter) return false;
    if (!query) return true;
    return `${application.firstName} ${application.lastName} ${application.dni} ${application.applicantEmail}`.toLowerCase().includes(query);
  });

  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {filters.map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${filter === item.id ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{item.label}</button>)}
        <button onClick={onNew} className="btn-primary ml-auto !py-2 !text-xs"><Plus size={15} /> Nueva solicitud</button>
      </div>
      {visibleApplications.length === 0 ? <Empty icon={FileText} title="Sin solicitudes" desc="Las solicitudes enviadas y sus resoluciones aparecerán aquí." action={<button onClick={onNew} className="btn-primary"><Plus size={16} /> Nueva solicitud</button>} /> : (
        <div className="space-y-3">
          {visibleApplications.map((application) => (
            <article key={application.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><FileText size={20} /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-extrabold">{application.firstName} {application.lastName} <span className="text-xs font-semibold text-slate-400">· DNI {application.dni}</span></p>
                  <p className="text-xs text-slate-500">{application.line?.name || "Línea"}{application.productNameSnapshot ? ` · ${application.productNameSnapshot}` : ""} · {application.requestedTerm} cuotas · {fmtMoney(application.requestedAmount, application.currencySnapshot)}</p>
                  {isAsesor && <p className="mt-0.5 text-xs text-slate-400">{application.applicantEmail} · Enviada {fmtDate(application.createdAt)}</p>}
                  {application.status === "aceptada" && <p className="mt-1 text-xs text-emerald-700">Crédito #{application.creditId} · Aprobado {fmtMoney(application.approvedAmount || application.requestedAmount, application.currencySnapshot)} en {application.approvedTerm || application.requestedTerm} cuotas</p>}
                  {application.status === "rechazada" && <p className="mt-1 text-xs text-slate-500">Resolución registrada {application.reviewedAt ? fmtDate(application.reviewedAt) : ""}</p>}
                </div>
                <span className={`badge ${application.status === "aceptada" ? "badge-green" : application.status === "rechazada" ? "badge-red" : "badge-amber"}`}>{APPLICATION_STATUS_LABEL[application.status]}</span>
                {isAsesor && application.status === "pendiente" && <button onClick={() => onReview(application)} className="btn-primary !py-2 !text-xs"><Eye size={14} /> Revisar</button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ApplicationModal({ open, onClose, lines, clients, isAsesor, user, onSave }: { open: boolean; onClose: () => void; lines: Line[]; clients: Client[]; isAsesor: boolean; user: User; onSave: (payload: any) => void }) {
  const [form, setForm] = useState(() => {
    const firstLine = lines.find((line) => line.isActive);
    const profile = clients.find((client) => client.email.toLowerCase() === user.email.toLowerCase());
    return {
      applicantEmail: isAsesor ? "" : user.email,
      dni: profile?.dni || user.dni || "", firstName: profile?.firstName || user.fullName.split(" ")[0] || "",
      lastName: profile?.lastName || user.fullName.split(" ").slice(1).join(" ") || "", phone: profile?.phone || "",
      address: profile?.address || "", rif: profile?.rif || "",
      creditLineId: firstLine?.id ? String(firstLine.id) : "",
      productId: firstLine?.productType === "product" ? String(firstLine.products[0]?.id || "") : "",
      requestedAmount: 1000, requestedTerm: firstLine?.minTerm || 3, notes: "",
    };
  });
  const line = lines.find((item) => String(item.id) === form.creditLineId);
  const product = line?.products.find((item) => String(item.id) === form.productId);
  const amount = line?.productType === "product" ? Number(product?.price || 0) : Number(form.requestedAmount) || 0;
  const schedule = line ? buildSchedule(
    amount, Number(line.annualRate), Math.max(1, Number(form.requestedTerm) || 1), line.dueDay,
    new Date(), line.repaymentFrequency, line.firstDueMinimumDays,
    line.repaymentFrequency === "biweekly" ? Number(line.monthlyRate) : undefined,
  ) : [];
  const installmentAmount = schedule[0]?.total || 0;
  const totalAmount = schedule.reduce((sum, item) => sum + item.total, 0);
  const set = (key: string, value: string | number) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Modal open={open} onClose={onClose} title={isAsesor ? "Nueva solicitud para un cliente" : "Solicitar crédito"} large>
      <form onSubmit={(event) => { event.preventDefault(); onSave({
        ...form, creditLineId: Number(form.creditLineId), productId: line?.productType === "product" ? Number(form.productId) : undefined,
        requestedAmount: amount, requestedTerm: Number(form.requestedTerm),
      }); }} className="space-y-5">
        <section className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div><h4 className="text-sm font-extrabold">{isAsesor ? "Datos del solicitante" : "Tus datos"}</h4><p className="text-xs text-slate-500">La ficha de cliente se crea o actualiza solo si se aprueba la solicitud.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="lbl">Correo *</label><input className="input" type="email" required readOnly={!isAsesor} value={form.applicantEmail} onChange={(event) => set("applicantEmail", event.target.value)} /></div>
            <div><label className="lbl">DNI *</label><input className="input" required value={form.dni} onChange={(event) => set("dni", event.target.value)} /></div>
            <div><label className="lbl">RIF</label><input className="input" value={form.rif} onChange={(event) => set("rif", event.target.value)} /></div>
            <div><label className="lbl">Nombre *</label><input className="input" required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} /></div>
            <div><label className="lbl">Apellido *</label><input className="input" required value={form.lastName} onChange={(event) => set("lastName", event.target.value)} /></div>
            <div className="col-span-2"><label className="lbl">Teléfono *</label><input className="input" required value={form.phone} onChange={(event) => set("phone", event.target.value)} /></div>
            <div className="col-span-2"><label className="lbl">Domicilio</label><input className="input" value={form.address} onChange={(event) => set("address", event.target.value)} /></div>
          </div>
        </section>
        <div><label className="lbl">Línea de crédito</label><select className="input" required value={form.creditLineId} onChange={(event) => { const next = lines.find((item) => String(item.id) === event.target.value); setForm((current) => ({ ...current, creditLineId: event.target.value, productId: next?.productType === "product" ? String(next.products[0]?.id || "") : "", requestedTerm: next?.minTerm || 3 })); }}>{lines.filter((item) => item.isActive).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.repaymentFrequency === "biweekly" ? "Quincenal" : "Mensual"} · {item.annualRate}% TEA</option>)}</select></div>
        {line?.productType === "product" && <div><label className="lbl">Producto a financiar</label><select className="input" required value={form.productId} onChange={(event) => set("productId", event.target.value)}><option value="">Seleccioná un producto…</option>{line.products.map((item) => <option key={item.id} value={item.id}>{item.name} · {fmtMoney(item.price, line.currency)}</option>)}</select>{product?.description && <p className="mt-1 text-xs text-slate-500">{product.description}</p>}</div>}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="lbl">{line?.productType === "product" ? "Precio solicitado" : "Monto solicitado"} {line ? `(${line.currency})` : ""}</label><input className="input" type="number" min={line?.minAmount || 0} max={line?.maxAmount} step="0.01" required readOnly={line?.productType === "product"} value={line?.productType === "product" ? product?.price || "" : form.requestedAmount} onChange={(event) => set("requestedAmount", Number(event.target.value))} /></div>
          <div><label className="lbl">Plazo (cuotas)</label><input className="input" type="number" min={line?.minTerm || 1} max={line?.maxTerm || 60} required value={form.requestedTerm} onChange={(event) => set("requestedTerm", Number(event.target.value))} /></div>
        </div>
        <div><label className="lbl">Observación de la solicitud (opcional)</label><textarea className="input" rows={2} value={form.notes} onChange={(event) => set("notes", event.target.value)} /></div>
        {line && <div className="rounded-xl bg-slate-900 p-4 text-white"><p className="text-xs font-bold uppercase text-slate-400">Simulación · {line.repaymentFrequency === "biweekly" ? "quincenal" : "mensual"}</p><div className="mt-2 flex flex-wrap gap-5"><p><span className="block text-xs text-slate-400">Cuota estimada</span><strong>{fmtMoney(installmentAmount, line.currency)}</strong></p><p><span className="block text-xs text-slate-400">Total estimado</span><strong>{fmtMoney(totalAmount, line.currency)}</strong></p><p><span className="block text-xs text-slate-400">Primer vencimiento mínimo</span><strong>{line.firstDueMinimumDays} días</strong></p></div></div>}
        <div className="flex gap-2"><button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button><button className="btn-primary flex-1">Enviar solicitud</button></div>
      </form>
    </Modal>
  );
}

function ApplicationReviewModal({ application, accounts, onClose, onResolve }: { application: Application | null; accounts: MoneyAccount[]; onClose: () => void; onResolve: (payload: any) => void }) {
  const [accountId, setAccountId] = useState("");
  const [form, setForm] = useState(() => application ? {
    applicantEmail: application.applicantEmail, dni: application.dni,
    approvedAmount: Number(application.requestedAmount), approvedTerm: application.requestedTerm,
    approvedProductId: application.productId ? String(application.productId) : "", reviewNotes: "",
  } : { applicantEmail: "", dni: "", approvedAmount: 0, approvedTerm: 1, approvedProductId: "", reviewNotes: "" });
  if (!application) return null;
  const line = application.line;
  const products = line?.products || [];
  const originalProductAvailable = application.productId && !products.some((item) => item.id === application.productId);
  const set = (key: string, value: string | number) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <Modal open={!!application} onClose={onClose} title={`Revisar solicitud #${application.id}`} large>
      <form onSubmit={(event) => { event.preventDefault(); onResolve({
        id: application.id, action: "approve", ...form, accountId: accountId ? Number(accountId) : undefined,
        approvedProductId: form.approvedProductId ? Number(form.approvedProductId) : undefined,
      }); }} className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-4"><p className="font-extrabold">{application.firstName} {application.lastName} · DNI {application.dni}</p><p className="text-xs text-slate-500">{line?.name} · Pedido {fmtMoney(application.requestedAmount, application.currencySnapshot)} · {application.requestedTerm} cuotas</p></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className="lbl">Correo del solicitante</label><input className="input" type="email" required value={form.applicantEmail} onChange={(event) => set("applicantEmail", event.target.value)} /></div>
          <div><label className="lbl">DNI del solicitante</label><input className="input" required value={form.dni} onChange={(event) => set("dni", event.target.value)} /></div>
          <div><label className="lbl">Plazo aprobado (cuotas)</label><input className="input" type="number" min={application.minTermSnapshot} max={application.maxTermSnapshot} required value={form.approvedTerm} onChange={(event) => set("approvedTerm", Number(event.target.value))} /></div>
          {line?.productType === "product" && <div className="col-span-2"><label className="lbl">Producto aprobado</label><select className="input" required value={form.approvedProductId} onChange={(event) => set("approvedProductId", event.target.value)}><option value="">Elegí producto…</option>{originalProductAvailable && <option value={application.productId!}>{application.productNameSnapshot} · solicitado</option>}{products.map((item) => <option key={item.id} value={item.id}>{item.name} · {fmtMoney(item.price, line.currency)}</option>)}</select></div>}
          <div className="col-span-2"><label className="lbl">Importe aprobado ({application.currencySnapshot})</label><input className="input" type="number" step="0.01" min={Number(application.minAmountSnapshot)} max={Number(application.maxAmountSnapshot)} required value={form.approvedAmount} onChange={(event) => set("approvedAmount", Number(event.target.value))} /><p className="mt-1 text-xs text-slate-500">El asesor puede ajustar el importe, incluso en solicitudes con producto asociado.</p></div>
        </div>
        {line?.productType === "cash" && <AccountSelect accounts={accounts} currency={application.currencySnapshot} value={accountId} onChange={setAccountId} label="Cuenta de desembolso" />}
        <div><label className="lbl">Nota interna de resolución</label><textarea className="input" rows={2} value={form.reviewNotes} onChange={(event) => set("reviewNotes", event.target.value)} placeholder="Solo visible para asesores" /></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={onClose} className="btn-ghost flex-1">Volver</button><button type="button" onClick={() => onResolve({ id: application.id, action: "reject", reviewNotes: form.reviewNotes })} className="btn-danger flex-1">Rechazar</button><button className="btn-primary flex-1"><Check size={16} /> Aceptar y crear crédito</button></div>
      </form>
    </Modal>
  );
}

function DetailModal({ credit, insts, onClose, onPay, isAsesor }: { credit: Credit | null; insts: Inst[]; onClose: () => void; onPay: (i: Inst) => void; isAsesor: boolean }) {
  if (!credit) return null;
  const paid = insts.filter((i) => i.effectiveStatus === "pagada").length;
  const mora = insts.reduce((a, i) => a + i.computedPenalty, 0);
  const paymentHistory = insts.flatMap((inst) => inst.paymentHistory.map((payment) => ({ ...payment, installmentNumber: inst.number })))
    .sort((left, right) => new Date(right.paidAt).getTime() - new Date(left.paidAt).getTime());
  return (
    <Modal open={!!credit} onClose={onClose} title={`Crédito #${credit.id} — ${credit.client?.firstName} ${credit.client?.lastName}`} large>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-3 text-center"><p className="text-[11px] font-bold text-slate-400">Monto</p><p className="font-display font-extrabold">{fmtMoney(credit.approvedAmount || credit.requestedAmount, credit.currencySnapshot)}</p></div>
          <div className="rounded-2xl bg-slate-50 p-3 text-center"><p className="text-[11px] font-bold text-slate-400">Cuotas</p><p className="font-display font-extrabold">{credit.termMonths}</p></div>
          <div className="rounded-2xl bg-slate-50 p-3 text-center"><p className="text-[11px] font-bold text-slate-400">Pagadas</p><p className="font-display font-extrabold">{paid}/{insts.length}</p></div>
          <div className="rounded-2xl bg-rose-50 p-3 text-center"><p className="text-[11px] font-bold text-rose-400">Mora</p><p className="font-display font-extrabold text-rose-700">{fmtMoney(mora, credit.currencySnapshot)}</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Badge s={credit.status} /><span className="badge badge-slate">{credit.line?.name}</span><span className="badge badge-teal">{credit.annualRateSnapshot}% TEA</span><span className="badge badge-slate">{credit.repaymentFrequencySnapshot === "biweekly" ? "Quincenal · 15 y fin de mes" : `Mensual · día ${credit.dueDaySnapshot}`}</span><span className="badge badge-slate">Gracia {credit.graceDaysSnapshot} días</span></div>
        {credit.productNameSnapshot && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div><p className="text-xs font-bold text-slate-500">Producto financiado</p><p className="font-extrabold">{credit.productNameSnapshot}</p></div><p className="font-extrabold">{fmtMoney(credit.productPriceSnapshot || credit.requestedAmount, credit.currencySnapshot)}</p></div>}
        {insts.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Este crédito aún no tiene cuotas generadas. Se crean al aprobar.</p> : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-4 py-3">#</th><th className="px-4 py-3">Vencimiento</th><th className="px-4 py-3">Capital</th><th className="px-4 py-3">Interés</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Mora</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3"></th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {insts.map((i) => (
                  <tr key={i.id} className={i.effectiveStatus === "vencida" ? "bg-rose-50/50" : ""}>
                    <td className="px-4 py-3 font-bold">{i.number}</td><td className="px-4 py-3">{fmtDate(i.dueDate)}</td>
                    <td className="px-4 py-3">{fmtMoney(i.principal, credit.currencySnapshot)}</td><td className="px-4 py-3">{fmtMoney(i.interest, credit.currencySnapshot)}</td>
                    <td className="px-4 py-3 font-bold">{fmtMoney(i.total, credit.currencySnapshot)}</td>
                    <td className="px-4 py-3 font-bold text-rose-700">{i.computedPenalty > 0 ? `+${fmtMoney(i.computedPenalty, credit.currencySnapshot)} (${i.daysOverdue}d)` : "—"}</td>
                    <td className="px-4 py-3"><Badge s={i.effectiveStatus} /></td>
                    <td className="px-4 py-3">{isAsesor && i.effectiveStatus !== "pagada" && <button onClick={() => onPay(i)} className="btn-primary !px-3 !py-1.5 !text-xs">Pagar</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {isAsesor && paymentHistory.length > 0 && <section className="space-y-2"><h4 className="text-sm font-extrabold">Historial de pagos y perdones</h4><div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[700px] text-xs"><thead><tr className="bg-slate-50 text-left text-[10px] uppercase text-slate-500"><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Cuota</th><th className="px-3 py-2">Recibido</th><th className="px-3 py-2">Aplicado a cuota</th><th className="px-3 py-2">Punitorio pagado</th><th className="px-3 py-2">Punitorio perdonado</th><th className="px-3 py-2">Método / asesor</th><th className="px-3 py-2">Nota</th></tr></thead><tbody className="divide-y divide-slate-100">{paymentHistory.map((payment) => <tr key={payment.id}><td className="px-3 py-2">{fmtDate(payment.paidAt)}</td><td className="px-3 py-2">{payment.installmentNumber}</td><td className="px-3 py-2 font-bold">{fmtMoney(payment.amount, credit.currencySnapshot)}</td><td className="px-3 py-2">{fmtMoney(payment.installmentApplied, credit.currencySnapshot)}</td><td className="px-3 py-2">{fmtMoney(payment.penaltyApplied, credit.currencySnapshot)}</td><td className="px-3 py-2 text-rose-700">{fmtMoney(payment.penaltyForgiven, credit.currencySnapshot)}</td><td className="px-3 py-2">{payment.method} · #{payment.createdBy ?? "—"}</td><td className="px-3 py-2">{payment.notes || "—"}</td></tr>)}</tbody></table></div></section>}
      </div>
    </Modal>
  );
}

// ─── Cuotas y mora ───
function InstallmentsView({ insts, filter, setFilter, onPay, isAsesor }: { insts: Inst[]; filter: string; setFilter: (s: string) => void; onPay: (i: Inst) => void; isAsesor: boolean }) {
  const filters = [{ id: "todas", l: "Todas" }, { id: "vencidas", l: "Vencidas" }, { id: "pendientes", l: "Pendientes" }, { id: "pagadas", l: "Pagadas" }];
  const totalMora = insts.reduce((a, i) => a + i.computedPenalty, 0);
  if (insts.length === 0) return <Empty icon={Receipt} title="Sin cuotas" desc="Las cuotas se generan automáticamente al aprobar un crédito." />;
  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {filters.map((f) => <button key={f.id} onClick={() => setFilter(f.id)} className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${filter === f.id ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"}`}>{f.l}</button>)}
        {totalMora > 0 && <span className="badge badge-red ml-auto !text-xs">Mora total: {fmtMoney(totalMora, "USD")}</span>}
      </div>
      <div className="space-y-3">
        {insts.map((i) => (
          <div key={i.id} className={`card p-4 sm:p-5 ${i.effectiveStatus === "vencida" ? "!border-rose-200" : ""}`}>
            <div className="flex flex-wrap items-center gap-4">
              <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${i.effectiveStatus === "vencida" ? "bg-rose-50 text-rose-600" : i.effectiveStatus === "pagada" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}><Receipt size={19} /></div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold">{i.client?.firstName} {i.client?.lastName} <span className="text-xs font-semibold text-slate-400">· Cuota {i.number} · Crédito #{i.creditId}</span></p>
                <p className="text-xs text-slate-500">Vence {fmtDate(i.dueDate)}{i.daysOverdue > 0 && i.effectiveStatus === "vencida" ? ` · ${i.daysOverdue} días de mora` : ""}</p>
              </div>
              <div className="text-right">
                <p className="font-display font-extrabold">Saldo {fmtMoney(i.totalBalance, i.credit?.currencySnapshot || "USD")}</p>
                <p className="text-[11px] text-slate-500">Cuota: {fmtMoney(i.baseBalance, i.credit?.currencySnapshot || "USD")}</p>
                {i.computedPenalty > 0 && <p className="text-xs font-bold text-rose-700">Punitorio: {fmtMoney(i.computedPenalty, i.credit?.currencySnapshot || "USD")}</p>}
                {Number(i.penaltyForgivenAmount) > 0 && <p className="text-[11px] text-emerald-700">Perdonado: {fmtMoney(i.penaltyForgivenAmount, i.credit?.currencySnapshot || "USD")}</p>}
                {Number(i.paidAmount) > 0 && <p className="text-[11px] text-slate-400">Pagado: {fmtMoney(i.paidAmount, i.credit?.currencySnapshot || "USD")}</p>}
              </div>
              <Badge s={i.effectiveStatus} />
              {isAsesor && i.effectiveStatus !== "pagada" && <button onClick={() => onPay(i)} className="btn-primary !px-4 !py-2 !text-xs"><Banknote size={14} /> Registrar pago</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PayModal({ inst, accounts, onClose, onSave }: { inst: Inst | null; accounts: MoneyAccount[]; onClose: () => void; onSave: (i: Inst, a: number, m: string, forgiven: number, notes: string, accountId: number) => void }) {
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState(() => inst?.totalBalance || 0);
  const [amountEdited, setAmountEdited] = useState(false);
  const [forgiven, setForgiven] = useState(0);
  const [method, setMethod] = useState("transferencia");
  const [notes, setNotes] = useState("");
  if (!inst) return null;
  const cur = inst.credit?.currencySnapshot || "USD";
  return (
    <Modal open={!!inst} onClose={onClose} title={`Pago — Cuota ${inst.number}`}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(inst, Number(amount), method, Number(forgiven), notes, Number(accountId)); }} className="space-y-4">
        <div className="rounded-2xl bg-slate-50 p-4 text-sm">
          <p className="flex justify-between"><span className="text-slate-500">Total cuota</span><b>{fmtMoney(inst.total, cur)}</b></p>
          <p className="mt-1 flex justify-between"><span className="text-slate-500">Saldo de cuota</span><b>{fmtMoney(inst.baseBalance, cur)}</b></p>
          <p className="mt-1 flex justify-between text-rose-700"><span>Punitorio pendiente ({inst.daysOverdue} días)</span><b>{fmtMoney(inst.computedPenalty, cur)}</b></p>
          <p className="mt-1 flex justify-between"><span className="text-slate-500">Pagos recibidos</span><b>{fmtMoney(inst.paidAmount, cur)}</b></p>
          <p className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base"><span className="font-bold">Saldo total</span><b className="text-teal-700">{fmtMoney(inst.totalBalance, cur)}</b></p>
        </div>
        <p className="text-xs text-slate-500">El pago se aplicará primero a punitorios, después a la cuota y luego a las cuotas siguientes.</p>
        <div><label className="lbl">Punitorios a perdonar ({cur})</label><input className="input" type="number" step="0.01" min={0} max={inst.computedPenalty} value={forgiven} onChange={(e) => { const nextForgiven = Number(e.target.value); setForgiven(nextForgiven); if (!amountEdited) setAmount(Math.max(0, inst.totalBalance - nextForgiven)); }} /></div>
        <div><label className="lbl">Monto recibido ({cur})</label><input className="input" type="number" step="0.01" min={0} value={amount} onChange={(e) => { setAmount(Number(e.target.value)); setAmountEdited(true); }} /></div>
        <div><label className="lbl">Método</label><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="tarjeta">Tarjeta</option><option value="debito">Débito automático</option></select></div>
        <AccountSelect accounts={accounts} currency={cur} value={accountId} onChange={setAccountId} label="Cuenta de cobro" />
        <div><label className="lbl">Nota de gestión (opcional)</label><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motivo del perdón o referencia del pago" /></div>
        <div className="flex gap-2"><button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button><button disabled={amount <= 0 && forgiven <= 0} className="btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-50"><Check size={16} /> Confirmar pago</button></div>
      </form>
    </Modal>
  );
}

// ─── Simulador ───
function Simulator({ lines }: { lines: Line[] }) {
  const [lineId, setLineId] = useState(() => String(lines.find((item) => item.isActive)?.id || ""));
  const [productId, setProductId] = useState(() => {
    const firstLine = lines.find((item) => item.isActive);
    return firstLine?.productType === "product" ? String(firstLine.products[0]?.id || "") : "";
  });
  const [amount, setAmount] = useState(3000);
  const [months, setMonths] = useState(12);
  const line = lines.find((l) => String(l.id) === lineId);
  const selectedProduct = line?.products.find((product) => String(product.id) === productId);
  const simulationAmount = line?.productType === "product" ? Number(selectedProduct?.price || 0) : Number(amount) || 0;
  const sched = useMemo(() => {
    if (!line || simulationAmount <= 0) return [];
    const start = new Date();
    return buildSchedule(simulationAmount, Number(line.annualRate), Number(months) || 1, Number(line.dueDay), start, line.repaymentFrequency, line.firstDueMinimumDays, line.repaymentFrequency === "biweekly" ? Number(line.monthlyRate) : undefined);
  }, [line, simulationAmount, months]);
  const cuota = sched[0]?.total || 0;
  const total = sched.reduce((a, s) => a + s.total, 0);
  return (
    <div className="animate-fade-up">
      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="card h-fit p-6">
          <h3 className="font-display flex items-center gap-2 font-extrabold"><Calculator size={19} className="text-teal-700" /> Simulador de cuotas</h3>
          <div className="mt-5 space-y-4">
            <div><label className="lbl">Línea</label><select className="input" value={lineId} onChange={(e) => { const nextLine = lines.find((item) => String(item.id) === e.target.value); setLineId(e.target.value); setProductId(nextLine?.productType === "product" ? String(nextLine.products[0]?.id || "") : ""); }}>{lines.filter((item) => item.isActive).map((l) => <option key={l.id} value={l.id}>{l.name} ({l.currency})</option>)}</select></div>
            {line?.productType === "product" && <div><label className="lbl">Producto</label><select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">Seleccioná un producto…</option>{line.products.map((product) => <option key={product.id} value={product.id}>{product.name} · {fmtMoney(product.price, line.currency)}</option>)}</select></div>}
            <div><label className="lbl">{line?.productType === "product" ? "Precio financiado" : "Monto"} {line ? `(${line.currency})` : ""}</label><input className="input" type="number" min={line?.minAmount || 0} max={line?.maxAmount} readOnly={line?.productType === "product"} value={line?.productType === "product" ? (selectedProduct?.price || "") : amount} onChange={(e) => setAmount(Number(e.target.value))} /></div>
            <div><label className="lbl">Plazo: {months} cuotas</label><input type="range" min={line?.minTerm || 3} max={line?.maxTerm || 60} value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-full accent-teal-700" /></div>
            {line && <div className="rounded-2xl bg-slate-900 p-5 text-white">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Cuota {line.repaymentFrequency === "biweekly" ? "quincenal" : "mensual"}</p>
              <p className="font-display mt-1 text-3xl font-extrabold text-teal-300">{fmtMoney(cuota, line.currency)}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-slate-400">Total</p><p className="font-extrabold">{fmtMoney(total, line.currency)}</p></div>
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-slate-400">Interés</p><p className="font-extrabold">{fmtMoney(total - Number(amount), line.currency)}</p></div>
              </div>
              <p className="mt-3 text-[11px] text-slate-400">Tasa {line.annualRate}% TEA · {line.repaymentFrequency === "biweekly" ? "Vence 15 y fin de mes" : `Vence día ${line.dueDay}`} · Primer vencimiento mínimo {line.firstDueMinimumDays} días</p>
            </div>}
          </div>
        </div>
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h3 className="font-display font-extrabold">Tabla de amortización</h3><p className="text-xs text-slate-500">Sistema francés · {sched.length} cuotas</p></div>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50"><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">#</th><th className="px-5 py-3">Vencimiento</th><th className="px-5 py-3">Capital</th><th className="px-5 py-3">Interés</th><th className="px-5 py-3">Total</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{sched.map((s) => <tr key={s.number}><td className="px-5 py-2.5 font-bold">{s.number}</td><td className="px-5 py-2.5">{fmtDate(s.dueDate)}</td><td className="px-5 py-2.5">{fmtMoney(s.principal, line?.currency || "USD")}</td><td className="px-5 py-2.5">{fmtMoney(s.interest, line?.currency || "USD")}</td><td className="px-5 py-2.5 font-bold">{fmtMoney(s.total, line?.currency || "USD")}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}