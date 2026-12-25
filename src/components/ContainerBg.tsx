import { withBasePath } from "../lib/asset";
import AlphaVideo from "./AlphaVideo";
import TwinklingDots from "./TwinklingDots";

export type ContainerBgProps = {
  variant?: "home" | "home-energy" | "casino" | "sport" | "promotions";
  /** false while this hero is a hidden carousel slide: stops its animation. */
  active?: boolean;
};

// The WU88 rainbow gradient (same palette as QuickLinks' border ring and
// every other gradient stroke in this design) used for the SPORTS
// headline's outline below.
const RAINBOW_STOPS: [number, string][] = [
  [0, "#01fab0"],
  [0.07, "#14e8b8"],
  [0.2, "#48bace"],
  [0.39, "#9a71f1"],
  [0.45, "#b65afd"],
  [0.68, "#8d54d8"],
  [0.88, "#6f4fbd"],
  [1, "#644eb3"],
];

// The SPORTS headline's raw stroke paint (fileKey wOq6yMa6VHpcmXudlTtqRj
// node 54:4599) is a GRADIENT_LINEAR, not the flat color get_design_context
// returns for it -- same flattening bug as QuickLinks' border and every
// other gradient this project has hit. Reproduced here as a real SVG
// <linearGradient> using Figma's own raw gradientTransform matrix
// (objectBoundingBox units) instead of collapsing it to one CSS angle: the
// box is a 973x242 rectangle, not square, so a single angle number can't
// reproduce an object-bounding-box gradient exactly the way the matrix
// does. Figma's 2x3 matrix is [[a,b,e],[c,d,f]] (x'=a·x+b·y+e); SVG's
// matrix(a,b,c,d,e,f) is x'=a·x+c·y+e -- so the middle two params swap
// positions when porting one to the other.
//
// Shared between SPORTS, CASINO and PROMOTIONS -- CASINO/PROMOTIONS' own
// Figma sources have a flat white-50% fill, not a gradient outline, but
// per request all three headlines now share this one hollow-outline
// treatment instead of near-duplicating it per page. The 973x242 box/matrix
// were derived from SPORTS' own 6-character string; PROMOTIONS is 10
// characters, so at the same font-size/tracking that text is genuinely
// wider than 973px -- `overflow: visible` on the <svg> lets it render past
// the box's right edge instead of getting clipped there (there's nothing
// else positioned in that space to collide with, and Container_BG's own
// `overflow-hidden` still clips it at the page's real edge regardless).
function GradientHeadline({ text, gradientId }: { text: string; gradientId: string }) {
  return (
    <svg
      viewBox="0 0 973 242"
      width={973}
      height={242}
      style={{ overflow: "visible" }}
      className="pointer-events-none absolute left-[174px] top-[197px]"
    >
      <defs>
        <linearGradient id={gradientId} gradientUnits="objectBoundingBox" gradientTransform="matrix(-0.9168286919593811, 0.17904022336006165, -0.18193991482257843, -0.08572134375572205, 0.942574679851532, 0.45118892192840576)">
          {RAINBOW_STOPS.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <text
        x="0"
        y="190"
        fill="rgba(255,255,255,0.5)"
        stroke={`url(#${gradientId})`}
        strokeWidth={2}
        fontFamily="Inter, sans-serif"
        fontWeight={700}
        fontSize={200}
        style={{ letterSpacing: "32px" }}
      >
        {text}
      </text>
    </svg>
  );
}

// Figma "Container_BG" component (Components Library node 755:9420,
// style=01_Container01 for the homepage, style=03_Casino for
// 02_WU88-H-PC-Casino node 122:6584, style=04_Sport for 03_WU88-H-PC-Sport
// node 54:5267). A full-bleed page hero background: 1728x1078, white,
// rounded top-left corner. All three variants share the same two large
// blurred glow-ellipse blobs positioned behind everything else.
//
// Home: reverted from the baked-together container_01.mp4 (glow blobs +
// character combined in one video) back to the same layered skeleton as
// Casino/Sport -- shared glow blobs underneath, character on top as its
// own element. The static character (home-hero-girl.png) is Wu88_v02's
// own pre-cutout "Style=01_Container01_girl" asset (1786x2092, real
// alpha) -- NOT extracted from the video or from Figma's "Event_girl02"
// raw image fill (that one's a rectangular studio photo with a dark
// gradient backdrop baked in; Figma only *displays* it cutout via a mask
// Figma applies on top, so exporting the raw fill pulls the un-masked
// rectangle, not an actual transparent PNG). Sized 893x1046 at
// left-629/top-32 -- that's the exact box the original Figma layer
// occupied (629.07,32.16, object-cover-fit into 893x1621, clipped by the
// container's own 1078px bottom edge), recomputed for this asset's own
// 0.8537 aspect ratio so the now-tightly-cropped cutout still lands in
// the same visual footprint the video's character occupied (verified by
// sampling the video frame's own non-white column/row bounds).
//
// Home-energy: the home page's second hero slide (style=02_Container02,
// Figma node 894:103893), for the daily-login energy-refill carousel
// panel -- same glow blobs + digital dots as the other home slide. Same
// digital-dots offset as the default home slide too (913px left in both,
// once you subtract this box's own half-width from Figma's centered
// position) -- falls through to that shared branch below rather than
// needing its own.
//
// The character herself was restyled into the site's cyberpunk look via
// Higgsfield (reference photo -> Soul 2.0 for a consistent-identity
// full-body re-render in the new outfit, then a Flux Kontext edit pass to
// swap what she's holding for a treasure chest) and pasted into Figma as
// this variant's own source photo -- same pre-cutout RGBA pipeline as
// every other hero here, just authored with AI tools instead of a studio
// shoot. Box (348,-12, 1536x1024) is Figma's own updated layer position,
// re-measured after the swap rather than assumed unchanged. Now an animated
// loop too (see its own render branch below and globals.css'
// home-energy-hero-sprite comment) -- Figma's own source is still just
// the one still, but the Casino/Sport treatment of animating a locked-off
// loop from it applied just as well here once asked for.
//
// Promotions: same skeleton again -- an animated chest-of-loot scene (see
// its own sprite comment below) behind a "PROMOTIONS" headline. Figma's own
// source for this headline is a flat white-50% fill with 20px tracking, no
// gradient stroke, but per request it now goes through the same
// GradientHeadline hollow-outline treatment as Casino/Sport instead.
//
// Casino & Sport: same skeleton -- a giant tracked-out gradient-outline
// headline (GradientHeadline above; Figma's own Casino source actually has
// a flat white-50% fill, no gradient, but per request it now matches
// Sport's hollow-outline treatment instead) behind a hero figure that's an
// idle sway/smile-at-camera loop, not a still photo. Both generated with
// Higgsfield/Kling 3.0 from that variant's own still (Casino's WU88 dealer;
// Sport's the recurring WU88 catgirl character -- Catgirl character
// reference in memory) as the start_image, prompted on a locked-off camera
// so the framing and composition match the original photo exactly, just
// with motion added -- Casino's first prompt attempt read as sighing
// instead of swaying (open-mouth exhale expression), fixed by dropping
// "breathing" from the prompt and explicitly asking for a closed-mouth
// smile.
//
// All five heroes play as AlphaVideo (see that component) at the original
// clips' full frame rate. They used to be 6fps sprite sheets stepped with
// background-position: each sheet unpacked to ~125MB and every step repainted
// it, which froze the page. The sheets are kept in public/ as the source of
// the cut-out edges but are no longer loaded.
// Pins its children to the right edge in a 1728px box when `anchored` (see
// ContainerBg's own comment); a plain pass-through otherwise.
function Anchor({ anchored, children }: { anchored: boolean; children: React.ReactNode }) {
  return anchored ? <div className="pointer-events-none absolute right-0 top-0 h-full w-[1728px]">{children}</div> : <>{children}</>;
}

// On-page (design px) size of each hero. The videos' own pixel sizes are
// passed next to them below.
const SPORTS_HERO_W = 770;
const SPORTS_HERO_H = 1096;
const CASINO_HERO_W = 763;
const CASINO_HERO_H = 1052;
const HOME_HERO_W = 893;
const HOME_HERO_H = 1046;
const PROMO_HERO_W = 1536;
const PROMO_HERO_H = 1024;
const HOME_ENERGY_HERO_W = 1536;
const HOME_ENERGY_HERO_H = 1024;

export default function ContainerBg({ variant = "home", active = true }: ContainerBgProps) {
  const isCasino = variant === "casino";
  const isSport = variant === "sport";
  const isPromotions = variant === "promotions";
  const isHomeEnergy = variant === "home-energy";
  // Casino/Sport/Promotions lay their hero out across the page's full
  // (fluid) width instead of a fixed 1728px box: the giant headline stays
  // anchored to the LEFT edge (`left-[174px]`) while everything else -- the
  // glow blobs, the character sprite and the twinkling dots -- stays in a
  // 1728px box pinned to the RIGHT edge (`Anchor` below), so a wider window
  // spreads them apart instead of dragging the headline along with the
  // right-anchored art. The pages that use these variants give this
  // component a full-width slot (`absolute inset-x-0 top-0`); home and
  // home-energy keep the fixed 1728px box they always had.
  const hasHeadline = isCasino || isSport || isPromotions;

  return (
    <div className={`relative h-[1078px] overflow-hidden rounded-tl-[60px] bg-white ${hasHeadline ? "w-full" : "w-[1728px]"}`}>
      <Anchor anchored={hasHeadline}>
        <div className="pointer-events-none absolute left-[867px] top-[176px] size-[764px]">
          <div className="absolute inset-[-13.09%]">
            <img alt="" src={withBasePath("/assets/container-bg/glow-ellipse-1.svg")} className="block size-full max-w-none" />
          </div>
        </div>
        <div className="pointer-events-none absolute left-[789px] top-[54px] size-[366px]">
          <div className="absolute inset-[-27.32%]">
            <img alt="" src={withBasePath("/assets/container-bg/glow-ellipse-2.svg")} className="block size-full max-w-none" />
          </div>
        </div>
      </Anchor>

      {isCasino ? (
        <>
          <GradientHeadline text="CASINO" gradientId="casino-headline-stroke" />
          {/* Native frame res (816x1124) is close enough to this box's own
              763x1052 (both ~0.726 aspect) that stretching straight to the
              box size reads as object-cover would, without sports-hero's
              extra contain/centering wrapper. */}
          <Anchor anchored={hasHeadline}>
            <AlphaVideo
              src="/animation/alpha/casino-hero.mp4"
              poster="/animation/alpha/casino-hero-poster.webp"
              frameWidth={816}
              frameHeight={1124}
              className="pointer-events-none absolute left-[731px] top-[-8px]"
              style={{ width: CASINO_HERO_W, height: CASINO_HERO_H }}
            />
          </Anchor>
        </>
      ) : isSport ? (
        <>
          <GradientHeadline text="SPORTS" gradientId="sports-headline-stroke" />
          {/* Outer box matches the original still photo's box exactly
              (bottom-[-18px]/left-[711px]/h-1096/w-877); centering a
              narrower fixed-size inner box inside it reproduces
              object-contain's own centering for a 804x1144-native frame
              that doesn't share the box's aspect ratio. */}
          <Anchor anchored={hasHeadline}>
            <div className="pointer-events-none absolute bottom-[-18px] left-[711px] flex h-[1096px] w-[877px] items-center justify-center">
              <AlphaVideo
                src="/animation/alpha/sports-hero.mp4"
                poster="/animation/alpha/sports-hero-poster.webp"
                frameWidth={804}
                frameHeight={1144}
                className=""
                style={{ width: SPORTS_HERO_W, height: SPORTS_HERO_H }}
              />
            </div>
          </Anchor>
        </>
      ) : isPromotions ? (
        <>
          {/* Figma's own headline here is a flat white-50% fill with 20px
              tracking, not a gradient stroke -- but per request this now
              matches Casino/Sport's hollow-outline GradientHeadline look
              instead, same as Casino's own flat-fill original did before. */}
          <GradientHeadline text="PROMOTIONS" gradientId="promotions-headline-stroke" />
          {/* Animation replaces the plain static photo: a clip of her
              opening the chest and showing off the glowing crystals,
              individually background-removed off a white-background Kling
              generation (source photo already RGBA-transparent, matching
              casino/sport/home's own pre-cutout assets, not a Figma raw
              fill with a baked-in studio backdrop). Native frame res
              (1176x784) shares the exact same 1.5 aspect as this box
              (1536x1024), so stretching straight to the box size introduces
              no distortion. */}
          <Anchor anchored={hasHeadline}>
            <AlphaVideo
              src="/animation/alpha/promotions-hero.mp4"
              poster="/animation/alpha/promotions-hero-poster.webp"
              frameWidth={1176}
              frameHeight={784}
              className="pointer-events-none absolute left-[276px] top-[27px]"
              style={{ width: PROMO_HERO_W, height: PROMO_HERO_H }}
            />
          </Anchor>
        </>
      ) : isHomeEnergy ? (
        // Animation replaces the plain static photo: a confident,
        // charismatic idle sway facing the camera (see globals.css's own
        // comment on why 20, not 31, and why the source had to be
        // regenerated against a white backdrop before extracting frames --
        // the first pass used the Figma still's own black-filled-alpha
        // background and reproduced Casino's exact black-edge fringing bug
        // that Promotions already worked around). Native frame res
        // (1176x784) shares the exact same 1.5 aspect as this box
        // (1536x1024), so stretching straight to the box size introduces
        // no distortion -- same box Figma's own updated layer reported.
        <AlphaVideo
          src="/animation/alpha/home-energy-hero.mp4"
          poster="/animation/alpha/home-energy-hero-poster.webp"
          frameWidth={1176}
          frameHeight={784}
          active={active}
          className="pointer-events-none absolute left-[348px] top-[-12px]"
          style={{ width: HOME_ENERGY_HERO_W, height: HOME_ENERGY_HERO_H }}
        />
      ) : (
        <AlphaVideo
          src="/animation/alpha/home-hero.mp4"
          poster="/animation/alpha/home-hero-poster.webp"
          frameWidth={884}
          frameHeight={1036}
          active={active}
          className="pointer-events-none absolute left-[629px] top-[32px]"
          style={{ width: HOME_HERO_W, height: HOME_HERO_H }}
        />
      )}

      <Anchor anchored={hasHeadline}>
        <TwinklingDots
          active={active}
          className={`pointer-events-none absolute top-[82px] h-[361px] w-[378.536px] -translate-x-1/2 ${
            isCasino
              ? "left-[calc(50%+158.27px)]"
              : isSport || isPromotions
                ? "left-[calc(50%+248.27px)]"
                : "left-[calc(50%+238.27px)]"
          }`}
        />
      </Anchor>

      {/* Covers the FULL container (`inset-0`), not a shorter band pinned
          to some `top` offset -- an earlier version's bug: shifting `top`
          up without also growing `height` left a gap of raw, unfaded
          video exposed between the band's bottom edge and the
          container's real bottom, showing through behind Hot Games'
          cards. Stop positions are plain percentages of the full 1078px
          height, so the covered range can't drift out of sync with the
          container's own size again.
          Four stops, not two: full character down to 40% (~y431,
          comfortably past the jacket), then a fade that's only 80% of
          the way to white by 68% (~y733, around her waist) so it stays
          partially visible there instead of already being fully gone,
          then a second, steeper ramp finishing at pure white by 71%
          (~y765) -- with a real margin before Hot Games' own top at 73%
          (y787, measured live) -- so that row's card cutouts still see
          clean white, not a partial tint. Both Casino's and Sport's own
          Figma gradient stops (15.131%/69.94%) are close enough to this
          same shape that reusing it keeps one gradient to maintain
          instead of three near-duplicates. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "linear-gradient(to bottom, rgba(255,255,255,0) 40%, rgba(255,255,255,0.8) 68%, white 71%)",
        }}
      />
    </div>
  );
}
