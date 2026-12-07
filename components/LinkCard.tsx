import { mediaUrl } from "@/lib/media";
import { kindOf } from "@/lib/kinds";
/** One partner/official link. Always goes through /go/[id] so clicks are counted, and is labelled honestly. */
export default function LinkCard({ l, q = "" }: { l: any; q?: string }) {
  const k = kindOf(l.kind);
  return (<a href={`/go/${l.id}${q ? `?q=${encodeURIComponent(q)}` : ""}`} rel="nofollow sponsored noopener" className="card group block overflow-hidden transition hover:shadow-md">
    {l.image_path && /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaUrl(l.image_path)} alt={l.label} loading="lazy" className="aspect-[4/3] w-full object-cover" />}
    <div className="p-4"><span className="chip">{k?.icon} {k?.label || l.kind}</span><p className="mt-2 font-bold">{l.label}</p>{l.note && <p className="mt-1 text-sm text-muted">{l.note}</p>}
      <span className="mt-3 inline-block font-bold text-brand-dark">{l.cta || k?.cta || "Open"} →</span>
      <p className="mt-2 text-xs text-muted">{l.is_affiliate ? "Partner link. We may earn a commission at no extra cost to you. You book on their site." : "External site. You book there, not on Kivora."}</p></div></a>);
}
