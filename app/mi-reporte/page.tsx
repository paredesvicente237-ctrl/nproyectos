"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { CommercialEvent, CommercialReport } from "@/lib/commercialMetricTypes";

const labels: Record<CommercialEvent, string> = {
  form_accepted: "Formularios enviados por correo",
  assistant_whatsapp: "Solicitudes del asesor abiertas en WhatsApp",
  whatsapp_click: "Clics en WhatsApp directo",
  email_click: "Clics en correo electrónico",
  quote_click: "Clics en Cotizar",
};
const format = (value: number) => new Intl.NumberFormat("es-CL").format(value);

export default function CommercialReportPage() {
  const [username, setUsername] = useState("vicente");
  const [key, setKey] = useState("");
  const [month, setMonth] = useState("");
  const [report, setReport] = useState<CommercialReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit" }).formatToParts(new Date());
    setMonth(`${parts.find((p) => p.type === "year")?.value}-${parts.find((p) => p.type === "month")?.value}`);
  }, []);

  async function load(event: FormEvent) {
    event.preventDefault();
    setError("");
    setReport(null);
    setLoading(true);
    try {
      const response = await fetch("/api/commercial-report", {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "X-Report-User": username },
        body: JSON.stringify({ month }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No pudimos leer el reporte.");
      setReport(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No hay conexión con el reporte.");
    } finally { setLoading(false); }
  }

  return (
    <main className="min-h-screen bg-[#f7f8f7] px-5 py-12 text-[#17232c] sm:px-10 sm:py-20">
      <div className="mx-auto max-w-5xl">
        <header className="mb-9 border-b border-slate-300 pb-7">
          <p className="text-sm font-semibold text-[#a94f00]">N Proyectos · Solo para ti</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Tu web, en cifras</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Visitas, actividad reciente y consultas por canal, en un solo lugar privado. Sin nombres, teléfonos, correos ni conversaciones.</p>
        </header>
        <form onSubmit={load} className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:flex-wrap sm:items-end sm:p-6">
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-medium">
            Usuario
            <input required name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={64} value={username} onChange={(event) => setUsername(event.target.value)} className="min-h-12 w-full rounded-lg border border-slate-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a94f00]" />
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-medium">
            Clave privada
            <input required name="report-key" type="password" autoComplete="current-password" spellCheck={false} value={key} onChange={(event) => setKey(event.target.value)} className="min-h-12 w-full rounded-lg border border-slate-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a94f00]" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Mes (hora de Chile)
            <input required name="month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="min-h-12 min-w-0 rounded-lg border border-slate-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a94f00]" />
          </label>
          <button disabled={loading} type="submit" className="min-h-12 rounded-lg bg-[#17232c] px-5 text-sm font-semibold text-white hover:bg-[#324550] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a94f00] disabled:opacity-60">{loading ? "Consultando…" : "Ver reporte"}</button>
          {report && <button type="button" onClick={() => { setKey(""); setReport(null); setError(""); }} className="min-h-12 px-3 text-sm underline underline-offset-4 hover:text-[#a94f00] focus-visible:outline-2 focus-visible:outline-offset-2">Cerrar reporte</button>}
        </form>
        <p role="status" aria-live="polite" className="mt-4 text-sm text-red-800">{error}</p>
        {!report && !error && <p className="mt-5 text-sm leading-6 text-slate-600">Ingresa tu clave para consultar. No se guarda en el navegador; al recargar tendrás que volver a ingresarla.</p>}
        {report && (
          <section aria-label="Resultados del mes" className="mt-8">
            <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <h2 className="text-xl font-semibold text-[#17232c]">Período {report.month}</h2>
              <span>{report.environment === "production" ? "Producción" : `Pruebas: ${report.environment}`}</span>
            </div>
            <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Visitantes del mes", report.traffic.visitors, "Navegadores distintos registrados en el mes seleccionado."],
                ["Páginas vistas", report.traffic.pageViews, `${format(report.traffic.sessions)} sesiones de navegador en el mes seleccionado.`],
                ["Visitantes de hoy", report.traffic.todayVisitors, "Día actual en Chile; independiente del mes seleccionado."],
                ["Online ahora", report.traffic.online, "Navegadores con actividad registrada en los últimos 5 minutos (aproximado)."],
              ].map(([label, value, description]) => <article key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-medium text-slate-600">{label}</h3>
                <p className="mt-3 text-4xl font-semibold tabular-nums text-[#17232c]">{format(Number(value))}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
              </article>)}
            </div>
            <p className="mb-8 text-xs leading-5 text-slate-500">Actualizado al consultar: {new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "short", timeStyle: "short" }).format(new Date(report.traffic.checkedAt))}. Pulsa “Ver reporte” para actualizar.</p>
            <h2 className="mb-4 text-xl font-semibold">Consultas y oportunidades</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {(Object.entries(labels) as [CommercialEvent, string][]).map(([event, label]) => {
                const row = report.totals.find((item) => item.event === event);
                return <article key={event} className="rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-sm font-medium text-slate-600">{label}</h3>
                  <p className="mt-3 text-4xl font-semibold tabular-nums">{format(row?.actions ?? 0)}</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{event === "form_accepted" ? "Solicitudes aceptadas por el servicio de correo. No confirma entrega en la bandeja de ventas." : `${format(row?.sessions ?? 0)} sesiones de navegador con esta acción. No equivale a personas únicas.`}</p>
                </article>;
              })}
            </div>
            <aside className="mt-6 border-l-2 border-[#f47b00] pl-4 text-sm leading-6 text-slate-600">
              <p>WhatsApp y correo directo miden aperturas o clics, no mensajes enviados ni cotizaciones recibidas. Una sesión puede usar más de un canal: no sumes los canales como si fueran personas distintas.</p>
              <p className="mt-2">Las visitas y los clics solo se registran con consentimiento de medición. “Visitantes” distingue navegadores, no personas: borrar el almacenamiento o usar otro dispositivo puede generar otro visitante. “Online” no garantiza que alguien esté mirando la pantalla en este instante. El panel y el Cotizador no forman parte del conteo público.</p>
              <p className="mt-2">Los formularios se cuentan en el servidor tras la aceptación del servicio de correo. Se consultan 90 días; el registro es de mejor esfuerzo y puede omitir acciones por bloqueos o fallos técnicos. No es directamente comparable con las cifras de Vercel, que utiliza otro método.</p>
              <p className="mt-2">{report.firstRecordedAt ? `Primer registro disponible: ${new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "medium" }).format(new Date(report.firstRecordedAt))}.` : "Todavía no hay registros. Esto no demuestra que no hayan existido consultas antes de activar el conteo."}</p>
            </aside>
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <caption className="p-4 text-left font-semibold">Visitas por día</caption>
                  <thead className="bg-slate-50"><tr><th scope="col" className="p-4">Día</th><th scope="col" className="p-4 text-right">Visitantes</th><th scope="col" className="p-4 text-right">Páginas vistas</th></tr></thead>
                  <tbody>{report.traffic.days.map((day) => <tr key={day.day} className="border-t border-slate-200"><td className="whitespace-nowrap p-4">{day.day}</td><td className="p-4 text-right tabular-nums">{format(day.visitors)}</td><td className="p-4 text-right tabular-nums">{format(day.pageViews)}</td></tr>)}</tbody>
                </table>
                {report.traffic.days.length === 0 && <p className="p-4 text-sm text-slate-500">Sin visitas registradas en este período.</p>}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <caption className="p-4 text-left font-semibold">10 páginas más vistas</caption>
                  <thead className="bg-slate-50"><tr><th scope="col" className="p-4">Página</th><th scope="col" className="p-4 text-right">Vistas</th></tr></thead>
                  <tbody>{report.traffic.pages.map((page) => <tr key={page.path} className="border-t border-slate-200"><td className="max-w-xs break-words p-4">{page.path}</td><td className="p-4 text-right tabular-nums">{format(page.pageViews)}</td></tr>)}</tbody>
                </table>
                {report.traffic.pages.length === 0 && <p className="p-4 text-sm text-slate-500">Sin páginas registradas en este período.</p>}
              </div>
            </div>
            {report.days.length > 0 && <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <caption className="p-4 text-left font-semibold">Actividad diaria registrada</caption>
                <thead className="bg-slate-50"><tr><th className="p-4" scope="col">Día</th><th className="p-4" scope="col">Canal / acción</th><th className="p-4 text-right" scope="col">Cantidad</th></tr></thead>
                <tbody>{report.days.map((row) => <tr key={`${row.day}-${row.event}`} className="border-t border-slate-200"><td className="whitespace-nowrap p-4 tabular-nums">{row.day}</td><td className="p-4">{labels[row.event]}</td><td className="p-4 text-right tabular-nums">{format(row.actions)}</td></tr>)}</tbody>
              </table>
            </div>}
          </section>
        )}
      </div>
    </main>
  );
}
