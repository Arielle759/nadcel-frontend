"use client";

import { ui } from "@/lib/ui";

// Sexe et date de naissance de la cliente : facultatifs, ils servent aux
// statistiques de fréquentation des salons (femmes / hommes, tranches d'âge).
export default function ClientDetailsFields({
  gender,
  birthDate,
  onGenderChange,
  onBirthDateChange,
}: {
  gender: string;
  birthDate: string;
  onGenderChange: (value: string) => void;
  onBirthDateChange: (value: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label htmlFor="gender" className={ui.label}>
          Sexe (facultatif)
        </label>
        <select id="gender" value={gender} onChange={(e) => onGenderChange(e.target.value)} className={ui.input}>
          <option value="">Non précisé</option>
          <option value="femme">Femme</option>
          <option value="homme">Homme</option>
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="birth-date" className={ui.label}>
          Date de naissance (facultatif)
        </label>
        <input
          id="birth-date"
          type="date"
          min="1900-01-01"
          max={today}
          autoComplete="bday"
          value={birthDate}
          onChange={(e) => onBirthDateChange(e.target.value)}
          className={ui.input}
        />
      </div>
    </div>
  );
}
