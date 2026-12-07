/** Every kind of travel link/service the site can show. `icon` is a plain emoji so no image files are needed. */
export const KINDS: { key: string; label: string; icon: string; blurb: string; cta: string }[] = [
  { key: "stay", label: "Stays", icon: "🏨", blurb: "Hotels, resorts, villas and homestays.", cta: "Compare stays" },
  { key: "flight", label: "Flights", icon: "✈️", blurb: "Compare airfares and airlines.", cta: "Compare flights" },
  { key: "train", label: "Trains", icon: "🚆", blurb: "Rail tickets on the official booking site.", cta: "Book trains" },
  { key: "bus", label: "Buses", icon: "🚌", blurb: "Intercity and overnight buses.", cta: "Book buses" },
  { key: "car", label: "Car rental", icon: "🚗", blurb: "Self-drive and chauffeur-driven cars.", cta: "Find a car" },
  { key: "transfer", label: "Airport transfers", icon: "🚖", blurb: "Pre-booked rides to and from the airport.", cta: "Book a transfer" },
  { key: "parking", label: "Airport parking", icon: "🅿️", blurb: "Reserve parking before you fly.", cta: "Reserve parking" },
  { key: "experience", label: "Tours and activities", icon: "🎟️", blurb: "Guided tours, tickets and experiences.", cta: "See activities" },
  { key: "insurance", label: "Travel insurance", icon: "🛡️", blurb: "Cover for medical costs and trip changes.", cta: "Get a quote" },
  { key: "esim", label: "eSIM and data", icon: "📶", blurb: "Stay connected abroad without roaming bills.", cta: "Get an eSIM" },
  { key: "visa", label: "Visas", icon: "🛂", blurb: "Official visa and entry information.", cta: "Check visa" },
  { key: "forex", label: "Forex and cards", icon: "💱", blurb: "Currency exchange and travel cards.", cta: "Compare" },
  { key: "gear", label: "Travel gear shop", icon: "🧳", blurb: "Luggage, adapters and trip essentials.", cta: "Shop" },
];
export const kindOf = (k: string) => KINDS.find((x) => x.key === k);
