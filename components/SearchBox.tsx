import { addDays, todayIST } from "@/lib/travel";
export default function SearchBox({ v = {} as Record<string, string>, big = false }: { v?: Record<string, string>; big?: boolean }) {
  const t = todayIST();
  return (<form action="/stays" className={`card grid gap-3 p-4 ${big ? "shadow-xl" : ""} sm:grid-cols-7`}>
    <div className="sm:col-span-2"><label className="label" htmlFor="q">Where to?</label><input id="q" name="q" defaultValue={v.q || ""} placeholder="City, area or property" className="input" maxLength={80} /></div>
    <div><label className="label" htmlFor="in">Check-in</label><input id="in" type="date" name="in" min={t} defaultValue={v.in || ""} className="input" /></div>
    <div><label className="label" htmlFor="out">Check-out</label><input id="out" type="date" name="out" min={addDays(t, 1)} defaultValue={v.out || ""} className="input" /></div>
    <div><label className="label" htmlFor="adults">Adults</label><select id="adults" name="adults" defaultValue={v.adults || "2"} className="input">{[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? "s" : ""}</option>)}</select></div>
    <div><label className="label" htmlFor="children">Children</label><select id="children" name="children" defaultValue={v.children || "0"} className="input">{[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 0 ? "No children" : `${n} child${n > 1 ? "ren" : ""}`}</option>)}</select></div>
    <div className="flex items-end"><button className="btn btn-primary w-full">Search</button></div></form>);
}
