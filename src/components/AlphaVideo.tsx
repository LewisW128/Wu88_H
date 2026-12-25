"use client";

import { useEffect, useRef, useState } from "react";
import { withBasePath } from "../lib/asset";
import { createGlow, GLOW_CANVAS_SCALE } from "./gemGlow";
import { announceVideoFrame } from "./videoFrameClock";

// A video with a transparent background that plays in every browser.
//
// No single transparent-video format works everywhere (Safari doesn't do
// VP9 alpha, nobody else does HEVC alpha), so the file is a plain H.264 MP4
// holding two pictures stacked on top of each other: colour in the top
// half, transparency (white = visible) in the bottom half. The graphics
// chip decodes it like any other video, and a tiny WebGL program puts the
// two halves back together on a canvas. This replaces the old sprite
// sheets / animated WebPs, which had to be unpacked by the CPU into
// 100MB+ bitmaps and so could only afford 6 frames a second.
//
// `poster` (the first frame, a small transparent WebP) shows immediately,
// and stays as the picture if the browser has no WebGL or refuses to
// autoplay (e.g. iPhone low-power mode).
//
// To show a different file, give the element a new `key` (it can't be swapped
// in place).
//
// Playback stops whenever nobody can see it: scrolled off screen, tab in
// the background, or `active={false}` (a hidden carousel slide).
export type AlphaVideoProps = {
  src: string;
  poster: string;
  /** Pixel size of ONE picture in the file (the file itself is twice as tall). */
  frameWidth: number;
  frameHeight: number;
  /** false: play once and hold the last frame. */
  loop?: boolean;
  active?: boolean;
  /** Adds the reward gem's breathing light (square pictures only). */
  glow?: boolean;
  alt?: string;
  /** How the picture fills the box, same as an <img>'s object-fit. */
  fit?: "fill" | "contain" | "cover";
  className?: string;
  style?: React.CSSProperties;
};

const VERTEX = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
// `h` = half a pixel of the file's height: keeps sampling from blending the
// two halves together at the seam.
const FRAGMENT = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform float h;void main(){
  float y=(1.-v.y)*.5;vec3 c=texture2D(t,vec2(v.x,min(y,.5-h))).rgb;
  float a=clamp((texture2D(t,vec2(v.x,max(.5+y,.5+h))).r-.02)/.96,0.,1.);
  gl_FragColor=vec4(c*a,a);}`;

function createPainter(canvas: HTMLCanvasElement, fileHeight: number, glow: boolean) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.uniform1f(gl.getUniformLocation(program, "h"), 0.5 / fileHeight);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const drawGlow = glow ? createGlow(gl, texture, 0.5 / fileHeight) : null;
  if (glow && !drawGlow) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);

  return {
    draw(video: HTMLVideoElement) {
      if (gl.isContextLost()) return false;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      if (drawGlow) drawGlow();
      else gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    // Browsers allow only ~16 live graphics contexts and kill the oldest one
    // past that; without this, hovering the gem cards back and forth would
    // eventually blank the hero.
    release() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export default function AlphaVideo({ src, poster, frameWidth, frameHeight, loop = true, active = true, glow = false, alt = "", fit = "fill", className = "", style }: AlphaVideoProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(active);
  const syncRef = useRef<() => void>(() => {});
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!box || !canvas || !video) return;

    let onScreen = false;
    let stopped = false;
    let painter: ReturnType<typeof createPainter> | undefined;
    let shown = false;
    let pending = 0;
    const fullWidth = canvas.width;
    const fullHeight = canvas.height;
    // Cropped (`cover`) pictures show at a different scale than their box, so
    // those always keep full size.
    let fitted: number | null = fit === "cover" ? null : 1;
    let warmup: ReturnType<typeof setTimeout> | undefined;
    const byVideoFrame = "requestVideoFrameCallback" in video;

    const draw = () => {
      if (stopped || video.readyState < 2) return;
      if (fitted !== null) {
        // No sharper than what's really on screen: on a phone the hero is
        // shown at a fraction of the video's own size.
        const share = Math.min(1, (canvas.getBoundingClientRect().width * window.devicePixelRatio) / fullWidth || 1);
        if (Math.abs(share - fitted) > 0.02) {
          fitted = share;
          canvas.width = Math.round(fullWidth * share);
          canvas.height = Math.round(fullHeight * share);
        }
      }
      if (painter === undefined) painter = createPainter(canvas, frameHeight * 2, glow);
      if (painter?.draw(video) && !shown) {
        shown = true;
        setPainted(true);
      }
    };
    // Repaints once per NEW video frame (24-30 a second), not once per
    // screen refresh.
    const schedule = () => {
      if (pending || stopped || video.paused || video.ended) return;
      const tick = () => {
        pending = 0;
        draw();
        announceVideoFrame();
        schedule();
      };
      pending = byVideoFrame ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    };
    const sync = () => {
      if (activeRef.current && onScreen && !document.hidden) {
        if (video.preload !== "auto") video.preload = "auto";
        if (video.paused && !video.ended) video.play().then(schedule, () => {});
      } else {
        if (!video.paused) video.pause();
        // A hidden slide that's about to come up: fetch it quietly once the
        // visible one has had a head start.
        if (onScreen && !warmup) warmup = setTimeout(() => (video.preload = "auto"), 2000);
      }
    };
    syncRef.current = sync;

    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { rootMargin: "100px" },
    );
    observer.observe(box);
    document.addEventListener("visibilitychange", sync);
    video.addEventListener("playing", schedule);
    video.addEventListener("ended", draw);
    // A lost graphics context can't be repaired in place; fall back to the
    // still picture rather than leaving a blank hole.
    const onLost = () => setPainted(false);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      stopped = true;
      clearTimeout(warmup);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      video.removeEventListener("playing", schedule);
      video.removeEventListener("ended", draw);
      canvas.removeEventListener("webglcontextlost", onLost);
      if (pending) {
        if (byVideoFrame) video.cancelVideoFrameCallback(pending);
        else cancelAnimationFrame(pending);
      }
      video.pause();
      painter?.release();
    };
  }, [src, frameHeight, glow, fit]);

  useEffect(() => {
    activeRef.current = active;
    syncRef.current();
  }, [active]);

  // With the light on, the canvas is larger than the box on every side so the
  // halo can spill over the picture's own edge.
  const canvasScale = glow ? GLOW_CANVAS_SCALE : 1;
  const canvasInset = `${(-(canvasScale - 1) / 2) * 100}%`;

  return (
    <div ref={boxRef} className={className} style={style}>
      <div className="relative size-full">
        <img alt={alt} src={withBasePath(poster)} className="absolute inset-0 size-full max-w-none" style={{ objectFit: fit, visibility: painted ? "hidden" : undefined }} />
        <canvas ref={canvasRef} aria-hidden width={Math.round(frameWidth * canvasScale)} height={Math.round(frameHeight * canvasScale)} className="absolute max-w-none" style={{ left: canvasInset, top: canvasInset, width: `${canvasScale * 100}%`, height: `${canvasScale * 100}%`, objectFit: fit, visibility: painted ? undefined : "hidden" }} />
        <video ref={videoRef} src={withBasePath(src)} muted playsInline loop={loop} preload="none" aria-hidden tabIndex={-1} className="pointer-events-none absolute left-0 top-0 size-px opacity-0" />
      </div>
    </div>
  );
}
