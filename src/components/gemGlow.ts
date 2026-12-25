// The big detail-panel gem's "breathing" light, drawn on the graphics chip.
//
// Same recipe as the SVG filter this replaces (see GLOW_* below): keep only
// the gem's brightest pixels, blur them twice (a tight core and a wide halo),
// and screen both back over the gem with a strength that swells and fades on a
// 3s cycle. The browser ran that SVG filter on the CPU over the whole gem on
// every screen refresh, which held the page at a fraction of its frame rate;
// here it is a few tiny textures, once per video frame.

/** The picture is drawn this much larger than its box so the halo isn't cut. */
export const GLOW_CANVAS_SCALE = 1.4;

const GLOW_PERIOD_S = 3;
const GLOW_PEAK = 4;
// Blur radii (standard deviation) as a fraction of the gem's box: 6px and
// 22px on the 432px gem.
const GLOW_CORE = 6 / 432;
const GLOW_HALO = 22 / 432;

const VERTEX = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
// SVG filters work on linear light, not on screen (sRGB) values. The small
// textures hold the square root so dim halo values keep enough precision.
const HEAD = `precision highp float;varying vec2 v;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
uniform sampler2D t;uniform float h;
vec4 gem(){vec2 u=(v-.5)*${GLOW_CANVAS_SCALE.toFixed(2)}+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);
  float y=(1.-u.y)*.5;vec3 c=lin(texture2D(t,vec2(u.x,min(y,.5-h))).rgb);
  float a=clamp((texture2D(t,vec2(u.x,max(.5+y,.5+h))).r-.02)/.96,0.,1.);return vec4(c*a,a);}
`;
const BRIGHT = `${HEAD}void main(){vec4 g=gem();float l=dot(g.a>0.?g.rgb/g.a:vec3(0.),vec3(.2125,.7154,.0721));
  gl_FragColor=sqrt(g*clamp((l-.375)*8.,0.,1.));}`;
const BLUR = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 s;uniform float r;void main(){
  vec4 o=vec4(0.);float w=0.;for(int i=-16;i<=16;i++){float x=float(i)*r*3./16.;float k=exp(-.5*x*x/(r*r));vec4 c=texture2D(t,v+s*x);o+=c*c*k;w+=k;}gl_FragColor=sqrt(o/w);}`;
const COMBINE = `${HEAD}uniform sampler2D core;uniform sampler2D halo;uniform float k;
vec4 pulse(sampler2D m){vec4 c=texture2D(m,v);c*=c;return c.a>0.?c*(min(1.,c.a*k)/c.a):c;}
vec4 screen(vec4 a,vec4 b){return a+b-a*b;}
void main(){vec4 o=screen(screen(gem(),pulse(halo)),pulse(core));gl_FragColor=o.a>0.?vec4(srgb(clamp(o.rgb/o.a,0.,1.))*o.a,o.a):vec4(0.);}`;

/** Expects the video frame already uploaded to `videoTexture`. */
export function createGlow(gl: WebGLRenderingContext, videoTexture: WebGLTexture, halfPixel: number) {
  const build = (source: string) => {
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, source],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  };
  const target = (size: number) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer, size };
  };

  const bright = build(BRIGHT);
  const blur = build(BLUR);
  const combine = build(COMBINE);
  if (!bright || !blur || !combine) return null;
  const source = target(302);
  const coreHalf = target(302);
  const core = target(302);
  const haloHalf = target(151);
  const halo = target(151);
  const at = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name);

  const pass = (program: WebGLProgram, to: ReturnType<typeof target> | null, texture: WebGLTexture) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
    gl.viewport(0, 0, to?.size ?? gl.drawingBufferWidth, to?.size ?? gl.drawingBufferHeight);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };
  const triangle = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const blurInto = (half: ReturnType<typeof target>, full: ReturnType<typeof target>, radius: number) => {
    for (const [to, from, x, y] of [
      [half, source, 1, 0],
      [full, half, 0, 1],
    ] as const) {
      pass(blur, to, from.texture);
      gl.uniform2f(at(blur, "s"), x, y);
      gl.uniform1f(at(blur, "r"), radius / GLOW_CANVAS_SCALE);
      triangle();
    }
  };

  return () => {
    pass(bright, source, videoTexture);
    gl.uniform1f(at(bright, "h"), halfPixel);
    triangle();
    blurInto(coreHalf, core, GLOW_CORE);
    blurInto(haloHalf, halo, GLOW_HALO);

    pass(combine, null, videoTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, core.texture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, halo.texture);
    gl.uniform1i(at(combine, "core"), 1);
    gl.uniform1i(at(combine, "halo"), 2);
    gl.uniform1f(at(combine, "h"), halfPixel);
    const phase = (performance.now() / 1000 / GLOW_PERIOD_S) % 1;
    gl.uniform1f(at(combine, "k"), GLOW_PEAK * (1 - Math.abs(2 * phase - 1)));
    triangle();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTexture);
  };
}
