export const PROPERTY_TYPES: [string, string][] = [["hotel", "Hotel"], ["resort", "Resort"], ["villa", "Villa"], ["apartment", "Apartment"], ["guesthouse", "Guesthouse"], ["homestay", "Homestay"], ["hostel", "Hostel"]];
export const LUXURY_TYPES = ["hotel", "resort", "villa"], VALUE_TYPES = ["homestay", "guesthouse", "hostel"];
export const SUPPLIER_KINDS: [string, string][] = [["hotel", "Hotel"], ["guesthouse", "Guesthouse"], ["hostel", "Hostel"], ["homestay", "Homestay"], ["villa", "Villa"], ["apartment", "Apartment"], ["tour_operator", "Tour operator"], ["taxi_operator", "Taxi operator"], ["car_rental", "Car rental"], ["bus_operator", "Bus operator"], ["travel_partner", "Other travel partner"]];
export const MEALS: [string, string][] = [["room_only", "Room only"], ["breakfast", "Breakfast included"], ["half_board", "Half board"], ["full_board", "Full board"]];
export const AMENITIES = ["Wi-Fi", "Air conditioning", "Breakfast", "Parking", "Swimming pool", "Restaurant", "Room service", "Power backup", "Lift", "Kitchen", "Geyser", "TV", "Laundry", "Airport pickup", "Pet friendly", "Family rooms", "Gym", "24-hour front desk"];
export const POLICIES: [string, string, string][] = [
  ["flexible", "Flexible", "Free cancellation until 24 hours before check-in. Later, the first night is kept."],
  ["moderate", "Moderate", "Full refund until 5 days before check-in, 50% until 2 days before, then no refund."],
  ["strict", "Strict", "50% refund until 7 days before check-in, then no refund."],
  ["non_refundable", "Non-refundable", "No refund after booking."]];
export const policyText = (k: string) => POLICIES.find((p) => p[0] === k)?.[2] || "";
export const policyName = (k: string) => POLICIES.find((p) => p[0] === k)?.[1] || k;
export const BOOKING_STATUS: Record<string, string> = { pending_payment: "Awaiting payment", awaiting_supplier: "Waiting for the property to confirm", confirmed: "Confirmed", declined: "Declined by property", cancelled: "Cancelled", expired: "Expired (not paid in time)", completed: "Completed", failed: "Failed" };
export const PAY_STATUS: Record<string, string> = { unpaid: "Not paid", paid: "Paid", refund_pending: "Refund in progress", partially_refunded: "Partly refunded", refunded: "Refunded" };
export const SUPPLIER_STATUS: Record<string, string> = { submitted: "Under review", more_info: "More information needed", approved: "Approved", rejected: "Not approved", suspended: "Suspended" };
export const PROP_STATUS: Record<string, string> = { draft: "Draft", submitted: "Under review", published: "Live", rejected: "Changes needed", paused: "Paused" };
export const ARTICLE_CATEGORIES: [string, string][] = [["destination-guides", "Destination guides"], ["budget-travel", "Budget travel"], ["safety", "Safety"], ["transport", "Getting around"], ["tips", "Travel tips"]];
export const DOC_KINDS: [string, string][] = [["business_registration", "Business registration or trade licence"], ["tax", "Tax registration (GST, PAN)"], ["property_licence", "Property licence or local permit"], ["ownership", "Proof of ownership or authority to sell"], ["bank", "Bank account proof (for payouts)"], ["other", "Other"]];
export const AGREEMENT_VERSION = "supplier-v1-draft";
/** Local calendar day as YYYY-MM-DD (India), safe to compare with SQL dates. */
export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/");
export const rupee = (minor: number | null | undefined) => "₹" + ((minor || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: (minor || 0) % 100 ? 2 : 0 });
export const MODULES: { key: string; title: string; blurb: string }[] = [
  { key: "flights", title: "Flights", blurb: "Needs a licensed flight-data partner or consolidator. Not available yet." },
  { key: "experiences", title: "Experiences", blurb: "Tours and activities from verified local operators. Operators can register interest now." },
  { key: "bus", title: "Bus", blurb: "Needs approved operator or aggregator access. Not available yet." },
  { key: "trains", title: "Trains", blurb: "Needs an authorised ticketing partner. Not available yet." },
  { key: "transfers", title: "Transfers", blurb: "Airport and city transfers from verified operators. Operators can register interest now." },
  { key: "cars", title: "Car rental", blurb: "Verified rental fleets. Operators can register interest now." }];
