/** Picture slot: shows /images/<file> when it has been uploaded, otherwise a soft champagne gradient. Never a broken image. */
export default function Slot({ file, label, className = "" }: { file: string; label: string; className?: string }) {
  return <div role="img" aria-label={label} className={`imgslot ${className}`} style={{ backgroundImage: `url(/images/${file}), linear-gradient(135deg, #f1e6cf, #d9b45a 120%)` }} />;
}
