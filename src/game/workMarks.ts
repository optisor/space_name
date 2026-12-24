import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { Astronaut } from './astronaut';
import type { Job } from './contracts';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import type { Follower } from './follower';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
/** The colour of work for others, on every map and screen. */
export const WORK_COLOUR = '#d79bff';

/** The marked places of the work on this world, each under a column of light, and the miners who are up and about. */
export class WorkMarks {
  private readonly light = new THREE.MeshBasicMaterial({ color: WORK_COLOUR, transparent: true, opacity: 0.4, depthWrite: false });
  private readonly marks = new Map<string, THREE.Group>();
  private readonly miners = new Map<string, Astronaut>();

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  /** Makes a mark for each place, before the shaders warm; `ground`: the height there. */
  make(jobs: readonly Job[], ground: (x: number, z: number) => number): void {
    this.dispose();
    for (const j of jobs) {
      if (!j.at) continue;
      const g = new THREE.Group(), y = ground(j.at.x, j.at.z), H = 40, col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, H, 8, 1, true), this.light);
      col.position.y = H / 2 + (j.work.kind === 'miner' ? 2.4 : 0);
      g.add(col);
      const stake = (x: number, z: number, h: number) => {
        const top = ground(j.at!.x + x, j.at!.z + z) - y, m = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), this.light);
        m.position.set(x, top + h / 2, z);
        g.add(m);
      };
      if (j.work.kind === 'field') for (let i = 0; i < 24; i++) stake(Math.cos((i * Math.PI) / 12) * T.contracts.field, Math.sin((i * Math.PI) / 12) * T.contracts.field, 0.9);
      else if (j.work.kind === 'pad') {
        const s = j.work.size / 2, ox = Math.round(j.at.x) - j.at.x, oz = Math.round(j.at.z) - j.at.z;
        for (let i = -s; i <= s; i += 1) for (const [x, z] of [[i, -s], [i, s], [-s, i], [s, i]]) stake(ox + x, oz + z, Math.abs(x) === s && Math.abs(z) === s ? 1.6 : 0.5);
      }
      g.position.set(j.at.x, y, j.at.z);
      this.add(g, 'body-beacon');
      this.marks.set(j.id, g);
      if (j.work.kind === 'miner') {
        const a = new Astronaut(this.add, this.detach, this.mats);
        a.setLook({ suit: 'suit2', helmet: 'helmet2', breath: 'breath1', boots: 'boots1' });
        this.miners.set(j.id, a);
      }
    }
  }

  /** Each frame: marks of what is still to be found or built, and the miners where they are. */
  update(dt: number, time: number, jobs: readonly Job[], out: ReadonlyMap<string, Follower>): void {
    for (const [id, g] of this.marks) {
      const j = jobs.find((k) => k.id === id);
      g.visible = !!j && !j.done && (j.work.kind !== 'miner' || j.miner === 'waits');
      const f = out.get(id), a = this.miners.get(id);
      if (!a) continue;
      a.visible = !!f && !!j;
      if (!f) continue;
      if (g.visible) g.position.set(f.x, f.y, f.z);
      a.update(dt, { x: f.x, y: f.y, z: f.z, yaw: f.yaw, speed: f.speed, onGround: f.onGround, jetting: false, firing: false, aim: 0, time });
    }
  }

  dispose(): void {
    for (const g of this.marks.values()) {
      this.detach(g);
      disposeGeometry(g);
    }
    for (const a of this.miners.values()) a.dispose();
    this.marks.clear();
    this.miners.clear();
  }
}
