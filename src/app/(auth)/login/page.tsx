"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { homePathFor, login } from "@/lib/auth";
import { nextUrlForBookingDraft } from "@/lib/bookingDraft";
import PasswordField from "@/components/PasswordField";
import AuthShell from "@/components/AuthShell";
import { ui } from "@/lib/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await login({ email, password });
      // Chacun arrive dans son espace ; tout compte qui a le rôle client (un
      // gérant le garde aussi) et qui s'est connecté au milieu d'une
      // réservation la reprend d'abord.
      const home = homePathFor(user);
      const isClient = user?.roles?.some((r) => r.name === "client") ?? false;
      router.replace(isClient ? nextUrlForBookingDraft(home) : home);
    } catch {
      setError("E-mail ou mot de passe incorrect.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Bienvenue sur Nadcel"
      intro="Connectez-vous pour retrouver vos rendez-vous, ou l'espace de votre salon."
      image="/images/services/colorationtrois.jpg"
      quote="La beauté, simplement organisée."
      below={
        <div className={`${ui.surface} flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:flex-nowrap`}>
          <div>
            <p className="text-sm font-semibold text-brand">Vous avez un salon ?</p>
            <p className="text-sm text-anthracite/70">Gratuit, validé sous 48 h.</p>
          </div>
          <Link href="/devenir-partenaire" className={`${ui.buttonSecondary} shrink-0 px-5`}>
            Inscrire mon salon
          </Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className={`${ui.surface} flex flex-col gap-5 rounded-3xl p-6 sm:p-8`}>
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className={ui.label}>
            E-mail
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@exemple.com"
            className={ui.input}
          />
        </div>

        <PasswordField
          id="password"
          label="Mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <Link href="/mot-de-passe-oublie" className={`${ui.textLink} -mt-2 self-end text-sm`}>
          Mot de passe oublié ?
        </Link>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading} className={`${ui.buttonPrimary} mt-1 h-12 text-base`}>
          {loading ? "Connexion..." : "Se connecter"}
        </button>

        <p className="text-center text-sm text-anthracite/75">
          Pas encore de compte ?{" "}
          <Link href="/register" className={ui.textLink}>
            Créer un compte
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
