import Link from "next/link";
export default function Footer() {
  const L = "hover:text-amber";
  return (<footer className="mt-16 bg-navy text-white/80"><div className="wrap grid gap-8 py-10 text-sm sm:grid-cols-4">
    <div className="sm:col-span-2"><p className="font-display text-2xl font-semibold text-white">Kivora Travel</p><p className="mt-2 max-w-sm text-white/60">Luxury stays at honest prices across India. The price you see is the price you pay, taxes included, with no hidden fees.</p></div>
    <div><p className="kicker">Explore</p><ul className="mt-2 space-y-1.5"><li><Link className={L} href="/stays">Stays</Link></li><li><Link className={L} href="/explore">Everything for your trip</Link></li><li><Link className={L} href="/destinations">Destinations</Link></li><li><Link className={L} href="/shop">Travel gear</Link></li><li><Link className={L} href="/plan">Trip planner</Link></li><li><Link className={L} href="/guides">Travel guides</Link></li><li><Link className={L} href="/partner">List your property</Link></li></ul></div>
    <div><p className="kicker">Company</p><ul className="mt-2 space-y-1.5"><li><Link className={L} href="/support">Help and support</Link></li><li><Link className={L} href="/policies/terms">Terms</Link></li><li><Link className={L} href="/policies/privacy">Privacy</Link></li><li><Link className={L} href="/policies/cancellation">Cancellation and refunds</Link></li><li><Link className={L} href="/policies/cookies">Cookies</Link></li><li><Link className={L} href="/policies/supplier-terms">Host terms</Link></li></ul></div>
  </div><div className="border-t border-white/10 py-4 text-center text-xs text-white/60">© {new Date().getFullYear()} Kivora. Part of the Kivora family.</div></footer>);
}
