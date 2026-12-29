import * as THREE from 'three';
import { PLANET_TYPES } from '../data/planetTypes';
import { posAt, type Body } from '../space/system';
import type { Deck } from './deck';
import { clamp, flat, holo, lightMat, V, type P3 } from './light';
import type { HerSeen } from './seen';

/** Only what is over the table is drawn: it fades at its edge. */
const CLIP = 'uniform mat4 inv;uniform float R;varying vec3 at;';
const AT_CLIP = `${CLIP}void main(){at=(inv*modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);`;
const EDGE = 'float edge=smoothstep(R,R*.9,length(at.xz));if(edge<=0.)discard;';
/** Worlds it can show at once; there are fewer. */
const MOST = 14;
const paint = (b: Body): number => (b.type ? PLANET_TYPES[b.type].surface[2] : 0xffffff);

/**
 * The real worlds as light over a table (ship looks design): she and her target always both on it, larger as they near,
 * her way ahead with the engine off, and the push she needs. What lies before her nose is on its far side.
 */
export function worlds(d: Deck<HerSeen>, R: number, p: P3, tilt: number): THREE.Group {
  const box = d.add(new THREE.Group(), p, [tilt, 0, 0]), inv = { value: new THREE.Matrix4() }, edge = { value: R }, shared = { inv, R: edge };
  d.ring(R * 0.985, Math.max(0.003, R * 0.008), d.c1, undefined, [Math.PI / 2, 0, 0], box);
  const grid = { c: { value: new THREE.Color(d.c1) }, sp: { value: 1 }, off: { value: new THREE.Vector2() } };
  d.mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), lightMat(grid, 'varying vec2 w,q;uniform vec2 off;void main(){q=position.xz;w=q+off;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
    `uniform vec3 c;uniform float sp;varying vec2 w,q;void main(){vec2 f=abs(fract(w/sp)-.5),a=fwidth(w/sp);float l=max(smoothstep(.5-a.x*1.5,.5,f.x),smoothstep(.5-a.y*1.5,.5,f.y));gl_FragColor=vec4(c*(l*.16+.035)*smoothstep(${R.toFixed(3)},${(R * 0.5).toFixed(3)},length(q)),1.);`), undefined, null, box);
  const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => V(Math.cos((i / 128) * Math.PI * 2), 0, Math.sin((i / 128) * Math.PI * 2))));
  const balls = Array.from({ length: MOST }, () => {
    const u = { ...shared, c: { value: new THREE.Color() } }, m = holo('#fff', 1.2, 0.1);
    const ball = d.mesh(new THREE.SphereGeometry(1, 26, 18), m, undefined, null, box), ring = new THREE.LineLoop(circle, lightMat(u, AT_CLIP, `${CLIP}uniform vec3 c;void main(){${EDGE}gl_FragColor=vec4(c*edge,1.);`));
    ring.frustumCulled = false;
    box.add(ring);
    return { ball, ring, u };
  });
  // The way ahead: green when it ends in the target's hands, red when on another world.
  const line = new THREE.BufferGeometry(), pts = new THREE.BufferAttribute(new Float32Array(250 * 3), 3).setUsage(THREE.DynamicDrawUsage), wu = { ...shared, c: { value: new THREE.Color() } };
  line.setAttribute('position', pts);
  const way = new THREE.Points(line, lightMat(wu, AT_CLIP + 'gl_PointSize=4.;', `${CLIP}uniform vec3 c;void main(){${EDGE}if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(c*edge*1.3,1.);`));
  way.frustumCulled = false;
  box.add(way);
  const me = d.mesh(new THREE.ConeGeometry(R * 0.028, R * 0.1, 12).rotateX(-Math.PI / 2), flat('#ffffff'), undefined, null, box);
  const goal = d.add(new THREE.LineLoop(circle, flat(d.c2, 1.4)), [0, 0, 0], null, box), meet = d.ring(R * 0.03, R * 0.005, d.c2, undefined, [Math.PI / 2, 0, 0], box);
  const arrow = d.add(new THREE.Group(), [0, 0, 0], null, box), shaft = d.mesh(new THREE.CylinderGeometry(R * 0.006, R * 0.006, 1, 6).translate(0, 0.5, 0), flat('#7ff3ff'), undefined, null, arrow), tip = d.mesh(new THREE.ConeGeometry(R * 0.022, R * 0.05, 10), flat('#7ff3ff'), undefined, null, arrow);
  const mid = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), up = V(0, 1, 0), nose = V(0, 0, 0), turn = new THREE.Quaternion();
  goal.frustumCulled = false;
  let span = 0, yaw = NaN, to: Body | null = null;
  /** From km in space to the table. */
  const put = (v: THREE.Vector3): THREE.Vector3 => v.sub(mid).applyQuaternion(turn).multiplyScalar(R / span);
  d.on((s, dt) => {
    const y = s.y, t = posAt(s.to, y.time, a), want = Math.max(s.to.R * 2.2, 12, t.distanceTo(y.p) * 0.72), k = to === s.to ? 1 - Math.exp(-dt * 2) : 1;
    mid.addVectors(y.p, t).multiplyScalar(0.5);
    span = span ? span * (want / span) ** k : want;
    nose.set(0, 0, -1).applyQuaternion(y.q);
    const now = Math.atan2(-nose.x, -nose.z);
    if (!Number.isFinite(yaw)) yaw = now;
    yaw += Math.atan2(Math.sin(now - yaw), Math.cos(now - yaw)) * (1 - Math.exp(-dt * 3));
    turn.setFromAxisAngle(up, -yaw);
    to = s.to;
    box.updateWorldMatrix(true, false);
    inv.value.copy(box.matrixWorld).invert();
    grid.sp.value = (R / span) * 10 ** Math.floor(Math.log10(span * 0.8));
    balls.forEach((o, i) => {
      const w = y.bodies[i], here = w ? put(posAt(w, y.time, b)) : null, r = w ? clamp((w.R * R) / span, R * 0.016, R * 0.32) : 0;
      o.ball.visible = !!here && Math.hypot(here.x, here.z) < R * 0.96;
      o.ring.visible = !!w?.parent && w.r / span > 0.08 && w.r / span < 60;
      if (!w || !here) return;
      o.ball.position.copy(here);
      o.ball.scale.setScalar(r);
      (o.ball.material.uniforms.c.value as THREE.Color).set(paint(w));
      o.ball.material.uniforms.k.value = w === s.to ? 1.7 : 1.1;
      if (w === s.to) {
        goal.position.copy(here);
        goal.scale.setScalar(r * 1.35 + R * (0.03 + 0.008 * Math.sin(s.t * 3)));
      }
      if (!w.parent) return;
      o.ring.position.copy(put(posAt(w.parent, y.time, b)));
      o.ring.scale.setScalar((w.r * R) / span);
      // Its circle leans as it does in space, and is turned as the table is.
      o.ring.quaternion.copy(turn).multiply(lean.setFromAxisAngle(along, -w.lean));
      o.u.c.value.set(w === s.to ? d.c2 : d.c1).multiplyScalar(w === s.to ? 0.5 : 0.22);
    });
    const n = Math.min(y.way.n, 250);
    for (let i = 0; i < n; i++) {
      put(b.fromArray(y.way.pts, i * 3));
      pts.setXYZ(i, b.x, b.y, b.z);
    }
    pts.needsUpdate = true;
    line.setDrawRange(0, n);
    wu.c.value.set(s.hit ? '#ff5a48' : y.onCourse ? '#8dffb8' : '#ffb347');
    meet.visible = n > 0 && !s.hit;
    meet.position.copy(put(b.set(y.way.target.x, y.way.target.y, y.way.target.z)));
    if (Math.hypot(meet.position.x, meet.position.z) > R * 0.95) meet.visible = false;
    me.position.copy(put(b.copy(y.p)));
    me.quaternion.copy(turn).multiply(y.q);
    const q = s.need, long = R * (0.1 + 0.16 * clamp(Math.log1p(q.size / 0.02) / 4.6, 0, 1));
    arrow.visible = q.size > 0;
    if (!arrow.visible) return;
    arrow.position.copy(me.position);
    arrow.quaternion.setFromUnitVectors(up, b.set(q.x, q.y, q.z).applyQuaternion(turn).normalize());
    shaft.scale.y = long;
    tip.position.y = long;
  });
  return box;
}
const lean = new THREE.Quaternion(), along = V(1, 0, 0);
