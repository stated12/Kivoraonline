/** Provider-neutral contract. Every supply source (own direct contracts, channel managers, wholesalers, affiliates) implements this. Nothing here talks to a real provider. */
export type Money = { minor: number; currency: string };
export type SearchQuery = { destination: string; checkIn: string; checkOut: string; adults: number; children: number; rooms: number };
export type Offer = { providerKey: string; offerId: string; propertyRef: string; name: string; total: Money; cancelPolicy: string; expiresAt?: string };
export type BookingRef = { providerKey: string; providerBookingId: string; status: "confirmed" | "pending" | "failed" | "cancelled" };
export interface SupplyAdapter {
  key: string; route: "direct" | "channel_manager" | "wholesale" | "affiliate";
  search(q: SearchQuery): Promise<Offer[]>;
  reprice(offer: Offer): Promise<Offer | null>;
  book(offer: Offer, guest: { name: string; email: string; phone?: string }, idempotencyKey: string): Promise<BookingRef>;
  getBooking(ref: BookingRef): Promise<BookingRef>;
  cancel(ref: BookingRef, reason: string): Promise<{ ok: boolean; refundMinor?: number }>;
  amend(ref: BookingRef, change: Record<string, unknown>): Promise<BookingRef>;
  healthCheck(): Promise<{ ok: boolean; detail?: string }>;
  webhookHandler(raw: string, headers: Record<string, string>): Promise<{ ok: boolean }>;
}
