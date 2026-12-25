import AlphaVideo from "./AlphaVideo";

// One reward kit's rotating gem. `gem` is the level bracket in the file name,
// e.g. "01-13" for public/animation/alpha/gems/lv-01-13.mp4.
//
// Two sizes exist so a small card never decodes the big picture: "sm" (480px)
// for the kit cards and the VIP card, "lg" for the 432px detail-panel gem.
// Encoded from public/assets/rewards/gem-lv-*-rotate.webp (kept as source).
export default function GemVideo({ gem, size, glow, alt, className }: { gem: string; size: "sm" | "lg"; glow?: boolean; alt?: string; className?: string }) {
  const file = `/animation/alpha/gems/lv-${gem}${size === "sm" ? "-sm" : ""}`;
  // The Lv.14-27 source is only 512px, so its "lg" is too.
  const pixels = size === "sm" ? 480 : gem === "14-27" ? 512 : 864;
  return <AlphaVideo key={file} src={`${file}.mp4`} poster={`${file}-poster.webp`} frameWidth={pixels} frameHeight={pixels} fit="contain" glow={glow} alt={alt} className={className} />;
}
