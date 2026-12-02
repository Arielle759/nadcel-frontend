import { useCallback, useState } from "react";
import { api, toErrorMessage } from "@/lib/api";
import type { Service } from "@/hooks/useServices";

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export type PaymentStatus = "unpaid" | "paid";
// Mode de paiement : code d'un mode géré par l'administrateur (espèces, Wave…).
export type PaymentMethod = string;
export type OnSitePaymentMethod = string;

/** Un paiement d'un rendez-vous (il peut y en avoir plusieurs). */
export interface AppointmentPayment {
  id: number;
  amount: string | number;
  status: "valid" | "cancelled";
  paid_at: string;
  method: { id: number; code: string; name: string } | null;
}

export interface PaymentInput {
  amount: number;
  payment_method: string;
}

export interface ManagerAppointmentClient {
  id: number;
  name: string;
  email: string;
}

// online : réservé par la cliente sur Nadcel ; les autres sont saisis par le salon.
// Code du canal ; la liste est gérée par l'administrateur.
export type BookingSource = string;
export type OfflineBookingSource = string;

export interface OfflineAppointmentData {
  salon_id: number;
  service_id: number;
  scheduled_at: string; // YYYY-MM-DDTHH:mm:00
  client_name: string;
  client_phone: string;
  source: OfflineBookingSource;
  notes?: string;
}

export interface ManagerAppointment {
  id: number;
  // null pour un rendez-vous saisi par le salon sans compte client.
  client: ManagerAppointmentClient | null;
  client_name: string | null;
  client_phone: string | null;
  source: BookingSource;
  reminder_sent_at: string | null;
  salon?: { id: number; name: string };
  service: Service;
  scheduled_at: string;
  duration: number; // minutes
  employee: { id: number; name: string } | null;
  status: AppointmentStatus;
  cancelled_late?: boolean;
  /** Absence détectée automatiquement (30 min sans arrivée). */
  no_show_detected_at?: string | null;
  price: string | number;
  payment_status: PaymentStatus;
  amount_paid: string | number | null;
  payments?: AppointmentPayment[];
}

interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
}

interface UseManagerAppointmentsResult {
  getAppointments: (window?: { from: Date; to?: Date }) => Promise<ManagerAppointment[]>;
  updateAppointmentStatus: (
    id: number | string,
    status: AppointmentStatus
  ) => Promise<ManagerAppointment>;
  completeAppointment: (id: number | string, payments: PaymentInput[]) => Promise<ManagerAppointment>;
  addPayment: (id: number | string, payment: PaymentInput) => Promise<ManagerAppointment>;
  cancelPayment: (appointmentId: number | string, paymentId: number) => Promise<ManagerAppointment>;
  createOfflineAppointment: (data: OfflineAppointmentData) => Promise<ManagerAppointment>;
  markReminderSent: (id: number | string) => Promise<ManagerAppointment>;
  loading: boolean;
  error: string | null;
}

export function useManagerAppointments(): UseManagerAppointmentsResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getAppointments = useCallback(async (window?: { from: Date; to?: Date }): Promise<ManagerAppointment[]> => {
    setLoading(true);
    setError(null);
    try {
      // Agenda du salon uniquement (sans les réservations personnelles du gérant).
      const { data } = await api.get<PaginatedResponse<ManagerAppointment>>("/appointments", {
        params: window
          ? { scope: "salon", per_page: 500, from: window.from.toISOString(), ...(window.to ? { to: window.to.toISOString() } : {}) }
          : { scope: "salon", per_page: 100 },
      });
      return data.data;
    } catch (err) {
      const message = toErrorMessage(err, "Impossible de charger les rendez-vous.");
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAppointmentStatus = useCallback(
    async (id: number | string, status: AppointmentStatus): Promise<ManagerAppointment> => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.put<ManagerAppointment>(`/appointments/${id}`, {
          status,
        });
        return data;
      } catch (err) {
        const message = toErrorMessage(err, "Impossible de mettre à jour le statut.");
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Clôture : la cliente est venue, le gérant note le ou les paiements reçus
  // au salon (par exemple une partie en espèces et le reste par Wave).
  // Sans paiement (prestation offerte), le rendez-vous est clôturé à 0 F.
  const completeAppointment = useCallback(
    async (id: number | string, payments: PaymentInput[]): Promise<ManagerAppointment> => {
      setLoading(true);
      setError(null);
      try {
        const body = payments.length > 0 ? { payments } : { amount_paid: 0, payment_method: "especes" };
        const { data } = await api.patch<ManagerAppointment>(`/appointments/${id}/complete`, body);
        return data;
      } catch (err) {
        const message = toErrorMessage(err, "Impossible de clôturer le rendez-vous.");
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const createOfflineAppointment = useCallback(async (payload: OfflineAppointmentData): Promise<ManagerAppointment> => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.post<ManagerAppointment>("/manager/appointments", payload);
      return data;
    } catch (err) {
      const message = toErrorMessage(err, "Impossible d'enregistrer le rendez-vous.");
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const markReminderSent = useCallback(async (id: number | string): Promise<ManagerAppointment> => {
    try {
      const { data } = await api.patch<ManagerAppointment>(`/manager/appointments/${id}/reminder`);
      return data;
    } catch (err) {
      throw new Error(toErrorMessage(err, "Impossible de noter le rappel."));
    }
  }, []);

  // Paiement ajouté après coup (solde réglé plus tard, acompte) ou annulé
  // (erreur de saisie) : on relit ensuite le rendez-vous pour avoir les totaux.
  const reload = useCallback(async (id: number | string): Promise<ManagerAppointment> => {
    const { data } = await api.get<ManagerAppointment>(`/appointments/${id}`);
    return data;
  }, []);

  const addPayment = useCallback(
    async (id: number | string, payment: PaymentInput): Promise<ManagerAppointment> => {
      try {
        await api.post(`/appointments/${id}/payments`, payment);
        return await reload(id);
      } catch (err) {
        throw new Error(toErrorMessage(err, "Impossible d'enregistrer le paiement."));
      }
    },
    [reload]
  );

  const cancelPayment = useCallback(
    async (appointmentId: number | string, paymentId: number): Promise<ManagerAppointment> => {
      try {
        await api.patch(`/payments/${paymentId}/cancel`);
        return await reload(appointmentId);
      } catch (err) {
        throw new Error(toErrorMessage(err, "Impossible d'annuler le paiement."));
      }
    },
    [reload]
  );

  return {
    addPayment,
    cancelPayment,
    markReminderSent,
    getAppointments,
    updateAppointmentStatus,
    completeAppointment,
    createOfflineAppointment,
    loading,
    error,
  };
}
