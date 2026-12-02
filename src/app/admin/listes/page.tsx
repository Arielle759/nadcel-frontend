"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import ManagerPage from "@/components/manager/ManagerPage";
import { api, toErrorMessage } from "@/lib/api";
import { ui } from "@/lib/ui";

// Canaux de réservation et modes de paiement : l'administrateur consulte la
// liste, ajoute un élément, le renomme, le désactive ou le réactive. Rien
// n'est supprimé : les anciens rendez-vous et paiements gardent leur valeur.

interface Item {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  is_online?: boolean;
}

function ReferenceList({ title, description, endpoint, addLabel }: { title: string; description: string; endpoint: string; addLabel: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Item[]>(`/admin/${endpoint}`);
      setItems(data);
    } catch (err) {
      setMessage({ ok: false, text: toErrorMessage(err, "Chargement impossible.") });
    }
  }, [endpoint]);

  useEffect(() => {
    let alive = true;
    api
      .get<Item[]>(`/admin/${endpoint}`)
      .then(({ data }) => alive && setItems(data))
      .catch((err) => alive && setMessage({ ok: false, text: toErrorMessage(err, "Chargement impossible.") }));
    return () => {
      alive = false;
    };
  }, [endpoint]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await load();
      setMessage({ ok: true, text: success });
      return true;
    } catch (err) {
      setMessage({ ok: false, text: toErrorMessage(err, "Action impossible.") });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    if (await run(() => api.post(`/admin/${endpoint}`, { name: newName.trim() }), `« ${newName.trim()} » ajouté.`)) setNewName("");
  }

  async function rename(e: FormEvent, item: Item) {
    e.preventDefault();
    if (await run(() => api.patch(`/admin/${endpoint}/${item.id}`, { name: editName.trim() }), "Nom modifié.")) setEditingId(null);
  }

  return (
    <section className={`${ui.surface} flex flex-col gap-4 p-6`} aria-labelledby={`${endpoint}-title`}>
      <div>
        <h2 id={`${endpoint}-title`} className="text-lg font-semibold text-brand">
          {title}
        </h2>
        <p className="text-sm text-anthracite/75">{description}</p>
      </div>

      {items === null ? (
        <p className="text-sm text-anthracite/75">Chargement…</p>
      ) : (
        <ul className="divide-y divide-sable/15">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 py-2.5">
              {editingId === item.id ? (
                <form onSubmit={(e) => rename(e, item)} className="flex flex-1 flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`edit-${endpoint}-${item.id}`}>
                    Nouveau nom
                  </label>
                  <input
                    id={`edit-${endpoint}-${item.id}`}
                    required
                    maxLength={60}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={`${ui.input} h-10 max-w-xs`}
                  />
                  <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-beige disabled:opacity-50">
                    Enregistrer
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className="rounded-lg px-2.5 py-1.5 text-xs text-anthracite/75 hover:bg-sable/10">
                    Annuler
                  </button>
                </form>
              ) : (
                <>
                  <span className={`flex-1 font-medium ${item.is_active ? "text-anthracite" : "text-anthracite/50"}`}>
                    {item.name}
                    {item.is_online && <span className="ml-2 text-xs text-anthracite/75">(réservation sur NADCEL)</span>}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      item.is_active ? "bg-vif-vert-bg text-vif-vert-ink" : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {item.is_active ? "Actif" : "Désactivé"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditName(item.name);
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand hover:bg-brand/5"
                  >
                    Modifier
                  </button>
                  {!item.is_online &&
                    (item.is_active ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => api.patch(`/admin/${endpoint}/${item.id}/deactivate`), `« ${item.name} » désactivé.`)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-50"
                      >
                        Désactiver
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => api.patch(`/admin/${endpoint}/${item.id}/activate`), `« ${item.name} » réactivé.`)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand hover:bg-brand/5 disabled:opacity-50"
                      >
                        Réactiver
                      </button>
                    ))}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-3 border-t border-sable/15 pt-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={`new-${endpoint}`} className={ui.label}>
            {addLabel}
          </label>
          <input
            id={`new-${endpoint}`}
            maxLength={60}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className={`${ui.input} max-w-sm`}
          />
        </div>
        <button type="submit" disabled={busy || !newName.trim()} className="rounded-full bg-brand px-5 py-3 text-sm font-semibold text-beige disabled:opacity-50">
          Ajouter
        </button>
      </form>

      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-vif-vert-ink" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

export default function Page() {
  return (
    <ManagerPage
      title="Canaux et paiements"
      description="Les canaux par lesquels les salons reçoivent des rendez-vous et les modes de paiement qu'ils peuvent noter."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <ReferenceList
          title="Canaux de réservation"
          description="Proposés au gérant quand il saisit un rendez-vous reçu hors de NADCEL."
          endpoint="channels"
          addLabel="Nouveau canal"
        />
        <ReferenceList
          title="Modes de paiement"
          description="Proposés au gérant quand il enregistre un paiement."
          endpoint="payment-methods"
          addLabel="Nouveau mode de paiement"
        />
      </div>
    </ManagerPage>
  );
}
