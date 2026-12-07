import Link from "next/link";
import Logo from "./Logo";
import { getProfile, isStaff } from "@/lib/session";
import { db } from "@/lib/db";
import { logout } from "@/app/actions";
export default async function Header() {
  let p: Awaited<ReturnType<typeof getProfile>> = null; let unread = 0;
  try { p = await getProfile(); if (p) { const { count } = await db().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", p.id).is("read_at", null); unread = count || 0; } } catch { /* header must never break a page */ }
  const L = "rounded-lg px-3 py-2 text-sm font-semibold hover:bg-soft";
  return (<header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
    <div className="wrap flex items-center gap-2 py-2">
      <Link href="/" aria-label="Kivora Travel home" className="flex items-center gap-2"><Logo className="h-8 w-auto" /><span className="hidden sm:inline font-display text-sm font-bold text-brand-dark">Travel</span></Link>
      <nav className="ml-auto hidden items-center md:flex"><Link href="/stays" className={L}>Stays</Link><Link href="/explore" className={L}>Explore</Link><Link href="/destinations" className={L}>Destinations</Link><Link href="/guides" className={L}>Guides</Link><Link href="/shop" className={L}>Shop</Link><Link href="/partner" className={L}>List your property</Link></nav>
      <details className="relative ml-auto md:ml-2"><summary className="btn btn-line btn-sm cursor-pointer" aria-label="Menu">{p ? (p.full_name?.split(" ")[0] || "Account") : "Menu"}{unread > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-white">{unread}</span>}</summary>
        <div className="absolute right-0 mt-2 w-60 rounded-xl border border-line bg-white p-2 shadow-lg">
          <div className="md:hidden"><Link className={L + " block"} href="/stays">Stays</Link><Link className={L + " block"} href="/explore">Explore</Link><Link className={L + " block"} href="/destinations">Destinations</Link><Link className={L + " block"} href="/guides">Guides</Link><Link className={L + " block"} href="/shop">Shop</Link><Link className={L + " block"} href="/plan">Trip planner</Link><Link className={L + " block"} href="/partner">List your property</Link><hr className="my-1 border-line" /></div>
          {p ? (<>
            <Link className={L + " block"} href="/bookings">My bookings</Link><Link className={L + " block"} href="/account/saved">Saved stays</Link><Link className={L + " block"} href="/notifications">Notifications{unread > 0 ? ` (${unread})` : ""}</Link><Link className={L + " block"} href="/support">Help</Link><Link className={L + " block"} href="/account/security">Security</Link>
            {isStaff(p) && <Link className={L + " block text-brand-dark"} href="/admin">Admin</Link>}
            <form action={logout}><button className={L + " block w-full text-left"}>Sign out</button></form></>) : (<><Link className={L + " block"} href="/login">Sign in</Link><Link className={L + " block"} href="/register">Create account</Link></>)}
        </div></details>
    </div></header>);
}
