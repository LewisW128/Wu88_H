import AlphaVideo from "./AlphaVideo";

export type BackgroundSequenceStage = "idle" | "selected";

// Figma's own background here (Rectangle10, a single still frame) is
// replaced per the user's own instructions with the actual Premiere render
// it was pulled from: one continuous 10-second shot (D:\works\09_WU88-H\
// source\public\Premiere\Bonus_Charactor), exported as 298 PNG frames and
// split by the user into two folders -- "01" (frames sh000-sh182, the
// portion shown the moment this page loads) and "02" (sh183-sh297, picked
// up once the caller's own "stage" prop says so -- currently the Reward
// Center page's own screen 2, reachable by scrolling there or picking a
// Reward_Kit card, see that page's own comment). The two are one
// continuous take, not independent loops, so "02" has to visually pick up
// exactly where "01" left off rather than replaying from its own start.
//
// Each part is an AlphaVideo (H.264 + separate transparency, decoded by the
// graphics chip). The original 30fps animated WEBPs are still in public/animation as the
// source, but no longer loaded: the browser had to unpack those frame by
// frame on the CPU, which stalled the whole page on phones.
//
// `key={stage}` forces a full remount when the stage changes, so each part
// starts from its own first frame; `loop={false}` plays it once and holds the
// last frame.
export default function BackgroundSequence({ stage, className }: { stage: BackgroundSequenceStage; className?: string }) {
  const name = stage === "selected" ? "rewards-bg-02" : "rewards-bg-01";
  return (
    <AlphaVideo
      key={stage}
      src={`/animation/alpha/${name}.mp4`}
      poster={`/animation/alpha/${name}-poster.webp`}
      frameWidth={1280}
      frameHeight={720}
      loop={false}
      fit="cover"
      className={className}
    />
  );
}
