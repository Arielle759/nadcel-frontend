"use client";

import { FormEvent, useState } from "react";
import type { PaymentInput } from "@/hooks/useManagerAppointments";
import { usePaymentMethods } from "@/hooks/useReferenceLists";
import { formatCurrency } from "@/lib/currency";

interface Line {
  amount: string;
  method: string | null;
}

const MAX_LINES = 5;

// Clôture d'un rendez-vous réalisé : le gérant note le ou les paiements reçus
// au salon (par exemple 10 000 F en espèces et 5 000 F par Wave). Le premier
// montant est prérempli avec le prix prévu, qui n'est qu'indicatif.
export default function CloseAppointmentForm({
  appointmentId,
  defaultAmount,
  submitting,
  onSubmit,
  onCancel,
}: {
  appointmentId: number;
  defaultAmount: number;
  submitting: boolean;
  onSubmit: (payments: PaymentInput[]) => void;
  onCancel: () => void;
}) {
  const methods = usePaymentMethods();
  const [lines, setLines] = useState<Line[]>([{ amount: String(Math.round(defaultAmount)), method: null }]);
  const [error, setError] = useState<string | null>(null);

  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);

  function update(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payments: PaymentInput[] = [];
    for (const line of lines) {
      const value = Number(line.amount);
      if (!Number.isFinite(value) || value < 0) {
        setError("Indiquez des montants valides.");
        return;
      }
      if (value === 0) continue; // ligne vide ou prestation offerte
      if (!line.method) {
        setError("Choisissez le mode de chaque paiement.");
        return;
      }
      payments.push({ amount: value, payment_method: line.method });
    }
    setError(null);
    onSubmit(payments);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Clôturer le rendez-vous"
      className="flex flex-col gap-3 rounded-xl border border-sable/25 bg-sable/[0.06] px-4 py-3"
    >
      {lines.map((line, index) => {
        const amountId = `amount-${appointmentId}-${index}`;
        return (
          <div key={index} className="flex flex-wrap items-end gap-x-5 gap-y-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={amountId} className="text-xs font-semibold text-anthracite/75">
                {lines.length > 1 ? `Paiement ${index + 1}` : "Montant encaissé"}
              </label>
              <div className="flex items-center rounded-lg border border-sable/35 bg-white focus-within:border-brand-soft focus-within:ring-4 focus-within:ring-sable/10">
                <input
                  id={amountId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={500}
                  required
                  value={line.amount}
                  onChange={(e) => update(index, { amount: e.target.value })}
                  className="w-28 rounded-lg bg-transparent px-3 py-1.5 text-sm outline-none"
                />
                <span className="pr-3 text-xs text-anthracite/75">F CFA</span>
              </div>
            </div>

            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-xs font-semibold text-anthracite/75">Payé par</legend>
              <div className="flex flex-wrap gap-1.5">
                {methods.map(({ code, name }) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={line.method === code}
                    onClick={() => update(index, { method: code })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      line.method === code
                        ? "border-brand bg-brand text-beige"
                        : "border-sable/40 bg-white text-anthracite/75 hover:border-brand-soft"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </fieldset>

            {lines.length > 1 && (
              <button
                type="button"
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-anthracite/75 hover:bg-sable/10"
              >
                Retirer
              </button>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        {lines.length < MAX_LINES && (
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { amount: "", method: null }])}
            className="rounded-lg border border-brand/30 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/5"
          >
            + Autre paiement
          </button>
        )}
        {lines.length > 1 && <span className="text-xs text-anthracite/75">Total : {formatCurrency(total)}</span>}

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs font-medium text-anthracite/75 hover:bg-sable/10">
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-beige transition-colors hover:bg-brand-soft disabled:opacity-50"
          >
            {submitting ? "Enregistrement..." : "Valider la clôture"}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
