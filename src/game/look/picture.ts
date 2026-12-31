import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { MIRROR, type Place } from './place';

/**
 * How a frame of the station is made (station graphics design): what the floor mirrors, then the scene with all its light,
 * the dark in its corners, the glow about its lamps, and last the colours of the screen.
 */
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const shader = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string): FullScreenQuad => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false }));

/** How dark a spot is for what is near about it, worked out from the depths alone: r the light left, g how far it is. */
const CORNERS = `uniform sampler2D depth; uniform vec2 px; uniform mat4 inv; uniform float tall;
// Read in the middle of a point: a half-size point lies on the edge between four.
vec3 at(vec2 u){ vec2 z=vec2(textureSize(depth,0)); u=(floor(u*z+.25)+.5)/z; vec4 p=inv*vec4(vec3(u,textureLod(depth,u,0.).r)*2.-1.,1.); return p.xyz/p.w; }
void main(){ vec2 z=1./vec2(textureSize(depth,0)); vec3 p=at(vUv); if(-p.z>60.){ gl_FragColor=vec4(1.,-p.z,0.,1.); return; }
 vec3 l=p-at(vUv-vec2(z.x,0.)), r=at(vUv+vec2(z.x,0.))-p, d=p-at(vUv-vec2(0.,z.y)), u=at(vUv+vec2(0.,z.y))-p;
 vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r, abs(d.z)<abs(u.z)?d:u)); float R=.55, s=min(.22, R*tall/-p.z), o=0.; ivec2 g=ivec2(gl_FragCoord.xy)&3; float a=float((g.x*5+g.y*7+(g.x&g.y)*2)&15)*.3927;
 for(int i=0;i<11;i++){ float k=(float(i)+.5)/11.; vec2 q=vUv+vec2(cos(a)*px.x/px.y,sin(a))*k*s; a+=2.4; if(any(greaterThan(abs(q-.5),vec2(.5)))) continue; vec3 v=at(q)-p; float e=dot(v,v); o+=max(0.,dot(v,n)-.018-.006*-p.z)/(e+.012)*smoothstep(R*R,0.,e)*.34; }
 gl_FragColor=vec4(max(0.,1.-o*.62*smoothstep(45.,20.,-p.z)),-p.z,0.,1.); }`;
const SMOOTH = `uniform sampler2D map; uniform vec2 px; void main(){ vec2 c=texture2D(map,vUv).rg; float s=0.,w=0.; for(int x=-2;x<2;x++) for(int y=-2;y<2;y++){ vec2 t=textureLod(map,vUv+vec2(x,y)*px,0.).rg; float k=1./(1.+40.*abs(t.g-c.g)/max(c.g,.5)); s+=t.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
const JOIN = `uniform sampler2D map, corners; uniform float on; void main(){ vec4 c=texture2D(map,vUv); float a=mix(1.,texture2D(corners,vUv).r,on), l=dot(c.rgb,vec3(.3,.6,.1)); gl_FragColor=vec4(c.rgb*mix(a,1.,smoothstep(.9,2.,l)),1.); }`;
/** Bright light goes to white softly (as three's neutral tone mapping has it), a little dark at the picture's edges. */
const LAST = `uniform sampler2D map; uniform float light; void main(){ vec3 c=max(texture2D(map,vUv).rgb,0.)*light; vec2 e=vUv-.5; c*=1.-.35*dot(e,e);
 float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b)); if(p>=.76){ float d=.24, n=1.-d*d/(p+d-.76), g=1.-1./(.15*(p-n)+1.); c=mix(c*n/p,vec3(n),g); }
 c=mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));
 c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.; gl_FragColor=vec4(c,1.); }`;

/** What is left out, step by step, on a computer that is too slow for all of it. */
export const STEPS = 4;

export class Picture {
  /** 0: everything; 1: no dark corners; 2: no mirror in the floor; 3: fewer points; 4: fewer still. */
  step = 0;
  private readonly main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  private readonly work = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly half = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false }));
  private readonly ref = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private readonly bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.7, 1.15);
  private readonly low = new THREE.PerspectiveCamera();
  private readonly u = { depth: { value: this.main.depthTexture }, px: { value: new THREE.Vector2() }, inv: { value: new THREE.Matrix4() }, tall: { value: 1 } };
  private readonly corners = shader(this.u, CORNERS);
  private readonly smooth = shader({ map: { value: this.half[0].texture }, px: this.u.px }, SMOOTH);
  private readonly on = { value: 1 };
  private readonly join = shader({ map: { value: this.main.texture }, corners: { value: this.half[1].texture }, on: this.on }, JOIN);
  private readonly bright = { value: 1 };
  private readonly last = shader({ map: { value: this.work.texture }, light: this.bright }, LAST);
  private slow = 0;
  private quick = 0;

  constructor(private readonly r: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly cam: THREE.PerspectiveCamera) {
    // Colours stay as light until the last step; so every shader is made once, for that.
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.autoClear = true;
    MIRROR.ref.value = this.ref.texture;
    this.low.matrixAutoUpdate = this.low.matrixWorldAutoUpdate = false;
  }

  /** In points of the screen. */
  size(w: number, h: number): void {
    const k = this.step >= 4 ? 0.62 : this.step >= 3 ? 0.8 : 1, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), a = Math.max(1, W >> 1), b = Math.max(1, H >> 1);
    this.main.setSize(W, H);
    this.work.setSize(W, H);
    this.bloom.setSize(W, H);
    this.ref.setSize(a, b);
    for (const t of this.half) t.setSize(a, b);
    MIRROR.size.value.set(W, H);
    this.u.px.value.set(1 / a, 1 / b);
    this.asked = [w, h];
  }
  private asked: [number, number] = [4, 4];

  /** A frame that took so long, s: too many slow ones, and something is left out. True when it changed. */
  watch(dt: number): boolean {
    if (dt > 0.09) return false;
    this.slow = dt > 1 / 42 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    this.quick += dt;
    if (this.slow < 2.5 || this.step >= STEPS || this.quick < 6) return false;
    this.step++;
    this.slow = this.quick = 0;
    this.size(...this.asked);
    return true;
  }

  /** `here`: the level place you stand in, whose floor mirrors; `night` 0 to 1. */
  draw(here: Place | null, night: number): void {
    const { r, scene, cam } = this;
    const mirrors = here && this.step < 2 ? here : null;
    // Where all things are is worked out once, not for the mirror and the picture each.
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    if (mirrors) {
      const m = this.low, floors = mirrors.group.children.filter((o) => o.userData.floor);
      // Seen from under the floor, left and right changed so that faces keep the way they go round.
      FLIP.makeTranslation(mirrors.level.x, mirrors.level.y, 0).multiply(TURN.makeRotationZ(mirrors.angle)).multiply(TURN.makeScale(1, -1, 1)).multiply(TURN.makeRotationZ(-mirrors.angle)).multiply(TURN.makeTranslation(-mirrors.level.x, -mirrors.level.y, 0));
      m.matrixWorld.copy(FLIP).multiply(cam.matrixWorld);
      m.matrixWorldInverse.copy(cam.matrixWorldInverse).multiply(FLIP);
      m.projectionMatrix.copy(TURN.makeScale(-1, 1, 1)).multiply(cam.projectionMatrix);
      m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
      for (const f of floors) f.visible = false;
      r.setRenderTarget(this.ref);
      r.render(scene, m);
      for (const f of floors) f.visible = true;
      mirrors.mirrors = true;
    }
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    scene.matrixWorldAutoUpdate = true;
    if (mirrors) mirrors.mirrors = false;
    this.on.value = this.step < 1 ? 1 : 0;
    if (this.step < 1) {
      this.u.inv.value.copy(cam.projectionMatrixInverse);
      this.u.tall.value = cam.projectionMatrix.elements[5] / 2;
      this.pass(this.corners, this.half[0]);
      this.pass(this.smooth, this.half[1]);
    }
    this.pass(this.join, this.work);
    this.bloom.strength = 0.2 + 0.32 * night;
    this.bloom.render(r, null as unknown as THREE.WebGLRenderTarget, this.work, 0, false);
    this.pass(this.last, null);
  }
  private pass(q: FullScreenQuad, to: THREE.WebGLRenderTarget | null): void {
    this.r.setRenderTarget(to);
    q.render(this.r);
  }
}
const FLIP = new THREE.Matrix4(), TURN = new THREE.Matrix4();
