import { useEffect, useState } from "react";
import { api } from "@/lib/api";

// Listes gérées par l'administrateur (canaux de réservation, modes de
// paiement). Chargées une fois par page, avec une valeur de secours tant que
// l'API n'a pas répondu, pour que les formulaires restent utilisables.

export interface Channel {
  id: number;
  code: string;
  name: string;
  is_online: boolean;
  is_active: boolean;
}

export interface PaymentMethodItem {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
}

const FALLBACK_CHANNELS: Channel[] = [
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["tiktok", "TikTok"],
  ["phone", "Téléphone"],
  ["walk_in", "Sur place"],
].map(([code, name], i) => ({ id: i + 2, code, name, is_online: false, is_active: true }));

const FALLBACK_METHODS: PaymentMethodItem[] = [
  ["especes", "Espèces"],
  ["wave", "Wave"],
  ["orange_money", "Orange Money"],
].map(([code, name], i) => ({ id: i + 1, code, name, is_active: true }));

function useList<T>(url: string, fallback: T[]): T[] {
  const [items, setItems] = useState<T[]>(fallback);
  useEffect(() => {
    let alive = true;
    api
      .get<T[]>(url)
      .then(({ data }) => {
        if (alive && Array.isArray(data) && data.length > 0) setItems(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return items;
}

/** Canaux actifs saisissables par le salon (hors réservation en ligne). */
export function useOfflineChannels(): Channel[] {
  return useList<Channel>("/channels", FALLBACK_CHANNELS).filter((c) => !c.is_online);
}

/** Modes de paiement actifs. */
export function usePaymentMethods(): PaymentMethodItem[] {
  return useList<PaymentMethodItem>("/payment-methods", FALLBACK_METHODS);
}
