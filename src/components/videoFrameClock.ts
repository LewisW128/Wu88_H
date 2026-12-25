// Lets small decorations repaint in the same instant as a playing AlphaVideo,
// so the screen is recomposed once per video frame rather than once for each.
const listeners = new Set<() => void>();

export function onVideoFrame(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceVideoFrame() {
  listeners.forEach((listener) => listener());
}
