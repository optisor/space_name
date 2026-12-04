/** GLSL for the ground. Ported from the approved look C prototype; see docs/design/look.md section 4. */

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 aW0; attribute vec4 aW1; attribute vec3 aUnder;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec3 vUnder;
uniform float uCurve; uniform vec3 uEye;`;

/** Horizon drop for the terrain, applied at begin_vertex (before instancing) and measured from the main camera. */
export const CURVE = /* glsl */ `
if (uCurve > 0.0) {
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec2 d = wp.xz - uEye.xz;
  transformed.y -= dot(d, d) / (2.0 * uCurve);
}`;

/** Full replacement for #include <project_vertex>: drops each instance from its own position, measured from the main camera. */
export const PROJECT_CURVED = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
if ( uCurve > 0.0 ) {
	vec2 cd = ( modelMatrix * mvPosition ).xz - uEye.xz;
	mvPosition.y -= dot( cd, cd ) / ( 2.0 * uCurve );
}
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;

export const VERTEX_BODY = /* glsl */ `
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vW0 = aW0; vW1 = aW1; vUnder = aUnder;`;

export const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSlotCol[8]; uniform float uSlotPat[8]; uniform float uSlotRelief[8];
uniform float uTiny; uniform float uBump; uniform vec2 uWind;
varying vec3 vWp; varying vec4 vW0; varying vec4 vW1; varying vec3 vUnder;
// Hash that stays precise at planet coordinates (thousands of metres): the first fract keeps the numbers small.
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.0)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
// Each octave is rotated so value-noise contours do not line up with the axes.
float fbm(vec2 p){ float s=0.0,a=0.5; mat2 r = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vn(p); p=r*p+17.1; a*=0.5; } return s/0.9375; }
vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0,d2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+h22(i+o)*0.9-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1), sqrt(d2)-sqrt(d1)); }
vec2 tiny(vec2 p, float px){ vec2 acc = vec2(0.0); float sc = 1.2;
  for(int s=0;s<3;s++){ float fw = 1.0 - smoothstep(sc*0.08, sc*0.35, px); vec2 q = p/sc; vec2 i = floor(q);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = i+vec2(x,y); float pr = h21(c+3.1*float(s)); if(pr > 0.3) continue;
      vec2 ctr = c + 0.2 + 0.6*h22(c+7.0); float R = 0.12 + 0.55*pow(h21(c+11.0), 2.0); float d = length(q-ctr)/R;
      float fresh = h21(c+19.0); fresh = fresh*fresh*fresh;
      float depth = (0.05+0.15*fresh)*2.0*R*sc, rim = (0.01+0.03*fresh)*2.0*R*sc;
      if(d < 1.0) acc.x += fw*(-depth + (depth+rim)*d*d); else if(d < 2.2) acc.x += fw*rim*pow(d,-3.0);
      acc.y = max(acc.y, fw*fresh*exp(-pow((d-1.0)/0.18,2.0))); }
    sc *= 2.8; }
  return acc; }`;

export const FRAGMENT_COLOUR = /* glsl */ `
float wts[8]; wts[0]=vW0.x; wts[1]=vW0.y; wts[2]=vW0.z; wts[3]=vW0.w; wts[4]=vW1.x; wts[5]=vW1.y; wts[6]=vW1.z; wts[7]=vW1.w;
vec2 P = vWp.xz; float px = length(fwidth(P));
float near = 1.0 - smoothstep(0.04, 0.25, px); float mid = 1.0 - smoothstep(0.3, 1.5, px);
int m = 0, m2 = 0; float best = -9.0, best2 = -9.0;
// Only materials present at this vertex compete; each gets its own noise so every boundary is ragged.
for(int i=0;i<8;i++){ if(wts[i] < 0.001) continue; float fi = fract(dot(uSlotCol[i], vec3(91.7, 37.3, 17.9))) * 13.0; // seeded by the material's colour, not the slot number, so neighbouring chunks agree
  float s = wts[i] + (fbm(P*0.22 + fi*7.31)-0.5)*0.6 + (fbm(P*0.7 + fi*5.11)-0.5)*0.4 + (vn(mat2(0.8,0.6,-0.6,0.8)*P*2.3 + fi*3.17)-0.5)*0.2; if(s>best){ best2=best; m2=m; best=s; m=i; } else if(s>best2){ best2=s; m2=i; } }
vec3 col = vec3(0.5); float pat = 0.0; float relief = 1.0;
for(int i=0;i<8;i++){ if(i==m){ col = uSlotCol[i]; pat = uSlotPat[i]; relief = uSlotRelief[i]; } }
// Antialias the edge: within about a pixel of the boundary, blend half-way toward the runner-up's base colour.
float gap = best - best2; float edgeMix = best2 > -8.0 && gap < 0.06 ? 0.5 * (1.0 - clamp(gap / max(min(fwidth(gap), 0.06), 1e-4), 0.0, 1.0)) : 0.0;
vec3 col2 = col; for(int i=0;i<8;i++){ if(i==m2) col2 = uSlotCol[i]; }
col = mix(col, col2, edgeMix);
float bumpH = 0.0;
if(pat < 0.5){ col = mix(col, vUnder, 0.18); col *= 0.88 + 0.24*fbm(P*0.7);
  vec2 v = vor(P*7.0); float peb = 1.0-smoothstep(0.05,0.16,v.x);
  float has = step(0.7,h21(floor(P*7.0))) * (h21(floor(P*7.0)+3.0) > 0.5 ? -0.6 : 1.0);
  col *= 1.0 - 0.3*peb*has*near; bumpH = fbm(P*0.9)*0.25 + fbm(P*6.0)*0.03*near; }
else if(pat < 1.5){ float r1 = sin(dot(P, uWind)*6.0 + 2.0*fbm(P*0.3)); float r2 = sin(dot(P, uWind)*1.6 + 3.0*fbm(P*0.06));
  col *= 0.95 + 0.05*r2*mid + 0.03*r1*near; bumpH = r1*0.02*near + r2*0.08*mid; }
else if(pat < 2.5){ vec2 v = vor(P*0.45 + 0.8*vec2(fbm(P*0.08), fbm(P.yx*0.08 + 3.7))); float crack = (1.0-smoothstep(0.02, 0.1 + px*0.45, v.y)) * (1.0 - smoothstep(0.15, 0.6, px));
  col *= 0.8 + 0.4*h21(floor(P*0.45)+v.x)*mid + 0.2*(1.0-mid); col = mix(col, col*0.35, crack*mid); col *= mix(0.85, 1.0, mid); col += 0.06*pow(vn(P*7.0),8.0)*near;
  bumpH = -crack*0.35*mid + vn(P*1.5)*0.5*mid + fbm(P*4.0)*0.08*near; }
else if(pat < 3.5){ vec2 v = vor(P*0.18 + 0.4*vec2(fbm(P*0.05),fbm(P.yx*0.05))); float rimL = 1.0-smoothstep(0.0,0.07,v.y);
  col = mix(col, col*0.72, rimL*0.8); col *= 0.96 + 0.06*fbm(P*1.2); bumpH = rimL*0.12 + fbm(P*3.0)*0.02; }
else if(pat < 4.5){ float lam = sin((vWp.y + 0.035*P.x + 6.0*fbm(P*0.03))*5.0);
  col *= 0.94 + 0.03*lam*near + 0.12*fbm(P*0.4 + vWp.y*0.1);
  float joint = 1.0-smoothstep(0.0,0.05,abs(fract((P.x*0.7+P.y*0.7)/11.0 + 0.3*fbm(P*0.05 + vWp.y*0.02))-0.5));
  col *= 1.0 - joint*0.18*mid; bumpH = -joint*0.2*mid + 0.012*lam*near + fbm(vec2(P.x+P.y, vWp.y)*0.5)*0.35; }
else { vec2 v = vor(P*0.05 + 0.6*vec2(fbm(P*0.03), fbm(P.yx*0.03+5.0))); float fr = (1.0-smoothstep(0.0,0.012,v.y)) * step(0.55, fbm(P*0.02)) * mid;
  col *= 0.95 + 0.07*fbm(P*0.5); col = mix(col, col*0.75, fr*0.7); col += 0.25*pow(vn(P*9.0),14.0)*near; bumpH = -fr*0.08 + fbm(P*0.6)*0.2; }
vec2 tc = tiny(P, px); float tiw = uTiny * (pat > 0.5 && pat < 2.5 ? 0.0 : 1.0) * (pat > 3.5 && pat < 4.5 ? 0.0 : 1.0);
bumpH = (bumpH + tc.x * tiw) * relief; col *= 1.0 + 0.35*tc.y*tiw;
diffuseColor.rgb = col;`;

export const FRAGMENT_NORMAL = /* glsl */ `
{ vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float bx = dFdx(bumpH), by = dFdy(bumpH);
  vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
  vec3 gr = sign(det) * (bx * r1 + by * r2); normal = normalize(abs(det) * normal - gr * uBump); }`;
