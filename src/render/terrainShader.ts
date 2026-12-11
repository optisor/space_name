/** GLSL for the ground. Ported from the approved look C prototype; see docs/design/look.md section 4. */

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 aW0; attribute vec4 aW1; attribute vec4 aUnder; attribute vec4 aCut; attribute vec4 aGlint;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec4 vUnder; varying vec4 vCut; varying vec4 vGlint; varying vec3 vWn;
uniform float uCurve; uniform vec3 uEye;`;

/**
 * Horizon drop for the terrain, applied at begin_vertex (before instancing) and measured from the main camera.
 * It lowers object-space y, so it relies on chunk meshes having no rotation or scale.
 */
export const CURVE = /* glsl */ `
if (uCurve > 0.0) {
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec2 d = wp.xz - uEye.xz;
  transformed.y -= dot(d, d) / (2.0 * uCurve);
}`;

/** Full replacement for #include <project_vertex>: drops each vertex in world space (so rotated meshes drop straight down), measured from the main camera. */
export const PROJECT_CURVED = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
vec4 wp = modelMatrix * mvPosition;
if ( uCurve > 0.0 ) { vec2 cd = wp.xz - uEye.xz; wp.y -= dot( cd, cd ) / ( 2.0 * uCurve ); }
mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;`;

export const VERTEX_BODY = /* glsl */ `
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vW0 = aW0; vW1 = aW1; vUnder = aUnder; vCut = aCut; vGlint = aGlint;
vWn = normalize(mat3(modelMatrix) * objectNormal);`;

/** 1 where carvable chunks draw the column holding p (inside the hole window), else 0. Needs uHole and uHoleRect. */
export const HOLE_READY = /* glsl */ `
float holeReady(vec2 p){ vec2 hu = (p - uHoleRect.xy) / uHoleRect.z;
  return hu.x >= 0.0 && hu.y >= 0.0 && hu.x < 1.0 && hu.y < 1.0 ? step(0.5, texture2D(uHole, hu).r) : 0.0; }`;

export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform vec3 uSlotTrue[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
uniform float uFresh; uniform float uMark; uniform float uGlintScale;
uniform float uGlintSize; uniform float uGlintDensity;
uniform sampler2D uHole; uniform vec4 uHoleRect; uniform float uHoleOn;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec4 vUnder; varying vec4 vCut; varying vec4 vGlint; varying vec3 vWn;
// Hash that stays precise at planet coordinates (thousands of metres): the first fract keeps the numbers small.
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.0)); }
${HOLE_READY}
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
// Each octave is rotated so value-noise contours do not line up with the axes.
float fbm(vec2 p){ float s=0.0,a=0.5; mat2 r = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vn(p); p=r*p+17.1; a*=0.5; } return s/0.9375; }
vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0,d2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+h22(i+o)*0.9-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1), sqrt(d2)-sqrt(d1)); }
vec2 tiny(vec2 p, float px){ vec2 acc = vec2(0.0); float sc = 1.2;
  for(int s=0;s<3;s++){ float fw = 1.0 - smoothstep(sc*0.08, sc*0.35, px); vec2 q = p/sc; vec2 i = floor(q);
    // The four nearest cells (not all nine) keep the compiled shader small; radii are capped so rims stay inside them.
    vec2 o = step(0.5, fract(q)) - 1.0;
    for(int y=0;y<=1;y++) for(int x=0;x<=1;x++){ vec2 c = i+o+vec2(x,y); float on = step(h21(c+3.1*float(s)), 0.3);
      vec2 ctr = c + 0.25 + 0.5*h22(c+7.0); float R = 0.12 + 0.2*pow(h21(c+11.0), 2.0); float d = length(q-ctr)/R;
      float fresh = h21(c+19.0); fresh = fresh*fresh*fresh;
      float depth = (0.05+0.15*fresh)*2.0*R*sc, rim = (0.01+0.03*fresh)*2.0*R*sc;
      acc.x += on*fw*(d < 1.0 ? -depth + (depth+rim)*d*d : rim*max(0.0, pow(d,-3.0) - 0.244)/0.756); // the rim tail reaches zero smoothly at 1.6 R
      acc.y = max(acc.y, on*fw*fresh*exp(-pow((d-1.0)/0.18,2.0))); }
    sc *= 2.8; }
  return acc; }`;

/**
 * Height-grid side of the hole: discards a pixel only when every point uHoleRect.w metres round it is in a ready column,
 * so the tiles reach that far into the carvable side and cover the carvable mesh's edge, which zigzags up to half a
 * metre either side of the column line. The tiles are drawn with a polygon offset, so the carvable mesh wins where both
 * draw. Expects `p`, the pixel's world xz.
 */
export const HOLE_DISCARD = /* glsl */ `
{ float e = uHoleRect.w;
  if (holeReady(p + vec2(e, e)) * holeReady(p + vec2(-e, e)) * holeReady(p + vec2(e, -e)) * holeReady(p + vec2(-e, -e)) > 0.5) discard; }`;

/**
 * The hole test of the terrain material, injected after clipping_planes_fragment. uHoleOn is a per-material uniform, so
 * every terrain material shares this program: 1 on height-grid tiles (discard over ready columns), −1 on carvable
 * surface chunks (discard outside them, so the mesh stops exactly on the column line), 0 for neither.
 */
export const HOLE_TEST = /* glsl */ `
if (uHoleOn > 0.5) { vec2 p = vWp.xz; ${HOLE_DISCARD} }
else if (uHoleOn < -0.5 && holeReady(vWp.xz) < 0.5) discard;`;

/** Unrolled per-slot code: GLSL compilers on Windows (D3D) take many seconds over loops that index arrays. */
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];
const W = (i: number) => `${i < 4 ? 'vW0' : 'vW1'}.${'xyzw'[i % 4]}`;
/** A slot's colour: the planet-tinted look, or its true brighter colour on fresh-cut rock. */
const C = (i: number) => `mix(uSlotCol[${i}], uSlotTrue[${i}]*uFresh, freshE)`;

export const FRAGMENT_COLOUR = /* glsl */ `
// Three-sided projection. Steeper pixels pick one wall plane by a noise dither weighted by facing: one pattern
// evaluation (one Voronoi call), and the switch between planes breaks into ragged patches instead of a straight seam.
// The top share comes from |ny| alone: 1 on every slope under about 37 degrees (dune slip faces included), whatever
// way it faces, so that ground keeps the top projection exactly and undug ground looks as before; 0 above about 53
// degrees. (Plain pow-4 weights gave gentle dunes a few per cent of wall weight, and the dither drew that as
// single-pixel specks of the wall pattern.) Between 37 and 53 degrees top and wall share the slope in ragged patches;
// the top/side switch is dithered by noise, so on a rounded cut it never follows one slope contour. The dither is
// mostly coarse (about 1.7 m) and gently stretched, so patches stay wider than a pixel where cliffs are seen; a weaker
// finer octave (about 0.4 m) roughens their edges. It is capped below 1, so a saturated dither never falls through to
// the top projection on a wall. A wall takes the x plane or the z plane by the sign of ex = (x^2 - z^2) / (x^2 + z^2)
// (1 facing x, -1 facing z, 0 diagonal; nothing divides by zero) plus the dither, at most 0.6 either way, so the switch
// wanders over facings 27 to 63 degrees round the diagonal in ragged patches from half a metre to a few metres: on a
// round pit wall or a tunnel's rounded end it never gathers into one vertical line, and no face takes a plane more than
// 63 degrees off it. (On walls the top/side switch does not use the dither, so it is free for this.)
// Steep facets (from the position's derivatives) lose their top share, fully above about 73 degrees and fading out by
// 57: smoothed vertex normals tilt upward on the steep facets beside a sharp lip, and the top projection there smears
// every feature down the wall. The facet normal is constant per triangle, so the veto is kept to steep facets, where the
// vertex-normal ramp has mostly removed the top share already; on ordinary slopes the dithered vertex-normal ramp decides
// alone and no switch snaps to triangle edges.
vec3 an = abs(normalize(vWn));
vec3 gn = abs(normalize(cross(dFdx(vWp), dFdy(vWp))));
float tTop = min(clamp((an.y - 0.6) / 0.2, 0.0, 1.0), clamp((gn.y - 0.3) / 0.25, 0.0, 1.0));
float hx = an.x*an.x, hz = an.z*an.z; float ex = (hx - hz) / max(hx + hz, 1e-6);
float pxTop = length(fwidth(vWp.xz)), pxSide = 0.8165 * length(fwidth(vWp));
vec2 dq = vec2(vWp.x + 0.71*vWp.y, vWp.z - 0.53*vWp.y);
float dz = clamp((0.72*vn(dq * 0.6) + 0.28*vn(dq * 2.3 + 7.7) - 0.5) * 1.3 + 0.5, 0.0, 0.999);
float sw = clamp((dz - 0.5) * 2.4, -0.6, 0.6);
vec2 P = vWp.xz; float px = pxTop;
if (tTop < 0.9 + 0.09 * dz) { px = pxSide; P = dz < 1.0 - tTop ? (ex + sw > 0.0 ? vWp.zy : vWp.xy) : vWp.xz; }
// Where neighbouring pixels picked different planes, P jumps by metres inside one 2x2 block and the bump slope there
// would be huge; such blocks get no bump, or every patch edge draws a dark outline. Never true on the top projection.
float seam = step(2.0 * px + 0.02, length(fwidth(P)));
float near = 1.0 - smoothstep(0.04, 0.25, px); float mid = 1.0 - smoothstep(0.3, 1.5, px);
// Edge noise: three pairs of fields, computed once. Each slot mixes each pair at its own angle (seeded by its colour,
// so neighbouring chunks agree), which gives every material its own ragged boundary without per-slot noise calls.
vec2 nA = vec2(fbm(P*0.22), fbm(P*0.22 + 41.3)) - 0.5;
vec2 nB = vec2(fbm(P*0.7 + 13.1), fbm(P*0.7 + 77.7)) - 0.5;
float H = fbm(P*4.0);
// Fresh cut, roughened: the interpolated amount is sharpened round its middle and pushed about by noise at two
// scales, so the edge of cut rock wanders and never follows the triangle edges of the 1 m lattice. The noise is
// plane-free (two skewed planar coordinates, each blind along a different wall direction), so the projection patches
// cannot flip a pixel between weathered and fresh; its outer limit wanders too, instead of a straight contour.
vec2 fq = vec2(vWp.x - 0.62*vWp.y, vWp.z + 0.77*vWp.y);
float freshE = clamp((vCut.x - 0.5) * 2.5 + (vn(fq * 1.3 + 31.7) - 0.5) * 1.6 + (dz - 0.5) * 0.8 + 0.5, 0.0, 1.0)
  * smoothstep(0.0, 0.35, vCut.x + 0.3 * (dz - 0.5));
// Bare rock: fresh cuts and natural cave walls carry no surface dust.
float bare = max(freshE, vCut.y);
mat2 rot = mat2(0.8,0.6,-0.6,0.8);
vec2 nC = vec2(vn(rot*P*2.3), vn(rot*P*2.3 + 29.9)) - 0.5;
// Fine edge noise fades out once it is smaller than a pixel, or the boundary breaks into speckled steps.
float fB = 1.0 - smoothstep(0.35, 1.4, px), fC = 1.0 - smoothstep(0.1, 0.45, px);
int m = 0, m2 = 0; float best = -9.0, best2 = -9.0; float sc; float th;
${SLOTS.map((i) => `th = fract(dot(uSlotCol[${i}], vec3(91.7, 37.3, 17.9))) * 6.2832;
sc = ${W(i)} < 0.001 ? -9.0 : ${W(i)} + 0.85*dot(nA, vec2(cos(th), sin(th))) + 0.55*fB*dot(nB, vec2(cos(th*1.7+1.0), sin(th*1.7+1.0))) + 0.28*fC*dot(nC, vec2(cos(th*2.3+2.0), sin(th*2.3+2.0)));
if(sc > best){ best2 = best; m2 = m; best = sc; m = ${i}; } else if(sc > best2){ best2 = sc; m2 = ${i}; }`).join('\n')}
vec3 col = vec3(0.5); vec3 col2 = vec3(0.5); float pat = 0.0; float relief = 1.0;
${SLOTS.map((i) => `if(m == ${i}){ col = ${C(i)}; pat = uSlotPat[${i}]; relief = uSlotRelief[${i}]; } if(m2 == ${i}) col2 = ${C(i)};`).join('\n')}
// Antialias the edge: within about a pixel of the boundary, blend half-way toward the runner-up's base colour.
float gap = min(best - best2, 0.5); float gapW = fwidth(gap);
float edgeMix = best2 > -8.0 && gap < 0.06 ? 0.5 * (1.0 - clamp(gap / max(min(gapW, 0.06), 1e-4), 0.0, 1.0)) : 0.0;
if(best2 <= -8.0) col2 = col;
col = mix(col, col2, edgeMix);
float bumpH = 0.0;
// Shared noise for the patterns, computed once: separate noise calls in every branch made the shader take
// several seconds to compile on Windows. nA and nB (from the edge noise) are the 0.22 and 0.7 per-metre scales.
vec2 L = vec2(fbm(P*0.05), fbm(P.yx*0.05 + 5.0));
float A1 = nA.x + 0.5, A2 = nA.y + 0.5, B1 = nB.x + 0.5, B2 = nB.y + 0.5;
// One Voronoi call for whichever pattern this pixel uses.
vec2 vin = pat < 0.5 ? P*7.0
  : pat < 2.5 ? P*0.45 + 0.8*L
  : pat < 3.5 ? P*0.18 + 0.4*L
  : P*0.05 + 0.6*L;
vec2 v = vor(vin);
if(pat < 0.5){ col = mix(col, vUnder.rgb, vUnder.a * (1.0 - freshE)); col *= 0.88 + 0.24*B1;
  float peb = 1.0-smoothstep(0.05,0.16,v.x);
  float has = step(0.7,h21(floor(P*7.0))) * (h21(floor(P*7.0)+3.0) > 0.5 ? -0.6 : 1.0);
  col *= 1.0 - 0.3*peb*has*near*(1.0 - bare); bumpH = (A1 - 0.5)*0.25 + H*0.03*near; }
else if(pat < 1.5){ float r1 = sin(dot(P, uWind)*6.0 + 2.0*A2); float r2 = sin(dot(P, uWind)*1.6 + 3.0*L.x);
  // Wind ripples belong to loose sand at the surface: bare rock (cut or cave) has none, or a wall would carry straight
  // parallel stripes.
  float rw = 1.0 - bare;
  col *= 0.95 + (0.05*r2*mid + 0.03*r1*near)*rw; bumpH = (r1*0.02*near + r2*0.08*mid)*rw; }
else if(pat < 2.5){ float crack = (1.0-smoothstep(0.02, 0.1 + px*0.45, v.y)) * (1.0 - smoothstep(0.15, 0.6, px));
  col *= 0.8 + 0.4*h21(floor(vin)+v.x)*mid + 0.2*(1.0-mid); col = mix(col, col*0.35, crack*mid); col *= mix(0.85, 1.0, mid); col += 0.06*pow(vn(P*7.0),8.0)*near;
  bumpH = -crack*0.35*mid + vn(P*1.5)*0.5*mid + H*0.08*near; }
else if(pat < 3.5){ float lw = 0.07 + 3.0*px*0.18; float rimL = (1.0-smoothstep(0.0,lw,v.y)) * (0.07/lw); // widen thin lines to a pixel and dim them to match, so they never break into dots
  col = mix(col, col*0.72, rimL*0.8); col *= 0.96 + 0.06*B2; bumpH = rimL*0.12 + H*0.02; }
else if(pat < 4.5){ float lam = sin((vWp.y + 0.035*P.x + 6.0*L.x)*5.0);
  col *= 0.94 + 0.03*lam*near + 0.12*fbm(P*0.4 + vWp.y*0.1);
  float jw = 0.05 + 3.0*px*0.09; float joint = (1.0-smoothstep(0.0,jw,abs(fract((P.x*0.7+P.y*0.7)/11.0 + 0.3*L.y + vWp.y*0.006)-0.5))) * (0.05/jw);
  col *= 1.0 - joint*0.18*mid; // Bedding shows in colour only: a bump that follows height jumps at every triangle edge, and one of x + z alone draws straight streaks.
  bumpH = -joint*0.2*mid + (fbm(rot*P*0.5 + 0.3*L) - 0.5)*0.35*mid; }
else { float fw = 0.012 + 3.0*px*0.05; float fr = (1.0-smoothstep(0.0,fw,v.y)) * (0.012/fw) * step(0.55, L.y) * mid;
  col *= 0.95 + 0.07*B1; col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + B2*0.2; }
// Tool marks on fresh-cut rock, from the shared noise: laser cups, broad smooth curves from the borer and the
// vehicle, and shattered faces from a charge. The curves' direction is not fixed: two slow waves (about 50 m across)
// add to the phase a slope as large as the base one, so the band direction swings right round across the world and
// pits a few tens of metres apart get different directions; A1 and B1 then bend each band by a further 15-20 degrees.
// The kinds arrive as weights premultiplied by fresh (vCut.z curves, vCut.w shattered, the rest of fresh laser cups),
// so the share of each is a ratio that interpolates smoothly and never passes through another tool's marks.
float mkS = vCut.z / max(vCut.x, 1e-4), mkC = vCut.w / max(vCut.x, 1e-4), mkL = max(0.0, 1.0 - mkS - mkC);
float mk = mkL * -0.1 * (1.0 - smoothstep(0.0, 0.3, length(nC)))
  + mkS * 0.08 * sin(dot(vWp, vec3(0.9, 1.3, 0.7)) * 1.2 + 12.0 * (sin(dot(vWp, vec3(0.083, 0.031, 0.079)) + 1.7) + sin(dot(vWp, vec3(-0.061, 0.088, 0.072)) + 4.1)) + 6.0 * A1 + 3.0 * B1)
  + mkC * (0.18 * (H - 0.5) + 0.1 * (abs(fract(A2 * 5.0) - 0.5) - 0.25))
  + 0.05 * (H - 0.5); // a fine grain on every cut face, whatever the material's own pattern
// The bump blends by the smooth fresh amount, not the sharpened one, so it does not step across the fresh edge.
bumpH = mix(bumpH, 0.3 * bumpH + mk * uMark, smoothstep(0.0, 1.0, vCut.x));
col *= (1.0 + 0.6 * mk * uMark * freshE) * (1.0 + 0.15 * (H - 0.5) * freshE);
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.0 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0) * (1.0 - bare);
// Each material has its own bumps, so bump height jumps at a boundary; fade it to zero over a few pixels there,
// or the lighting draws a dark stepped outline along the edge.
float edgeFlat = best2 > -8.0 ? clamp(gap / max(8.0 * gapW, 1e-4), 0.0, 1.0) : 1.0;
// Seam blocks keep a small plane-free bump, so the band along a plane switch is no flatter than the rock round it.
bumpH = (bumpH + tc.x * tiw) * relief * edgeFlat * (1.0 - seam) + seam * 0.04 * (dz - 0.5); col *= 1.0 + 0.35*tc.y*tiw;
// Ore glints on exposed rock: tiny specks in the commodity colour, at jittered points of a fine grid, one per cell
// at most. The share of cells with a speck grows with the grade (uGlintDensity at the richest), so low-grade rock
// shows only a scattered few. Specks are sized in metres (uGlintSize), measured in metres so they stay round, and
// widened to about a pixel at least, dimmed by the area they were widened over; they fade out once the grid itself is
// finer than a pixel. The grid is bent by the shared slow noise, so no row of it stays straight, and the cells are
// hashed modulo 1024: the hash loses float precision on world-sized cell numbers and then draws rows of its own.
vec2 gq = P * uGlintScale + 3.0 * vec2(A1, B1); vec2 gi = floor(gq); vec2 gk = mod(gi, 1024.0);
vec2 gj = h22(gk + 1.7);
// Widened by the narrow side of the pixel footprint only: on a wall seen edge-on the long side spans centimetres
// along the view, and widening by it drew each speck as a streak.
float gR = max(uGlintSize, 0.6 * min(length(dFdx(vWp)), length(dFdy(vWp))));
float gD = length(fract(gq) - 0.15 - 0.7 * gj) / uGlintScale;
float glintSpeck = vGlint.a > 0.0
  ? step(h21(gk + 5.3), uGlintDensity * min(vGlint.a, 1.0)) * (1.0 - smoothstep(0.25 * gR, gR, gD))
    * (uGlintSize * uGlintSize) / (gR * gR) * (1.0 - smoothstep(0.5, 1.0, px * uGlintScale))
  : 0.0;
// Each speck is a small mirror facing its own way (from its jitter, no extra hash), so it flashes when it faces
// between the light and the eye and is dull otherwise.
vec3 gFacet = vec3(gj.x - 0.5, fract(gj.x * 7.13 + gj.y * 3.71) - 0.5, gj.y - 0.5) * 1.6;
col = mix(col, vGlint.rgb * 1.5, min(1.0, glintSpeck * 1.2));
diffuseColor.rgb = col;`;

/** Glints are glossy and partly metallic. Their own light is a dim glow plus a flash when the speck's facet faces the
 * eye (where the camera lamp and, near enough, the light behind the viewer reflect straight back). */
export const FRAGMENT_ROUGHNESS = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.12, glintSpeck);`;
export const FRAGMENT_METALNESS = /* glsl */ `
metalnessFactor = mix(metalnessFactor, 0.5, glintSpeck);`;
export const FRAGMENT_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += vGlint.rgb * glintSpeck * (0.35 + 2.0 * pow(max(dot(normal, normalize(vViewPosition)), 0.0), 12.0));`;

export const FRAGMENT_NORMAL = /* glsl */ `
{ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float bx = dFdx(bumpH), by = dFdy(bumpH);
  vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
  vec3 gr = sign(det) * (bx * r1 + by * r2) * uBump;
  // Cap the tilt at about 30 degrees: a sharp bump edge inside one 2x2 pixel block otherwise turns into black dots.
  float cap = 0.6 * abs(det), gl = length(gr); if (gl > cap) gr *= cap / gl;
  // Seen nearly edge-on (a crater lip, the far side of a ridge) a pixel spans metres of bump along the view, so
  // neighbouring pixels hit the cap in turn and draw a dotted line along the edge; fade the bump out there.
  gr *= smoothstep(0.08, 0.3, abs(dot(normal, normalize(vViewPosition))));
  normal = normalize(abs(det) * normal - gr);
  // A glint speck faces its own way: its facet, turned into view space, tilts the normal at the speck.
  normal = normalize(normal + glintSpeck * (viewMatrix * vec4(gFacet, 0.0)).xyz); }`;
