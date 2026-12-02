"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import ImageUploadInput from "@/components/ImageUploadInput";
import { ui } from "@/lib/ui";
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_GROUPS } from "@/lib/serviceCategories";

export interface ServiceFormValues {
  name: string;
  description: string;
  price: number;
  duration: number;
  category: string;
  image: File | null;
}

// Valeur technique de l'option « Autre catégorie » (saisie libre).
const OTHER = "__autre__";
// Jusqu'à 10 h : certaines coiffures (tresses, nattes, locks) prennent une journée.
const DURATIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480, 540, 600];

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m}`;
}

export default function ServiceForm({
  initial,
  currentImageUrl,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<Omit<ServiceFormValues, "image">>;
  currentImageUrl?: string;
  submitLabel: string;
  onSubmit: (values: ServiceFormValues) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price !== undefined ? String(initial.price) : "");
  const [duration, setDuration] = useState(String(initial?.duration ?? 30));
  const [category, setCategory] = useState(initial?.category ?? "");
  // Catégorie d'un service existant qui n'est pas dans la liste : on la garde
  // comme option, pour ne pas obliger le gérant à la changer.
  const initialCategory = initial?.category?.trim() ?? "";
  const legacyCategory = initialCategory && !SERVICE_CATEGORIES.includes(initialCategory) ? initialCategory : "";
  const [customMode, setCustomMode] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Catalogue commun des services : un nom déjà utilisé par d'autres salons
  // est proposé pendant la saisie, pour éviter les doublons. Le service du
  // catalogue garde sa catégorie.
  const [catalog, setCatalog] = useState<{ id: number; name: string; category: string }[]>([]);
  useEffect(() => {
    let alive = true;
    api
      .get<{ id: number; name: string; category: string }[]>("/catalog-services")
      .then(({ data }) => alive && Array.isArray(data) && setCatalog(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const catalogMatch = catalog.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());

  function handleNameChange(value: string) {
    setName(value);
    const match = catalog.find((c) => c.name.trim().toLowerCase() === value.trim().toLowerCase());
    if (match) {
      setCustomMode(!SERVICE_CATEGORIES.includes(match.category));
      setCategory(match.category);
    }
  }

  const durationOptions = DURATIONS.includes(Number(duration)) ? DURATIONS : [...DURATIONS, Number(duration)].sort((a, b) => a - b);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        price: Math.round(Number(price)),
        duration: Number(duration),
        category: category.trim(),
        image,
      });
      setMessage({ ok: true, text: "Service enregistré." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Enregistrement impossible." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${ui.surface} flex flex-col gap-5 p-6 sm:p-8`}>
      <div className="flex flex-col gap-2">
        <label htmlFor="name" className={ui.label}>
          Nom du service
        </label>
        <input
          id="name"
          required
          list="catalog-services"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="Tresses box braids"
          aria-describedby="name-hint"
          className={ui.input}
        />
        <datalist id="catalog-services">
          {catalog.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
        <p id="name-hint" className="text-xs text-anthracite/75">
          {catalogMatch
            ? `Service déjà présent dans le catalogue (${catalogMatch.category}) : votre salon le proposera avec son propre prix et sa propre durée.`
            : "Choisissez de préférence un nom proposé : un même service est partagé par tous les salons qui l'offrent."}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="category" className={ui.label}>
            Catégorie
          </label>
          <select
            id="category"
            required
            value={customMode ? OTHER : category}
            onChange={(e) => {
              if (e.target.value === OTHER) {
                setCustomMode(true);
                setCategory("");
              } else {
                setCustomMode(false);
                setCategory(e.target.value);
              }
            }}
            className={ui.input}
          >
            <option value="" disabled>
              Choisir une catégorie
            </option>
            {legacyCategory && (
              <optgroup label="Catégorie actuelle">
                <option value={legacyCategory}>{legacyCategory}</option>
              </optgroup>
            )}
            {SERVICE_CATEGORY_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={OTHER}>Autre catégorie…</option>
          </select>
          {customMode && (
            <input
              id="category-other"
              required
              autoFocus
              aria-label="Nom de la catégorie"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Nom de la catégorie"
              className={ui.input}
            />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="price" className={ui.label}>
            Prix (F CFA)
          </label>
          <input
            id="price"
            type="number"
            inputMode="numeric"
            min="0"
            step="500"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="15000"
            className={ui.input}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="duration" className={ui.label}>
            Durée
          </label>
          <select
            id="duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            aria-describedby={Number(duration) >= 300 ? "duration-hint" : undefined}
            className={ui.input}
          >
            {durationOptions.map((d) => (
              <option key={d} value={d}>
                {durationLabel(d)}
              </option>
            ))}
          </select>
          {Number(duration) >= 300 && (
            <p id="duration-hint" className="text-xs text-anthracite/70">
              Les clientes ne verront que les heures de début qui permettent de finir avant la fermeture du salon.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="description" className={ui.label}>
          Description
        </label>
        <textarea
          id="description"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ce que comprend le service, les produits utilisés..."
          className={ui.textarea}
        />
      </div>

      <ImageUploadInput currentImageUrl={currentImageUrl} onChange={setImage} />

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={saving} className={ui.buttonPrimary}>
          {saving ? "Enregistrement..." : submitLabel}
        </button>
        {message && (
          <p role="status" className={`text-sm font-medium ${message.ok ? "text-brand" : "text-red-700"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
