"use client";

import { FormEvent, useState } from "react";
import type { ManagerAppointment, PaymentInput } from "@/hooks/useManagerAppointments";
import { usePaymentMethods } from "@/hooks/useReferenceLists";
import { formatCurrency } from "@/lib/currency";

// Paiements d'un rendez-vous clôturé : liste, ajout d'un paiement reçu plus
// tard (solde) et annulation d'un paiement saisi par erreur. Un paiement
// annulé reste affiché barré : rien n'est effacé.
export default function AppointmentPayments({
  appointment,
  onAdd,
  onCancelPayment,
}: {
  appointment: ManagerAppointment;
  onAdd: (payment: PaymentInput) => Promise<void>;
  onCancelPayment: (paymentId: number) => Promise<void>;
}) {
  const methods = usePaymentMethods();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const payments = appointment.payments ?? [];

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Indiquez un montant valide.");
      return;
    }
    if (!method) {
      setError("Choisissez le mode de paiement.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({ amount: value, payment_method: method });
      setAdding(false);
      setAmount("");
      setMethod(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer le paiement.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: number) {
    setBusy(true);
    setError(null);
    try {
      await onCancelPayment(id);
      setConfirmId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'annuler le paiement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-sable/20 bg-beige/40 px-4 py-3 text-xs">
      <p className="font-semibold text-anthracite/80">Paiements</p>

      {payments.length === 0 && <p className="text-anthracite/75">Aucun paiement enregistré.</p>}

      <ul className="flex flex-col gap-1.5">
        {payments.map((p) => {
          const cancelled = p.status === "cancelled";
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-2">
              <span className={`font-semibold ${cancelled ? "text-anthracite/50 line-through" : "text-anthracite"}`}>
                {formatCurrency(Number(p.amount))}
              </span>
              <span className="text-anthracite/75">
                {p.method?.name ?? "Mode non précisé"},{" "}
                {new Date(p.paid_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
              </span>
              {cancelled && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-700">Annulé</span>}
              {!cancelled && confirmId !== p.id && (
                <button
                  type="button"
                  onClick={() => setConfirmId(p.id)}
                  className="rounded-lg px-2 py-1 font-medium text-anthracite/75 hover:bg-alert/10 hover:text-alert"
                >
                  Annuler ce paiement
                </button>
              )}
              {confirmId === p.id && (
                <span className="flex items-center gap-2">
                  <span className="text-anthracite/75">Paiement saisi par erreur ?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => cancel(p.id)}
                    className="rounded-lg bg-alert px-2.5 py-1 font-semibold text-white disabled:opacity-50"
                  >
                    Oui, annuler
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)} className="rounded-lg px-2 py-1 text-anthracite/75 hover:bg-sable/10">
                    Non
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="self-start rounded-lg border border-brand/30 px-3 py-1.5 font-semibold text-brand hover:bg-brand/5"
        >
          + Ajouter un paiement
        </button>
      ) : (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3" aria-label="Ajouter un paiement">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-anthracite/75">Montant</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={500}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-28 rounded-lg border border-sable/35 bg-white px-3 py-1.5 text-sm outline-none focus:border-brand-soft"
            />
          </label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode de paiement">
            {methods.map(({ code, name }) => (
              <button
                key={code}
                type="button"
                aria-pressed={method === code}
                onClick={() => setMethod(code)}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  method === code ? "border-brand bg-brand text-beige" : "border-sable/40 bg-white text-anthracite/75"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-beige disabled:opacity-50">
            Enregistrer
          </button>
          <button type="button" onClick={() => setAdding(false)} className="rounded-lg px-2.5 py-1.5 text-anthracite/75 hover:bg-sable/10">
            Annuler
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
