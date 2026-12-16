"use client";

import { useEffect, useState, type FormEvent } from "react";

type Row = Record<string, unknown>;
type Report = { since: string; until: string; checkedAt: string; total: Row; days: Row[]; pages: Row[]; referrers: Row[]; countries: Row[]; devices: Row[]; browsers: Row[]; systems: Row[]; events: Row[]; eventsAvailable: boolean };
const number = (value: unknown) => new Intl.NumberFormat("es-CL").format(Number(value) || 0);
const dateValue = (date: Date) => date.toISOString().slice(0, 10);
const field = (row: Row, key: string) => String(row[key] ?? (row.dimensions ? (row.dimensions as Row)[key] : undefined) ?? "—");
const count = (row: Row) => Number(row.visitors ?? row.pageviews ?? row.count ?? 0);

function Breakdown({ title, rows, dimension }: { title: string; rows: Row[]; dimension: string }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
    {rows.length ? <div className="mt-5 space-y-4">{rows.map((row, index) => {
      const value = count(row); const max = Math.max(1, ...rows.map(count));
      return <div key={`${dimension}-${index}`}><div className="mb-1 flex justify-between gap-4 text-sm"><span className="min-w-0 truncate text-slate-700" title={field(row, dimension)}>{field(row, dimension)}</span><strong className="tabular-nums">{number(value)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-500" style={{ width: `${value / max * 100}%` }} /></div></div>;
    })}</div> : <p className="mt-4 text-sm text-slate-500">Sin datos para este período.</p>}
  </section>;
}

function DailyTrafficChart({ days }: { days: Row[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeDay = activeIndex === null ? null : days[activeIndex];
  const maxPageviews = Math.max(1, ...days.map(row => Number(row.pageviews) || 0));
  const label = (row: Row) => {
    const timestamp = field(row, "timestamp");
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? timestamp : new Intl.DateTimeFormat("es-CL", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    }).format(date);
  };

  return <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <h2 className="text-xl font-semibold">Evolución diaria</h2>
      <div className="min-h-[4.5rem] rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm" aria-live="polite">
        {activeDay ? <>
          <p className="font-semibold capitalize text-slate-800">{label(activeDay)}</p>
          <p className="mt-1 text-slate-700"><strong className="tabular-nums">{number(activeDay.visitors)}</strong> visitantes · <strong className="tabular-nums">{number(activeDay.pageviews)}</strong> páginas vistas</p>
        </> : <p className="pt-3 text-slate-600">Pasa el cursor por una barra para ver el día.</p>}
      </div>
    </div>
    {days.length ? <div className="mt-5 flex h-48 items-end gap-1 overflow-x-auto border-b border-slate-200">
      {days.map((row, index) => <button
        key={`${field(row, "timestamp")}-${index}`}
        type="button"
        aria-label={`${label(row)}: ${number(row.visitors)} visitantes y ${number(row.pageviews)} páginas vistas`}
        aria-pressed={activeIndex === index}
        onMouseEnter={() => setActiveIndex(index)}
        onFocus={() => setActiveIndex(index)}
        onClick={() => setActiveIndex(index)}
        className={`min-w-[16px] flex-1 rounded-t transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-800 ${activeIndex === index ? "bg-amber-600" : "bg-amber-500 hover:bg-amber-600"}`}
        style={{ height: `${Math.max(3, (Number(row.pageviews) || 0) / maxPageviews * 100)}%` }}
      />)}
    </div> : <p className="mt-5 text-sm text-slate-500">Sin visitas registradas para este período.</p>}
    <p className="mt-3 text-xs text-slate-500">Cada barra representa un día. Pasa el cursor, selecciona una barra o usa el teclado para ver visitantes y páginas vistas.</p>
  </section>;
}

export default function ReportPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => { const now = new Date(); setUntil(dateValue(now)); setSince(dateValue(new Date(now.getTime() - 29 * 86400000))); }, []);
  async function load(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError(""); setReport(null);
    try {
      const response = await fetch("/api/vercel-report", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", Authorization: `Bearer ${password}`, "X-Report-User": username }, body: JSON.stringify({ since, until }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo cargar el panel.");
      setReport(result);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No hay conexión."); }
    finally { setLoading(false); }
  }
  return <main className="min-h-screen bg-[#f5f7f8] px-5 py-10 text-slate-900 sm:px-10 lg:py-14"><div className="mx-auto max-w-7xl">
    <header className="rounded-3xl bg-[#14212a] p-7 text-white sm:p-10"><p className="text-xs font-bold uppercase tracking-[.25em] text-amber-400">NPROYECTOS · Panel privado</p><h1 className="mt-4 text-4xl font-bold tracking-tight text-white sm:text-5xl">Así está funcionando tu web</h1><p className="mt-4 max-w-2xl text-slate-300">Visitas, páginas, procedencia, dispositivos y acciones, directamente desde Vercel Analytics.</p></header>
    <form onSubmit={load} className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
      <label className="text-sm font-medium">Usuario<input required autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm font-medium">Contraseña<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm font-medium">Desde<input required type="date" value={since} onChange={e => setSince(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-3" /></label>
      <label className="text-sm font-medium">Hasta<input required type="date" value={until} onChange={e => setUntil(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-3" /></label>
      <button disabled={loading} className="h-12 rounded-lg bg-amber-500 px-5 font-bold text-[#14212a] hover:bg-amber-400 disabled:opacity-50">{loading ? "Cargando…" : "Ver estadísticas"}</button>
    </form>
    {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}
    {!report && !error && <p className="mt-6 text-sm text-slate-600">Ingresa tus datos para consultar la información. La contraseña permanece solo en esta pestaña y se borra al cerrarla.</p>}
    {report && <div className="mt-7 space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Producción · {report.since} al {report.until} · consultado {new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(report.checkedAt))}</p><button onClick={() => { setReport(null); setPassword(""); }} className="text-sm font-semibold text-slate-700 underline">Cerrar sesión</button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[["Visitantes", report.total.visitors, "Personas aproximadas en el período"],["Páginas vistas", report.total.pageviews, "Todas las cargas de páginas"],["Páginas por visitante", Number(report.total.visitors) ? (Number(report.total.pageviews) / Number(report.total.visitors)).toFixed(1) : "—", "Promedio de navegación"],["Eventos", report.eventsAvailable ? report.events.reduce((sum, row) => sum + Number(row.count || 0), 0) : "No disponible", "Acciones personalizadas"]].map(([label, value, note]) => <article key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><p className="text-sm text-slate-500">{String(label)}</p><p className="mt-3 text-4xl font-bold tabular-nums">{typeof value === "number" ? number(value) : String(value)}</p><p className="mt-2 text-xs text-slate-500">{String(note)}</p></article>)}</div>
      <DailyTrafficChart days={report.days} />
      <div className="grid gap-5 lg:grid-cols-2"><Breakdown title="Páginas más vistas" rows={report.pages} dimension="requestPath"/><Breakdown title="De dónde llegan" rows={report.referrers} dimension="referrerHostname"/><Breakdown title="Países" rows={report.countries} dimension="country"/><Breakdown title="Dispositivos" rows={report.devices} dimension="deviceType"/><Breakdown title="Navegadores" rows={report.browsers} dimension="browserName"/><Breakdown title="Sistemas operativos" rows={report.systems} dimension="osName"/>{report.eventsAvailable ? <Breakdown title="Acciones registradas" rows={report.events} dimension="eventName"/> : <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Los eventos personalizados no están disponibles en este plan de Vercel.</section>}</div>
      <p className="pb-8 text-xs leading-5 text-slate-500">Fuente: Vercel Web Analytics, entorno de producción. Los visitantes se identifican de forma anónima por día, por lo que no equivalen necesariamente a personas distintas en todo el período. La disponibilidad histórica depende del plan de Vercel.</p>
    </div>}
  </div></main>;
}
