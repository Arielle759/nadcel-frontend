// Libellés des canaux connus. Un canal ajouté par l'administrateur arrive
// avec son propre nom depuis l'API ; à défaut, son code est mis en forme.
export const BOOKING_SOURCE_LABELS: Record<string, string> = {
  online: "En ligne",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  phone: "Téléphone",
  walk_in: "Sur place",
};

export function bookingSourceLabel(code: string | null | undefined, label?: string | null): string {
  if (label) return label;
  if (!code) return "";
  return BOOKING_SOURCE_LABELS[code] ?? code.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export function appointmentClientName(a: { client: { name: string } | null; client_name?: string | null }): string {
  return a.client?.name ?? a.client_name ?? "Client";
}
