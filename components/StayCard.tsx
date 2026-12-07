import Link from "next/link";
import { mediaUrl } from "@/lib/media";
import { rupee, PROPERTY_TYPES } from "@/lib/travel";
export default function StayCard({ s, qs = "" }: { s: any; qs?: string }) {
  const type = PROPERTY_TYPES.find((t) => t[0] === s.type)?.[1] || s.type;
  const per = s.offer_total && s.offer_nights ? Math.round(s.offer_total / s.offer_nights) : null;
  return (<Link href={`/stays/${s.slug}${qs}`} className="card block overflow-hidden transition hover:shadow-md">
    <div className="aspect-[4/3] bg-soft">{s.hero_path ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaUrl(s.hero_path)} alt={s.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm text-muted">No photo yet</div>}</div>
    <div className="p-3">
      <div className="flex flex-wrap items-center gap-1.5"><span className="chip">{type}</span>{s.direct_deal && <span className="chip chip-ok">Direct deal</span>}{s.cancel_policy === "flexible" && <span className="chip chip-ok">Free cancellation</span>}</div>
      <h3 className="mt-2 text-base">{s.name}</h3>
      <p className="text-sm text-muted">{s.city}{s.state ? `, ${s.state}` : ""}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span className="text-sm text-muted">{s.rating_n > 0 ? `★ ${Number(s.rating_avg).toFixed(1)} (${s.rating_n})` : "New"}</span>
        {s.offer_total ? <span className="text-right"><span className="block text-lg font-extrabold">{rupee(s.offer_total)}</span><span className="block text-xs text-muted">{s.offer_nights} night{s.offer_nights > 1 ? "s" : ""}, all taxes included{per && s.offer_nights > 1 ? ` · ${rupee(per)}/night` : ""}</span></span> : <span className="text-sm text-muted">Pick dates for price</span>}
      </div></div></Link>);
}
