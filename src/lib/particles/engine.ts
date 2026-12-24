import { BONE, createForm, FEEL, FLIGHT, TINT, type Form, type FormId } from "./forms";

/**
 * One swarm of particles that is always the same particles: it takes the shape
 * of each project and, when a project is opened, draws how its system works.
 *
 * Positions are simulated on the CPU (a spring per particle) so any change can
 * interrupt any other without a jump; the GPU only draws points. No libraries.
 */

/** A point on the canvas, in CSS pixels. */
export type Dot = { x: number; y: number };

export type Frame = {
  /** Center and radius of the shape, in CSS pixels. */
  x: number;
  y: number;
  radius: number;
};

const VERTEX = `#version 300 es
in vec3 aPos; in vec4 aLook; in vec2 aSeed;
uniform mat3 uTurn; uniform vec4 uPlace; uniform vec3 uView; uniform vec3 uFinger;
uniform float uTime, uTwinkle, uFlat;
out vec4 vColor;
out vec4 vWing;
void main() {
  vec3 p = uTurn * aPos;
  vec3 w = vec3(p.xy * uPlace.z + uPlace.xy, p.z * uPlace.z);
  float depth = 3.6 / (3.6 - w.z);
  gl_Position = vec4(w.x * depth / uView.x, w.y * depth, 0.0, 1.0);
  float spark = pow(abs(sin(uTime * (0.35 + aSeed.x) + aSeed.y * 6.283)), 30.0) * uTwinkle;
  float near = exp(-dot(w.xy - uFinger.xy, w.xy - uFinger.xy) * 9.0) * uFinger.z;
  float shade = mix(clamp(0.72 + p.z * 0.5, 0.22, 1.25), 1.0, uFlat);
  vColor = vec4(aLook.rgb * shade * (1.0 + near * 1.4) + spark * 0.5, clamp(uPlace.w * (mix(0.62, 0.34, uFlat) + near * 0.4 + spark), 0.0, 1.0));
  float flap = max(0.2, abs(cos(uTime * (4.0 + aSeed.x * 4.0) + aSeed.y * 6.283)));
  float lean = aSeed.y * 6.283 + sin(uTime * 0.7 + aSeed.x * 6.283) * 0.5;
  if (aLook.a < 0.0) vColor.rgb = aLook.rgb * clamp(0.8 + p.z * 0.35, 0.5, 1.0);
  vWing = vec4(cos(lean), sin(lean), flap, step(aLook.a, 0.0));
  gl_PointSize = max(1.0, abs(aLook.a) * uView.z * depth * (1.0 + spark * 1.6 + near * 0.5));
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor; in vec4 vWing; out vec4 color;
uniform float uFade;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float ink = smoothstep(0.5, 0.12, length(q));
  if (vWing.w > 0.5) {
    // Two pairs of wings that open and close.
    q = 2.0 * vec2(q.x * vWing.x - q.y * vWing.y, q.x * vWing.y + q.y * vWing.x);
    q.x = abs(q.x) / vWing.z;
    float front = length((q - vec2(0.48, 0.28)) / vec2(0.46, 0.4));
    float back = length((q - vec2(0.32, -0.36)) / vec2(0.3, 0.32));
    ink = 1.0 - smoothstep(0.7, 1.0, min(front, back));
  }
  // Points add up as light; butterflies cover what is behind, or they would burn to white.
  ink *= mix(vColor.a, uFade, vWing.w);
  color = vec4(min(vColor.rgb, 1.0) * ink, ink * vWing.w);
}`;

const BACKGROUND = [14 / 255, 12 / 255, 11 / 255] as const;
/** Shares of the swarm when it draws a system; the rest are messengers. */
const DUST = 0.05;
const RINGS = 0.4;
const PACKETS = 11;
/** The rest of the messengers draw the path between nodes. */
const inPacket = (i: number) => i % 7 < 5;
/** Where a messenger starts along the four nodes: most, together in a packet. */
const startOfTrip = (i: number, luck: number) =>
  3 * (inPacket(i) ? (i % PACKETS) / PACKETS + luck * 0.012 : luck);
/** 0–1, spread evenly over the indices, so dropping particles keeps the shares. */
const roleOf = (i: number) => (i * 0.61803398875) % 1;

export class ParticleEngine {
  private gl: WebGL2RenderingContext;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private posBuffer: WebGLBuffer | null = null;
  private lookBuffer: WebGLBuffer | null = null;

  private forms = new Map<FormId, Form>();
  private id: FormId = "wave";
  private form: Form;

  private pos: Float32Array;
  private vel: Float32Array;
  private look: Float32Array;
  private seed: Float32Array;
  /** Where each messenger particle is along the system, in nodes. Most travel in packets. */
  private trip: Float32Array;
  /** Messengers that just started over at the first node. */
  private restart: Uint8Array;

  private drawn: number;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private place = { x: 0, y: 0, scale: 0.5 };
  private goal = { x: 0, y: 0, scale: 0.5 };
  private yaw = 0;
  private pitch = 0.4;
  private turn = new Float32Array(9);
  private time = 0;
  private since = 0;
  private settled = false;
  private fade = 0;
  private slow = 0;

  private graph: Dot[] | null = null;
  private offline = false;
  /** How far the figure has come apart, in seconds of its flight. */
  private loose = 0;
  /** Packets waiting for the connection. */
  waiting = 0;

  private finger = { x: 9, y: 9, vx: 0, vy: 0, on: 0, down: false };

  constructor(
    private canvas: HTMLCanvasElement,
    readonly count: number,
    private still: boolean,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.drawn = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.seed = new Float32Array(count * 2);
    this.trip = new Float32Array(count);
    this.restart = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      this.seed[i * 2] = Math.random();
      this.seed[i * 2 + 1] = Math.random();
      this.trip[i] = startOfTrip(i, this.seed[i * 2]);
    }
    this.form = this.load("wave");
    this.look = this.form.look.slice();
    this.pos.set(this.form.pos);
    this.setup();
  }

  /** Compiles and uploads. Also runs again if the phone drops the context. */
  setup() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Could not create a shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "Could not link the shaders");
    }
    gl.useProgram(program);
    for (const name of ["uTurn", "uPlace", "uView", "uFinger", "uTime", "uTwinkle", "uFlat", "uFade"]) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }
    const attribute = (name: string, size: number, data: Float32Array, usage: number) => {
      const buffer = gl.createBuffer();
      const at = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
      return buffer;
    };
    this.posBuffer = attribute("aPos", 3, this.pos, gl.DYNAMIC_DRAW);
    this.lookBuffer = attribute("aLook", 4, this.look, gl.DYNAMIC_DRAW);
    attribute("aSeed", 2, this.seed, gl.STATIC_DRAW);
    gl.clearColor(BACKGROUND[0], BACKGROUND[1], BACKGROUND[2], 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private load(id: FormId): Form {
    let form = this.forms.get(id);
    if (!form) {
      form = createForm(id, this.count);
      this.forms.set(id, form);
    }
    return form;
  }

  /** Builds a shape ahead of time, so arriving at it never stutters. */
  prepare(id: FormId) {
    this.load(id);
  }

  setForm(id: FormId) {
    if (id === this.id) return;
    this.id = id;
    this.form = this.load(id);
    this.disturb();
  }

  /** The system's nodes, or null to go back to the shape. Call it every frame. */
  setGraph(nodes: Dot[] | null) {
    if (!nodes !== !this.graph) this.disturb();
    this.graph = nodes;
  }

  setOffline(offline: boolean) {
    if (this.still && offline !== this.offline) this.settleTrips(offline);
    else if (this.offline && !offline) {
      // Whatever was waiting leaves in order, packet by packet.
      for (let i = 0; i < this.count; i++) {
        if (this.trip[i] === 1) this.trip[i] = 1 + (inPacket(i) ? (i % PACKETS) / PACKETS + this.seed[i * 2] * 0.012 : this.seed[i * 2 + 1]);
      }
    }
    this.offline = offline;
  }

  /** Without motion nothing travels: put the packets where they would be. */
  private settleTrips(offline: boolean) {
    let held = 0;
    let all = 0;
    for (let i = 0; i < this.count; i++) {
      this.trip[i] = startOfTrip(i, this.seed[i * 2]);
      if (offline && this.trip[i] <= 1) this.trip[i] = 1;
      if (i >= this.drawn || roleOf(i) < DUST + RINGS) continue;
      all++;
      if (this.trip[i] === 1) held++;
    }
    this.waiting = all ? Math.round((held / all) * PACKETS) : 0;
  }

  private disturb() {
    this.since = 0;
    this.settled = false;
  }

  resize(width: number, height: number, frame: Frame) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (width !== this.width || height !== this.height || dpr !== this.dpr) {
      this.width = width;
      this.height = height;
      this.dpr = dpr;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    const center = this.toView(frame);
    this.goal = { x: center.x, y: center.y, scale: (frame.radius / height) * 2 };
    if (!this.fade) this.place = { ...this.goal };
  }

  /** CSS pixels → view units, where the canvas is 2 tall. */
  private toView({ x, y }: Dot): Dot {
    return { x: ((x / this.width) * 2 - 1) * (this.width / this.height), y: 1 - (y / this.height) * 2 };
  }

  moveFinger(point: Dot, down: boolean) {
    const { x, y } = this.toView(point);
    const f = this.finger;
    if (f.on > 0.05) {
      f.vx += (x - f.x) * 14;
      f.vy += (y - f.y) * 14;
    }
    f.x = x;
    f.y = y;
    f.on = 1;
    f.down = down;
  }

  releaseFinger() {
    this.finger.down = false;
    this.finger.on = Math.min(this.finger.on, 0.99);
  }

  /** A tap: everything near it jumps. */
  hit(point: Dot, force = 1) {
    if (this.still) return;
    const { x, y } = this.toView(point);
    const cx = (x - this.place.x) / this.place.scale;
    const cy = (y - this.place.y) / this.place.scale;
    const m = this.turn;
    const power = (this.graph ? 1.2 : 1.6 + FEEL[this.id].push * 0.12) * force;
    for (let i = 0; i < this.drawn; i++) {
      const j = i * 3;
      const px = this.pos[j];
      const py = this.pos[j + 1];
      const pz = this.pos[j + 2];
      const dx = m[0] * px + m[3] * py + m[6] * pz - cx;
      const dy = m[1] * px + m[4] * py + m[7] * pz - cy;
      const d2 = dx * dx + dy * dy;
      const kick = (power * (0.4 + this.seed[i * 2])) / (1 + d2 * 7);
      const d = Math.sqrt(d2) + 0.05;
      const ux = (dx / d) * kick;
      const uy = (dy / d) * kick + kick * 0.35;
      this.vel[j] += m[0] * ux + m[1] * uy;
      this.vel[j + 1] += m[3] * ux + m[4] * uy;
      this.vel[j + 2] += m[6] * ux + m[7] * uy;
    }
  }

  /** Advances `seconds` and draws. */
  step(seconds: number) {
    const dt = Math.min(seconds, 1 / 24);
    this.time += this.still ? 0 : dt;
    this.since += dt;
    this.fade = Math.min(1, this.fade + (this.still ? 1 : dt * 0.9));
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 3.2);
    this.place.x += (this.goal.x - this.place.x) * ease;
    this.place.y += (this.goal.y - this.place.y) * ease;
    this.place.scale += (this.goal.scale - this.place.scale) * ease;

    const feel = FEEL[this.id];
    if (this.graph) {
      this.yaw += -this.yaw * Math.min(1, ease * 1.4);
      this.pitch += -this.pitch * Math.min(1, ease * 1.4);
    } else {
      this.yaw += (feel.face + Math.sin(this.time * 0.5) * feel.swing - this.yaw) * (this.still ? 1 : ease * 0.7);
      this.pitch += (feel.pitch - this.pitch) * ease;
    }
    if (this.id === "figure") {
      // It arrives whole and comes apart by itself; the finger takes it further.
      const whole = this.since < 2.4 && !this.still && !this.graph;
      const loose = whole ? 0 : 2.7 + Math.sin(this.time * 0.55) * 0.8 + (this.still ? 0 : this.finger.on * 4);
      this.loose += (loose - this.loose) * (this.still ? 1 : 1 - Math.exp(-dt * 1.1));
    } else {
      this.loose = 0;
    }
    this.rotate();
    if (this.graph && !this.still) this.travel(dt, this.graph.length);
    this.simulate(dt, feel);
    this.paint();
    this.draw(feel);

    const f = this.finger;
    f.vx *= Math.exp(-dt * 9);
    f.vy *= Math.exp(-dt * 9);
    if (!f.down) f.on *= Math.exp(-dt * 1.8);
  }

  private rotate() {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cx = Math.cos(this.pitch);
    const sx = Math.sin(this.pitch);
    // Column-major: turn around y, then lean towards the viewer.
    this.turn.set([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
  }

  /** Moves the messengers from node to node. */
  private travel(dt: number, nodes: number) {
    const last = nodes - 1;
    let held = 0;
    let all = 0;
    for (let i = 0; i < this.drawn; i++) {
      const role = roleOf(i);
      if (role < DUST + RINGS) continue;
      all++;
      const before = this.trip[i] % last;
      // Offline, whatever reaches the second node is kept there.
      if (this.offline && before === 1) {
        held++;
        continue;
      }
      const speed = inPacket(i) ? 0.3 : 0.12 + this.seed[i * 2] * 0.3;
      let next = before + speed * dt;
      if (this.offline && before < 1 && next >= 1) next = 1;
      if (next >= last) this.restart[i] = 1;
      this.trip[i] = next % last;
    }
    this.waiting = all ? Math.round((held / all) * PACKETS) : 0;
  }

  private simulate(dt: number, feel: (typeof FEEL)[FormId]) {
    const { pos, vel, seed, form, turn: m, finger: f, time } = this;
    const { x: ox, y: oy, scale } = this.place;
    const nodes = this.graph?.map((dot) => {
      const v = this.toView(dot);
      return { x: (v.x - ox) / scale, y: (v.y - oy) / scale };
    });
    const last = nodes ? nodes.length - 1 : 0;
    const nodeSize = 0.034 / scale;
    const sheetWidth = this.width / this.height;

    const fx = (f.x - ox) / scale;
    const fy = (f.y - oy) / scale;
    const reach = nodes ? 0.3 : feel.reach;
    const reach2 = reach * reach;
    const push = (nodes ? 2 : feel.push) * f.on * dt * 6;
    const drag = (nodes ? 0.5 : feel.drag) * f.on * dt;
    const touching = f.on > 0.03 && !this.still;
    const isWave = this.id === "wave" && !nodes;
    const isHair = this.id === "hair" && !nodes;
    const flight = nodes ? undefined : form.flight;
    const ringsUntil = DUST + RINGS;

    for (let i = 0; i < this.drawn; i++) {
      const j = i * 3;
      const s1 = seed[i * 2];
      const s2 = seed[i * 2 + 1];
      let tx = form.pos[j];
      let ty = form.pos[j + 1];
      let tz = form.pos[j + 2];

      if (nodes) {
        const role = roleOf(i);
        if (role < DUST) {
          tx = ((s1 * 2 - 1) * sheetWidth - ox) / scale;
          ty = (s2 * 2 - 1 - oy) / scale + Math.sin(time * 0.2 + s1 * 9) * 0.05;
          tz = 0;
        } else if (role < ringsUntil) {
          const node = nodes[i % nodes.length];
          const a = s1 * 6.283 + time * (i % 2 ? 0.5 : -0.35);
          const r = nodeSize * (s2 < 0.6 ? 1 : 0.62 * Math.sqrt(s2));
          tx = node.x + Math.cos(a) * r;
          ty = node.y + Math.sin(a) * r;
          tz = 0;
        } else {
          const u = this.trip[i] % last;
          const k = Math.min(Math.floor(u), last - 1);
          const t = u - k;
          const a = nodes[k];
          const b = nodes[k + 1];
          tx = a.x + (b.x - a.x) * t;
          ty = a.y + (b.y - a.y) * t;
          tz = 0;
          if (this.offline && u === 1) {
            // The queue: a cloud that grows around the node that keeps it.
            const angle = s2 * 6.283 + time * 0.6;
            const r = nodeSize * (1.25 + s1 * (0.25 + (this.waiting / PACKETS) * 0.85));
            tx = nodes[1].x + Math.cos(angle) * r;
            ty = nodes[1].y + Math.sin(angle) * r;
          } else {
            // Packets are round; the path between them is loose, like a thread.
            const r = inPacket(i) ? nodeSize * 0.46 * Math.sqrt(s1) : nodeSize * 0.3 * Math.sin(t * Math.PI) * s1;
            tx += Math.cos(s2 * 6.283) * r;
            ty += Math.sin(s2 * 6.283) * r;
          }
        }
      } else if (isWave) {
        ty =
          0.2 * Math.sin(tx * 2.1 + time * 0.8 + tz * 1.6) +
          0.13 * Math.sin(tx * 4.7 - time * 1.15 + tz * 3.1) * Math.cos(tz * 1.9 + time * 0.3) +
          0.035 * Math.sin(tx * 15 + time * 2.6 + tz * 5);
      } else if (isHair) {
        const t = form.aux[i];
        tx += Math.sin(time * 0.9 - t * 2.6) * 0.07 * t;
        tz += Math.cos(time * 0.7 - t * 2.2) * 0.05 * t;
      } else if (flight) {
        // r(t) = p + v t e + (exp(-0.6 t) - 1) q + A (1 - exp(-1.5 t)) sin(w t + phase) n
        const f0 = i * FLIGHT;
        const t = this.loose - flight[f0 + 9];
        if (t > 0) {
          const ahead = 0.26 * (0.55 + s1 * 0.9) * t;
          const gather = Math.exp(-0.6 * t) - 1;
          const sway = 0.07 * (1 - Math.exp(-1.5 * t)) * Math.sin(5 * t + time * (0.8 + s2) + s2 * 6.283);
          tx += flight[f0] * ahead + flight[f0 + 3] * gather + flight[f0 + 6] * sway;
          ty += flight[f0 + 1] * ahead + flight[f0 + 4] * gather + flight[f0 + 7] * sway;
          tz += flight[f0 + 2] * ahead + flight[f0 + 5] * gather + flight[f0 + 8] * sway;
        }
      }

      if (this.still || (nodes && this.restart[i])) {
        this.restart[i] = 0;
        vel[j] = vel[j + 1] = vel[j + 2] = 0;
        pos[j] = tx;
        pos[j + 1] = ty;
        pos[j + 2] = tz;
        continue;
      }

      // Each particle leaves at its own moment, and circles before it lands.
      const go = Math.min(1, Math.max(0, (this.since - s1 * 0.5) * 1.5));
      const stiff = 1.5 + (nodes ? 44 : feel.spring) * go * go;
      const soft = Math.exp(-(1.4 + 1.5 * Math.sqrt(stiff)) * dt);
      const swirl = (1 - go) * 2.6 * dt;
      let vx = vel[j] + (tx - pos[j]) * stiff * dt - pos[j + 2] * swirl;
      let vy = vel[j + 1] + (ty - pos[j + 1]) * stiff * dt + (s2 - 0.5) * swirl;
      let vz = vel[j + 2] + (tz - pos[j + 2]) * stiff * dt + pos[j] * swirl;

      if (touching) {
        const px = pos[j];
        const py = pos[j + 1];
        const pz = pos[j + 2];
        const dx = m[0] * px + m[3] * py + m[6] * pz - fx;
        const dy = m[1] * px + m[4] * py + m[7] * pz - fy;
        const d2 = dx * dx + dy * dy;
        if (d2 < reach2) {
          const near = 1 - d2 / reach2;
          const d = Math.sqrt(d2) + 0.02;
          const ux = (dx / d) * near * push + f.vx * near * drag * 6;
          const uy = (dy / d) * near * push + f.vy * near * drag * 6;
          vx += m[0] * ux + m[1] * uy;
          vy += m[3] * ux + m[4] * uy;
          vz += m[6] * ux + m[7] * uy;
        }
      }
      vel[j] = vx *= soft;
      vel[j + 1] = vy *= soft;
      vel[j + 2] = vz *= soft;
      pos[j] += vx * dt;
      pos[j + 1] += vy * dt;
      pos[j + 2] += vz * dt;
    }
  }

  /** Blends each particle's color towards the current shape's. */
  private paint() {
    const { look, form } = this;
    const flight = form.flight;
    // The figure never settles: its particles keep turning into butterflies.
    if (this.settled && !flight) return;
    const tint = TINT[this.id];
    const ringsUntil = DUST + RINGS;
    const k = this.still || this.since > 2.6 ? 1 : 0.07;
    for (let i = 0; i < this.count; i++) {
      const j = i * 4;
      let r = form.look[j];
      let g = form.look[j + 1];
      let b = form.look[j + 2];
      let size = form.look[j + 3];
      if (this.graph) {
        const role = roleOf(i);
        const [cr, cg, cb] = role < DUST ? [0.6, 0.55, 0.5] : role < ringsUntil || inPacket(i) ? tint : BONE;
        r = cr;
        g = cg;
        b = cb;
        size = role < DUST ? 0.6 : role < ringsUntil ? 0.65 : inPacket(i) ? 0.7 : 0.55;
        if (flight && role >= ringsUntil && inPacket(i) && form.aux[i] > 0) {
          // In Mariposa's system, what travels is butterflies.
          r = form.look[j];
          g = form.look[j + 1];
          b = form.look[j + 2];
          size = -1.6;
        }
      } else if (flight && form.aux[i] > 0) {
        if (this.loose > flight[i * FLIGHT + 9]) {
          // Half of them open their wings; the rest are the light they leave.
          size = form.aux[i] > 0.5 ? -(1.6 + form.aux[i] * 1.8) : 0.4;
        } else {
          r = r * 0.25 + BONE[0] * 0.75;
          g = g * 0.25 + BONE[1] * 0.75;
          b = b * 0.25 + BONE[2] * 0.75;
        }
      }
      look[j] += (r - look[j]) * k;
      look[j + 1] += (g - look[j + 1]) * k;
      look[j + 2] += (b - look[j + 2]) * k;
      look[j + 3] += (size - look[j + 3]) * k;
    }
    if (k === 1) this.settled = true;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.lookBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, look);
  }

  private draw(feel: (typeof FEEL)[FormId]) {
    const { gl, uniforms: u, place, finger: f } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos, 0, this.drawn * 3);
    gl.uniformMatrix3fv(u.uTurn, false, this.turn);
    gl.uniform4f(u.uPlace, place.x, place.y, place.scale, this.fade);
    // Points keep their proportion to the shape on every screen.
    const grain = Math.max(1.5, place.scale * this.height * 0.0088 * Math.sqrt(12000 / this.drawn));
    gl.uniform3f(u.uView, this.width / this.height, 0, grain * this.dpr);
    gl.uniform3f(u.uFinger, f.x, f.y, this.still ? 0 : f.on * (this.graph ? 0.4 : feel.glow));
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uTwinkle, this.still || this.graph ? 0 : feel.twinkle);
    gl.uniform1f(u.uFlat, this.graph ? 1 : 0);
    gl.uniform1f(u.uFade, this.fade);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, this.drawn);
  }

  /** Call with the real time between frames: a struggling phone gets fewer particles. */
  watch(seconds: number) {
    if (seconds > 0.2) return;
    // 30 fps is what iPhones run at in Low Power Mode; that is not struggling.
    this.slow = this.slow * 0.95 + (seconds > 0.037 ? 1 : 0) * 0.05;
    if (this.slow > 0.6 && this.drawn > this.count * 0.35) {
      this.drawn = Math.floor(this.drawn * 0.75);
      this.slow = 0;
    }
  }
}
