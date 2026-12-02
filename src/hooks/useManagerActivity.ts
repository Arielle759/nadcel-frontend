import type { BookingSource } from "@/hooks/useManagerAppointments";
import { useEffect, useState } from "react";
import { api, toErrorMessage } from "@/lib/api";

export type ActivityPeriod = "month" | "quarter" | "year";
export type DayPart = "matin" | "apres_midi" | "soir";

export interface ActivityTopService {
  service_id: number;
  name: string;
  count: number;
  share: number;
  revenue: number;
  previous_count: number;
  trend: number | null;
}

export interface ActivityMonth {
  month: string; // YYYY-MM
  total: number;
  revenue: number;
  by_service: Record<string, number>;
  is_partial: boolean;
}

export interface ActivityBusySlot {
  day: number; // 1 = lundi … 7 = dimanche
  part: DayPart;
  count: number;
}

export interface ActivityEmployee {
  employee_id: number;
  name: string;
  count: number;
  revenue: number;
}

export interface ActivityPaymentMethod {
  method: string;
  label?: string;
  count: number;
  amount: number;
  share: number;
}

export interface ActivityForecast {
  month: string;
  expected: number | null;
  method: "seasonal" | "moving_average" | "insufficient_data";
  months_of_history: number;
  peak_month: { month: string; total: number } | null;
}

export interface ActivityTopClient {
  name: string;
  phone: string | null;
  has_account: boolean;
  visits: number;
  spent: number;
  last_visit: string;
}

export interface ActivityAudienceGroup {
  label: string;
  clients: number;
  visits: number;
  top_service: string | null;
}

// Profil de la clientèle (clientes avec compte) : totaux seulement, aucune donnée individuelle.
export interface ActivityAudience {
  clients: number;
  gender: ActivityAudienceGroup[];
  gender_unknown: number;
  age_groups: ActivityAudienceGroup[];
  age_unknown: number;
  average_age: number | null;
  clients_without_account: number;
}

export interface ManagerActivity {
  period: { key: ActivityPeriod; days: number; start: string; end: string };
  totals: {
    completed: number;
    revenue: number;
    previous_completed: number;
    previous_revenue: number;
    trend: number | null;
  };
  top_services: ActivityTopService[];
  monthly: ActivityMonth[];
  busy_slots: ActivityBusySlot[];
  employees: ActivityEmployee[];
  loyalty: { clients: number; returning: number; rate: number };
  // Clients les plus fidèles de la période (absent avec une ancienne API).
  top_clients?: ActivityTopClient[];
  payment_methods: ActivityPaymentMethod[];
  // Prestations réalisées par canal de réservation (absent des anciennes réponses de l'API).
  sources?: { source: BookingSource; label?: string; count: number; share: number }[];
  forecast: ActivityForecast;
  // Absent des anciennes réponses de l'API.
  audience?: ActivityAudience;
}

interface UseManagerActivityResult {
  data: ManagerActivity | null;
  loading: boolean;
  error: string | null;
}

interface FetchState {
  key: string | null; // période (et salon) auxquels correspond la dernière réponse
  data: ManagerActivity | null;
  error: string | null;
}

// salonId : un seul salon du gérant, ou null pour tous ses salons.
export function useManagerActivity(period: ActivityPeriod, salonId: number | null = null): UseManagerActivityResult {
  const [state, setState] = useState<FetchState>({ key: null, data: null, error: null });
  const key = `${period}:${salonId ?? "all"}`;

  useEffect(() => {
    let active = true;

    api
      .get<ManagerActivity>("/manager/stats/activity", { params: { period, ...(salonId ? { salon_id: salonId } : {}) } })
      .then(({ data }) => {
        if (active) setState({ key, data, error: null });
      })
      .catch((err) => {
        if (active) {
          setState((previous) => ({
            key,
            data: previous.data,
            error: toErrorMessage(err, "Impossible de charger l'activité du salon."),
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [period, salonId, key]);

  // Pendant le changement de période ou de salon, les anciennes données restent affichées.
  return { data: state.data, loading: state.key !== key, error: state.error };
}
