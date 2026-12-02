"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarX2, Search } from "lucide-react";
import {
  AppointmentStatus,
  ManagerAppointment,
  PaymentInput,
  useManagerAppointments,
} from "@/hooks/useManagerAppointments";
import CloseAppointmentForm from "@/components/manager/CloseAppointmentForm";
import OfflineAppointmentForm from "@/components/manager/OfflineAppointmentForm";
import WhatsAppReminderButton from "@/components/manager/WhatsAppReminderButton";
import { appointmentClientName, bookingSourceLabel } from "@/lib/bookingSources";
import { ui } from "@/lib/ui";
import AppointmentPayments from "@/components/manager/AppointmentPayments";
import Toast from "@/components/Toast";
import { useToast } from "@/hooks/useToast";
import { formatCurrency } from "@/lib/currency";
import { formatDuration } from "@/components/manager/activityFormat";

type Tab = "to_close" | "upcoming" | "completed" | "cancelled" | "all";

const TABS: { key: Tab; label: string }[] = [
  { key: "to_close", label: "À clôturer" },
  { key: "upcoming", label: "À venir" },
  { key: "completed", label: "Terminés" },
  { key: "cancelled", label: "Annulés" },
  { key: "all", label: "Tous" },
];

const OPEN_STATUSES: AppointmentStatus[] = ["pending", "confirmed", "in_progress"];

function isOpen(a: ManagerAppointment): boolean {
  return OPEN_STATUSES.includes(a.status);
}

function belongsTo(tab: Tab, a: ManagerAppointment, now: number): boolean {
  const start = new Date(a.scheduled_at).getTime();
  switch (tab) {
    case "to_close":
      return isOpen(a) && start <= now;
    case "upcoming":
      return isOpen(a) && start > now;
    case "completed":
      return a.status === "completed";
    case "cancelled":
      return a.status === "cancelled" || a.status === "no_show";
    default:
      return true;
  }
}

// Comparaison insensible à la casse et aux accents (« Aminata » = « aminata », « tresse » = « tressé »).
function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string, now: number): string {
  const date = new Date(iso);
  const today = new Date(now);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(date) - startOf(today)) / 86_400_000);
  const formatted = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const relative = diff === 0 ? "Aujourd'hui" : diff === 1 ? "Demain" : diff === -1 ? "Hier" : null;
  return relative ? `${relative}, ${formatted}` : formatted;
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}


export default function ManagerAppointmentsPage() {
  const { getAppointments, updateAppointmentStatus, completeAppointment, addPayment, cancelPayment } = useManagerAppointments();
  const [appointments, setAppointments] = useState<ManagerAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [closingId, setClosingId] = useState<number | null>(null);
  const [cancelingId, setCancelingId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab | null>(null); // null : onglet choisi automatiquement
  const [query, setQuery] = useState("");
  // « Nouveau rendez-vous » depuis le tableau de bord ouvre directement le formulaire.
  const [creating, setCreating] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("nouveau")
  );
  // Heure de référence prise au chargement : un rendez-vous ne se clôture qu'après son début.
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const { message: toastMessage, showToast } = useToast();

  useEffect(() => {
    let isMounted = true;

    // Agenda de travail : un mois passé (à clôturer, terminés) et tout ce qui est
    // à venir, pour qu'aucune demande lointaine n'échappe au gérant.
    const today = new Date();
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
    getAppointments({ from })
      .then((data) => {
        if (isMounted) {
          setAppointments(data);
          setLoadedAt(Date.now());
        }
      })
      .catch(() => {
        if (isMounted) setError("Impossible de charger les rendez-vous.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [getAppointments]);

  const now = loadedAt ?? 0;

  const counts = useMemo(() => {
    const result = {} as Record<Tab, number>;
    for (const { key } of TABS) {
      result[key] = appointments.filter((a) => belongsTo(key, a, now)).length;
    }
    return result;
  }, [appointments, now]);

  // Par défaut : ce qui demande une action (à clôturer), sinon les prochains rendez-vous.
  const activeTab: Tab = tab ?? (counts.to_close > 0 ? "to_close" : "upcoming");

  const groups = useMemo(() => {
    const needle = normalize(query.trim());
    const filtered = appointments
      .filter((a) => belongsTo(activeTab, a, now))
      .filter(
        (a) =>
          !needle ||
          normalize(`${appointmentClientName(a)} ${a.client_phone ?? ""} ${a.service?.name ?? ""}`).includes(needle)
      )
      .sort((a, b) => {
        const diff = new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
        return activeTab === "upcoming" ? diff : -diff;
      });

    const byDay = new Map<string, ManagerAppointment[]>();
    for (const a of filtered) {
      const key = dayKey(a.scheduled_at);
      byDay.set(key, [...(byDay.get(key) ?? []), a]);
    }
    return [...byDay.values()];
  }, [appointments, activeTab, query, now]);

  // On affiche les rendez-vous par paquets de 30 : une longue liste reste légère à parcourir.
  const PAGE = 30;
  // Le compteur repart à 30 dès qu'on change d'onglet ou de recherche.
  const listKey = `${activeTab}|${query}`;
  const [more, setMore] = useState({ key: listKey, limit: PAGE });
  const limit = more.key === listKey ? more.limit : PAGE;
  const total = groups.reduce((n, g) => n + g.length, 0);
  const shownGroups = useMemo(() => {
    const out: ManagerAppointment[][] = [];
    let left = limit;
    for (const g of groups) {
      if (left <= 0) break;
      out.push(g.slice(0, left));
      left -= g.length;
    }
    return out;
  }, [groups, limit]);

  function replace(updated: ManagerAppointment) {
    setAppointments((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
  }

  async function handleStatusChange(id: number, status: AppointmentStatus) {
    setUpdatingId(id);
    try {
      const updated = await updateAppointmentStatus(id, status);
      replace(updated);
      setCancelingId(null);
      const cancelledMessage = updated.client ? "Rendez-vous annulé. La cliente a été prévenue par e-mail." : "Rendez-vous annulé.";
      showToast(
        status === "confirmed"
          ? "Rendez-vous confirmé."
          : status === "no_show"
            ? "Absence enregistrée."
            : status === "in_progress"
              ? "Arrivée enregistrée : clôturez après la prestation."
              : cancelledMessage,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleClose(id: number, payments: PaymentInput[]) {
    setUpdatingId(id);
    try {
      replace(await completeAppointment(id, payments));
      setClosingId(null);
      showToast("Rendez-vous clôturé et paiement enregistré.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de clôturer le rendez-vous.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-5 py-8 sm:px-10 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-brand sm:text-4xl">Rendez-vous</h1>
          <p className="mt-1 text-sm text-anthracite/70">
            Après chaque rendez-vous, clôturez le rendez-vous en notant le paiement reçu sur place.
          </p>
        </div>
        {!creating && (
          <button type="button" onClick={() => setCreating(true)} className={ui.buttonPrimary}>
            Nouveau rendez-vous
          </button>
        )}
      </div>

      {creating && (
        <OfflineAppointmentForm
          onCancel={() => setCreating(false)}
          onCreated={(created) => {
            setAppointments((prev) => [created, ...prev]);
            setCreating(false);
            setTab("upcoming");
            setLoadedAt(Date.now());
            showToast(`Rendez-vous de ${appointmentClientName(created)} enregistré.`);
          }}
        />
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filtrer les rendez-vous" className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(90,50,35,0.05),0_8px_24px_rgba(90,50,35,0.07)]">
          {TABS.map(({ key, label }) => {
            const active = activeTab === key;
            const alert = key === "to_close" && counts.to_close > 0;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(key)}
                className={`flex min-h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                  active ? "bg-brand text-beige shadow-sm" : "text-anthracite/70 hover:bg-sable/10"
                }`}
              >
                {label}
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold ${
                    active ? "bg-beige/20 text-beige" : alert ? "bg-champagne/20 text-champagne" : "bg-sable/15 text-anthracite/75"
                  }`}
                >
                  {loading ? "…" : counts[key]}
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative w-full lg:w-72">
          <span className="sr-only">Rechercher un client ou un service</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-anthracite/75" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Client ou service"
            className="h-11 w-full rounded-full bg-white pl-9 pr-4 text-sm outline-none shadow-[0_1px_2px_rgba(90,50,35,0.06),0_0_0_1px_rgba(90,50,35,0.10)] focus:shadow-[0_0_0_2px_var(--color-brand)]"
          />
        </label>
      </div>

      {loading && (
        <div className="flex flex-col gap-2" aria-label="Chargement des rendez-vous" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-16 animate-pulse rounded-2xl bg-sable/15" />
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {!loading && !error && groups.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-white py-12 text-center shadow-[0_1px_2px_rgba(90,50,35,0.05),0_8px_24px_rgba(90,50,35,0.07)]">
          <CalendarX2 size={28} className="text-anthracite/30" aria-hidden="true" />
          <p className="font-medium text-anthracite/75">
            {query ? "Aucun rendez-vous ne correspond à votre recherche." : emptyMessage(activeTab)}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-5">
        {shownGroups.map((group) => (
          <section key={dayKey(group[0].scheduled_at)} aria-label={dayLabel(group[0].scheduled_at, now)}>
            <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-anthracite/80">
              <span className="first-letter:uppercase">{dayLabel(group[0].scheduled_at, now)}</span>
              <span className="font-normal text-anthracite/75">
                ({group.length})
              </span>
            </h2>
            <ul className="divide-y divide-sable/15 overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(90,50,35,0.05),0_8px_24px_rgba(90,50,35,0.07)]">
              {group.map((a) => (
                <AppointmentRow
                  key={a.id}
                  appointment={a}
                  now={now}
                  busy={updatingId === a.id}
                  closing={closingId === a.id}
                  canceling={cancelingId === a.id}
                  onConfirm={() => handleStatusChange(a.id, "confirmed")}
                  onStartClose={() => {
                    setCancelingId(null);
                    setClosingId(a.id);
                  }}
                  onClose={(payments) => handleClose(a.id, payments)}
                  onAddPayment={async (payment) => {
                    replace(await addPayment(a.id, payment));
                    showToast("Paiement enregistré.");
                  }}
                  onCancelPayment={async (paymentId) => {
                    replace(await cancelPayment(a.id, paymentId));
                    showToast("Paiement annulé.");
                  }}
                  onStopClose={() => setClosingId(null)}
                  onAskCancel={() => {
                    setClosingId(null);
                    setCancelingId(a.id);
                  }}
                  onCancel={() => handleStatusChange(a.id, "cancelled")}
                  onNoShow={() => handleStatusChange(a.id, "no_show")}
                  onArrived={() => handleStatusChange(a.id, "in_progress")}
                  onKeep={() => setCancelingId(null)}
                  onReminderSent={(updated) => replace({ ...a, reminder_sent_at: updated.reminder_sent_at })}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {total > limit && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-anthracite/75">{limit} rendez-vous affichés sur {total}</p>
          <button type="button" onClick={() => setMore({ key: listKey, limit: limit + PAGE })} className={ui.buttonSecondary}>
            Afficher {Math.min(PAGE, total - limit)} de plus
          </button>
        </div>
      )}

      {appointments.length >= 100 && (
        <p className="text-xs text-anthracite/75">Affichage des 100 rendez-vous les plus récents.</p>
      )}

      <Toast message={toastMessage} />
    </main>
  );
}

function emptyMessage(tab: Tab): string {
  switch (tab) {
    case "to_close":
      return "Tout est à jour : aucun rendez-vous passé en attente de clôture.";
    case "upcoming":
      return "Aucun rendez-vous à venir pour le moment.";
    case "completed":
      return "Aucun rendez-vous terminé pour l'instant.";
    case "cancelled":
      return "Aucun rendez-vous annulé.";
    default:
      return "Aucun rendez-vous enregistré.";
  }
}

function StatusPill({ appointment, now }: { appointment: ManagerAppointment; now: number }) {
  const past = new Date(appointment.scheduled_at).getTime() <= now;
  const { label, className } = (() => {
    if (appointment.status === "in_progress") return { label: "Cliente arrivée", className: "bg-vif-vert-bg text-vif-vert-ink" };
    if (isOpen(appointment) && past) return { label: "À clôturer", className: "bg-vif-ciel-bg text-vif-ciel-ink" };
    switch (appointment.status) {
      case "pending":
        return { label: "À confirmer", className: "bg-vif-ambre-bg text-vif-ambre-ink" };
      case "completed":
        return { label: "Terminé", className: "bg-vif-lilas-bg text-vif-lilas-ink" };
      case "cancelled":
        return appointment.cancelled_late
          ? { label: "Annulé tardivement", className: "bg-vif-corail-bg text-vif-corail-ink" }
          : { label: "Annulé", className: "bg-vif-corail-bg text-vif-corail-ink" };
      case "no_show":
        return appointment.no_show_detected_at
          ? { label: "Absente (auto)", className: "bg-red-100 text-red-800" }
          : { label: "Absente", className: "bg-red-100 text-red-800" };
      default:
        return { label: "Confirmé", className: "bg-vif-vert-bg text-vif-vert-ink" };
    }
  })();

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      {label}
    </span>
  );
}

function AppointmentRow({
  appointment: a,
  now,
  busy,
  closing,
  canceling,
  onConfirm,
  onStartClose,
  onClose,
  onAddPayment,
  onCancelPayment,
  onStopClose,
  onAskCancel,
  onCancel,
  onNoShow,
  onArrived,
  onKeep,
  onReminderSent,
}: {
  appointment: ManagerAppointment;
  now: number;
  busy: boolean;
  closing: boolean;
  canceling: boolean;
  onConfirm: () => void;
  onStartClose: () => void;
  onClose: (payments: PaymentInput[]) => void;
  onAddPayment: (payment: PaymentInput) => Promise<void>;
  onCancelPayment: (paymentId: number) => Promise<void>;
  onStopClose: () => void;
  onAskCancel: () => void;
  onCancel: () => void;
  onNoShow: () => void;
  onArrived: () => void;
  onKeep: () => void;
  onReminderSent: (updated: ManagerAppointment) => void;
}) {
  const [showPayments, setShowPayments] = useState(false);
  const started = new Date(a.scheduled_at).getTime() <= now;
  // Arrivée signalable à partir de 30 min avant l'heure prévue (règle du serveur).
  const arrivalWindow = new Date(a.scheduled_at).getTime() - 30 * 60 * 1000 <= now;
  const open = isOpen(a);
  const cancelled = a.status === "cancelled" || a.status === "no_show";

  return (
    <li className={`flex flex-col gap-3 px-4 py-3 sm:px-5 ${cancelled ? "opacity-60" : ""}`}>
      <div className="grid grid-cols-[4.5rem_1fr] items-center gap-x-4 gap-y-2 md:grid-cols-[4.5rem_minmax(0,1fr)_10rem_8rem_17rem]">
        <div className="leading-tight">
          <p className={`text-base font-semibold text-brand ${cancelled ? "line-through" : ""}`}>{timeLabel(a.scheduled_at)}</p>
          {a.duration > 0 && <p className="text-xs text-anthracite/75">{formatDuration(a.duration)}</p>}
        </div>

        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-anthracite">{appointmentClientName(a)}</span>
            {a.source && a.source !== "online" && (
              <span className="shrink-0 rounded-full bg-beige px-2 py-0.5 text-[11px] font-semibold text-anthracite/75">
                {bookingSourceLabel(a.source)}
              </span>
            )}
          </p>
          <p className="truncate text-sm text-anthracite/75">
            {a.service?.name ?? "Service"}
            {!a.client && a.client_phone && (
              <>
                {", "}
                <a href={`tel:${a.client_phone.replace(/\s+/g, "")}`} className="font-medium text-brand hover:text-brand-soft">
                  {a.client_phone}
                </a>
              </>
            )}
          </p>
        </div>

        <p className="col-start-2 truncate text-sm text-anthracite/75 md:col-start-auto">
          <span className="md:hidden">Avec </span>
          {a.employee?.name ?? "Non attribué"}
        </p>

        <div className="col-start-2 md:col-start-auto">
          <StatusPill appointment={a} now={now} />
        </div>

        <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 md:col-span-1">
          {a.status === "completed" && (
            <button
              type="button"
              onClick={() => setShowPayments((v) => !v)}
              aria-expanded={showPayments}
              className="text-sm font-medium text-anthracite/75 underline-offset-2 hover:underline"
            >
              {formatCurrency(Number(a.amount_paid ?? 0))}
              {paymentMethodsLabel(a) && <span className="text-anthracite/75"> par {paymentMethodsLabel(a)}</span>}
            </button>
          )}

          {open && !started && !a.client && a.client_phone && !closing && !canceling && (
            <WhatsAppReminderButton appointment={a} compact onSent={(updated) => onReminderSent(updated)} />
          )}

          {open && !closing && !canceling && (
            <>
              {a.status === "pending" && !started && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onConfirm}
                  className="rounded-lg border border-brand/30 px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand/5 disabled:opacity-50"
                >
                  Confirmer
                </button>
              )}
              {a.status === "confirmed" && arrivalWindow && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onArrived}
                  className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-beige transition-colors hover:bg-brand-soft disabled:opacity-50"
                >
                  Arrivée
                </button>
              )}
              {started && a.status !== "confirmed" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onStartClose}
                  className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-beige transition-colors hover:bg-brand-soft disabled:opacity-50"
                >
                  Clôturer
                </button>
              )}
              {started && a.status === "confirmed" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onNoShow}
                  className="rounded-lg border border-red-800/30 px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  Absente
                </button>
              )}
              {a.status !== "in_progress" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onAskCancel}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-anthracite/75 transition-colors hover:bg-alert/10 hover:text-alert disabled:opacity-50"
                >
                  Annuler
                </button>
              )}
            </>
          )}

          {a.status === "no_show" && !closing && (
            <button
              type="button"
              disabled={busy}
              onClick={onArrived}
              title="Cliente arrivée en retard ou absence enregistrée par erreur : la signaler arrivée"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-anthracite/75 transition-colors hover:bg-sable/10 disabled:opacity-50"
            >
              Elle est venue
            </button>
          )}

          {canceling && (
            <span className="flex items-center gap-2 text-xs">
              <span className="text-anthracite/70">Annuler ce rendez-vous ?</span>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="rounded-lg bg-alert px-3 py-1.5 font-semibold text-white transition-colors hover:brightness-95 disabled:opacity-50"
              >
                Oui, annuler
              </button>
              <button type="button" onClick={onKeep} className="rounded-lg px-2.5 py-1.5 font-medium text-anthracite/75 hover:bg-sable/10">
                Non
              </button>
            </span>
          )}
        </div>
      </div>

      {a.status === "completed" && showPayments && (
        <AppointmentPayments appointment={a} onAdd={onAddPayment} onCancelPayment={onCancelPayment} />
      )}

      {closing && (
        <CloseAppointmentForm
          appointmentId={a.id}
          defaultAmount={Number(a.price)}
          submitting={busy}
          onSubmit={onClose}
          onCancel={onStopClose}
        />
      )}
    </li>
  );
}

// Modes des paiements valides, sans doublon (« Espèces, Wave »).
function paymentMethodsLabel(a: ManagerAppointment): string {
  const names = (a.payments ?? [])
    .filter((p) => p.status === "valid" && p.method)
    .map((p) => p.method!.name);
  return Array.from(new Set(names)).join(", ");
}
