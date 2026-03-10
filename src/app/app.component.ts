
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  signal,
} from '@angular/core';
import * as THREE from 'three';

type EnemyType = 'walker' | 'runner' | 'spitter' | 'brute' | 'abomination';
type PickupKind = 'ammo' | 'med' | 'energy';

interface Enemy {
  sprite: THREE.Sprite;
  type: EnemyType;
  lane: number;
  health: number;
  speed: number;
  damage: number;
  shootCooldown: number;
  bob: number;
  baseY: number;
  hitFlash: number;
}

interface Bullet {
  mesh: THREE.Mesh;
  speed: number;
  damage: number;
}

interface Spit {
  mesh: THREE.Mesh;
  speed: number;
  damage: number;
}

interface Pickup {
  sprite: THREE.Sprite;
  lane: number;
  speed: number;
  kind: PickupKind;
  spin: number;
  baseY: number;
}

interface Particle {
  sprite: THREE.Sprite;
  velocity: THREE.Vector3;
  life: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="shell">
      <header class="hero">
        <div>
          <p class="eyebrow">Angular + Three.js · 3D Zombie Survival Runner</p>
          <h1>Outbreak Run 3D</h1>
          <p class="subtitle">
            A full 3D zombie survival game with image sprites, perspective world layers, lane dodging,
            jumping, shooting, pickups, particles, and escalating boss waves. There. Properly different.
          </p>
        </div>

        <div class="hero-actions">
          <button class="hud-btn" (click)="newGame()">New Run</button>
          <button class="hud-btn ghost" (click)="helpOpen = !helpOpen">
            {{ helpOpen ? 'Hide Help' : 'Show Help' }}
          </button>
        </div>
      </header>

      <section class="stats-grid">
        <div class="stat-card">
          <span>Health</span>
          <strong>{{ health }}</strong>
          <div class="bar"><div class="fill health" [style.width.%]="health"></div></div>
        </div>
        <div class="stat-card">
          <span>Ammo</span>
          <strong>{{ ammo }}</strong>
          <small>Hold click or press F</small>
        </div>
        <div class="stat-card">
          <span>Energy</span>
          <strong>{{ energy }}</strong>
          <div class="bar"><div class="fill energy" [style.width.%]="energy"></div></div>
        </div>
        <div class="stat-card">
          <span>Wave</span>
          <strong>{{ wave }}</strong>
          <small>{{ bossIncoming ? 'Boss pressure rising' : 'Keep moving' }}</small>
        </div>
        <div class="stat-card">
          <span>Score</span>
          <strong>{{ score }}</strong>
          <small>Best {{ bestScore() }}</small>
        </div>
        <div class="stat-card">
          <span>Status</span>
          <strong>{{ paused ? 'Paused' : gameOver ? 'Down' : 'Running' }}</strong>
          <small>{{ statusMessage }}</small>
        </div>
      </section>

      <section class="help-box" *ngIf="helpOpen">
        <div>
          <h3>Controls</h3>
          <p>A / D or Left / Right to switch lanes · Space jump · Hold left click or F to fire · Q pulse blast · P pause · R restart</p>
        </div>
        <div>
          <h3>Survival tips</h3>
          <p>Runners need quick shots. Brutes soak damage. Save the pulse for crowded lanes and boss waves unless you enjoy preventable collapse.</p>
        </div>
      </section>

      <main class="game-wrap">
        <section class="viewport-card">
          <div class="canvas-shell">
            <canvas #stage></canvas>

            <div class="reticle" *ngIf="!gameOver"></div>
            <div class="corner-banner">{{ bannerMessage }}</div>

            <div class="hud-bottom">
              <span>Pulse: {{ pulseReady ? 'Ready' : pulseCooldownDisplay + 's' }}</span>
              <span>Enemies: {{ enemyCount }}</span>
              <span>Distance: {{ distanceMeters }}m</span>
            </div>

            <div class="overlay" *ngIf="paused && !gameOver">
              <div class="modal">
                <p class="eyebrow">Paused</p>
                <h2>Everything terrible is on hold for a second.</h2>
                <button class="hud-btn" (click)="togglePause()">Resume</button>
              </div>
            </div>

            <div class="overlay" *ngIf="gameOver">
              <div class="modal">
                <p class="eyebrow">Run Ended</p>
                <h2>You reached wave {{ wave }}</h2>
                <p>Final score: <strong>{{ score }}</strong>. The city remains unconvinced by your efforts.</p>
                <button class="hud-btn" (click)="newGame()">Start Again</button>
              </div>
            </div>
          </div>
        </section>

        <aside class="side-panel">
          <section class="panel">
            <h3>What changed</h3>
            <ul>
              <li>Real 3D scene powered by Three.js</li>
              <li>Image-based zombie sprites and pickup icons</li>
              <li>Perspective road, skyline props, fog, and moonlight</li>
              <li>Jumping, shooting, pulse ability, boss waves, particles</li>
            </ul>
          </section>

          <section class="panel">
            <h3>Combat Feed</h3>
            <div class="feed-entry" *ngFor="let line of feed">{{ line }}</div>
          </section>
        </aside>
      </main>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      color: #eef6ff;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }

    .shell {
      min-height: 100vh;
      padding: 24px;
      background:
        radial-gradient(circle at top, rgba(14, 165, 233, 0.14), transparent 28%),
        radial-gradient(circle at right, rgba(239, 68, 68, 0.12), transparent 22%),
        linear-gradient(180deg, #07111a 0%, #090d14 42%, #06090f 100%);
    }

    .hero,
    .stats-grid,
    .help-box,
    .game-wrap {
      max-width: 1500px;
      margin: 0 auto;
    }

    .hero {
      display: flex;
      justify-content: space-between;
      gap: 18px;
      align-items: flex-start;
      margin-bottom: 18px;
    }

    .eyebrow {
      margin: 0 0 8px;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      color: #8dd8ff;
      font-size: 0.76rem;
    }

    h1 {
      margin: 0;
      font-size: clamp(2.1rem, 4vw, 3.8rem);
      line-height: 1;
    }

    .subtitle {
      max-width: 68ch;
      color: #adbbca;
      line-height: 1.55;
      margin-top: 10px;
    }

    .hero-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .hud-btn {
      border: 1px solid rgba(125, 211, 252, 0.28);
      background: rgba(8, 20, 32, 0.86);
      color: inherit;
      border-radius: 14px;
      padding: 10px 15px;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
    }

    .hud-btn:hover {
      transform: translateY(-1px);
      border-color: rgba(125, 211, 252, 0.55);
    }

    .hud-btn.ghost {
      background: rgba(255, 255, 255, 0.05);
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }

    .stat-card,
    .help-box,
    .viewport-card,
    .panel {
      background: rgba(8, 18, 29, 0.8);
      border: 1px solid rgba(125, 211, 252, 0.14);
      box-shadow: 0 28px 90px rgba(0, 0, 0, 0.26);
    }

    .stat-card {
      border-radius: 18px;
      padding: 14px;
    }

    .stat-card span,
    .stat-card small {
      display: block;
      color: #9db0c5;
    }

    .stat-card strong {
      display: block;
      font-size: 1.32rem;
      margin: 6px 0 9px;
    }

    .bar {
      height: 9px;
      border-radius: 999px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
    }

    .fill { height: 100%; border-radius: inherit; }
    .fill.health { background: linear-gradient(90deg, #fb7185 0%, #ef4444 100%); }
    .fill.energy { background: linear-gradient(90deg, #38bdf8 0%, #14b8a6 100%); }

    .help-box {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      border-radius: 20px;
      padding: 16px 18px;
      margin-bottom: 18px;
    }

    .help-box h3, .panel h3 { margin-top: 0; }
    .help-box p, .panel li, .feed-entry { color: #b9c7d7; line-height: 1.55; }

    .game-wrap {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      gap: 18px;
    }

    .viewport-card, .panel { border-radius: 24px; }
    .viewport-card { padding: 18px; }

    .canvas-shell {
      position: relative;
      border-radius: 22px;
      overflow: hidden;
      min-height: 760px;
      background: radial-gradient(circle at top, #13263a, #0a1018 60%, #05080d 100%);
    }

    canvas {
      display: block;
      width: 100%;
      height: 760px;
    }

    .reticle {
      position: absolute;
      inset: 50% auto auto 50%;
      width: 28px;
      height: 28px;
      transform: translate(-50%, -50%);
      border: 2px solid rgba(125, 211, 252, 0.84);
      border-radius: 999px;
      box-shadow: 0 0 18px rgba(56, 189, 248, 0.26);
      pointer-events: none;
    }

    .reticle::before, .reticle::after {
      content: '';
      position: absolute;
      background: rgba(125, 211, 252, 0.84);
    }

    .reticle::before {
      left: 50%;
      top: -8px;
      transform: translateX(-50%);
      width: 2px;
      height: 42px;
    }

    .reticle::after {
      top: 50%;
      left: -8px;
      transform: translateY(-50%);
      width: 42px;
      height: 2px;
    }

    .corner-banner,
    .hud-bottom {
      position: absolute;
      left: 18px;
      padding: 8px 12px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.44);
      color: #d8f3ff;
      backdrop-filter: blur(6px);
      font-size: 0.95rem;
    }

    .corner-banner { top: 18px; }
    .hud-bottom {
      bottom: 18px;
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .overlay {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgba(4, 8, 14, 0.64);
      backdrop-filter: blur(8px);
    }

    .modal {
      width: min(520px, calc(100% - 24px));
      border-radius: 26px;
      padding: 24px;
      background: rgba(7, 14, 20, 0.94);
      border: 1px solid rgba(125, 211, 252, 0.14);
      text-align: center;
    }

    .modal h2 { margin-top: 0; }

    .side-panel {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .panel { padding: 18px; }
    .panel ul { margin: 0; padding-left: 18px; }

    .feed-entry {
      padding: 8px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 0.95rem;
    }

    @media (max-width: 1280px) {
      .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .game-wrap { grid-template-columns: 1fr; }
    }

    @media (max-width: 900px) {
      .shell { padding: 16px; }
      .hero { display: grid; }
      .help-box { grid-template-columns: 1fr; }
      .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .canvas-shell, canvas { min-height: 560px; height: 560px; }
      .hud-bottom { right: 18px; left: 18px; border-radius: 18px; }
    }
  `],
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('stage', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  health = 100;
  ammo = 24;
  energy = 100;
  wave = 1;
  score = 0;
  paused = false;
  gameOver = false;
  helpOpen = true;
  bossIncoming = false;
  statusMessage = 'Road is clear. That will not last.';
  bannerMessage = 'Wave 1 · Nightfall';
  feed: string[] = [];
  enemyCount = 0;
  distanceMeters = 0;
  pulseReady = true;
  pulseCooldownDisplay = 0;

  readonly bestScore = signal<number>(0);

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private animationId = 0;

  private roadSegments: THREE.Group[] = [];
  private propSegments: THREE.Group[] = [];
  private player!: THREE.Group;
  private playerBody!: THREE.Mesh;

  private bullets: Bullet[] = [];
  private enemyShots: Spit[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];

  private textures = new Map<string, THREE.Texture>();
  private holdFire = false;
  private pulseCooldown = 0;
  private shootCooldown = 0;
  private jumpVelocity = 0;
  private invulnerability = 0;
  private worldDistance = 0;
  private waveTimer = 0;
  private enemySpawnTimer = 0;
  private pickupSpawnTimer = 5;
  private laneIndex = 1;
  private targetLaneIndex = 1;

  private readonly laneX = [-4, 0, 4];
  private readonly worldSpeed = 22;
  private readonly bestKey = 'outbreak-run-3d-best';

  constructor() {
    const saved = Number(localStorage.getItem(this.bestKey) ?? '0');
    this.bestScore.set(Number.isFinite(saved) ? saved : 0);
  }

  ngAfterViewInit(): void {
    this.initThree();
    this.newGame();
    this.resizeRenderer();
    this.loop();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationId);
    this.renderer?.dispose();
    this.textures.forEach((texture) => texture.dispose());
  }

  @HostListener('window:resize')
  onResize(): void {
    this.resizeRenderer();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();

    if (key === 'p') {
      event.preventDefault();
      this.togglePause();
      return;
    }

    if (key === 'r') {
      event.preventDefault();
      this.newGame();
      return;
    }

    if (this.paused || this.gameOver) return;

    if ((key === 'a' || key === 'arrowleft') && !event.repeat) {
      event.preventDefault();
      this.shiftLane(-1);
    }

    if ((key === 'd' || key === 'arrowright') && !event.repeat) {
      event.preventDefault();
      this.shiftLane(1);
    }

    if (key === ' ' && !event.repeat) {
      event.preventDefault();
      this.jump();
    }

    if (key === 'q' && !event.repeat) {
      event.preventDefault();
      this.activatePulse();
    }

    if (key === 'f') {
      event.preventDefault();
      this.holdFire = true;
      if (!event.repeat) this.fireBullet();
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (key === 'f') this.holdFire = false;
  }

  @HostListener('window:mousedown')
  onMouseDown(): void {
    if (this.paused || this.gameOver) return;
    this.holdFire = true;
    this.fireBullet();
  }

  @HostListener('window:mouseup')
  onMouseUp(): void {
    this.holdFire = false;
  }

  newGame(): void {
    if (!this.scene) return;

    this.clearDynamicObjects();
    this.health = 100;
    this.ammo = 24;
    this.energy = 100;
    this.wave = 1;
    this.score = 0;
    this.paused = false;
    this.gameOver = false;
    this.helpOpen = true;
    this.bossIncoming = false;
    this.statusMessage = 'Road is clear. That will not last.';
    this.bannerMessage = 'Wave 1 · Nightfall';
    this.feed = [];
    this.enemyCount = 0;
    this.distanceMeters = 0;
    this.pulseReady = true;
    this.pulseCooldownDisplay = 0;

    this.holdFire = false;
    this.pulseCooldown = 0;
    this.shootCooldown = 0;
    this.jumpVelocity = 0;
    this.invulnerability = 0;
    this.worldDistance = 0;
    this.waveTimer = 0;
    this.enemySpawnTimer = 0.6;
    this.pickupSpawnTimer = 4.8;
    this.laneIndex = 1;
    this.targetLaneIndex = 1;

    this.buildScene();
    this.addFeed('New run started. The city remains deeply unhelpful.');
    this.clock.getDelta();
  }

  togglePause(): void {
    if (this.gameOver) return;
    this.paused = !this.paused;
    this.statusMessage = this.paused ? 'Run paused.' : 'Back into the mess.';
    this.clock.getDelta();
  }

  private initThree(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasRef.nativeElement,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#081019');
    this.scene.fog = new THREE.FogExp2('#081019', 0.03);

    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 500);
    this.camera.position.set(0, 6.4, 16);
    this.camera.lookAt(0, 2, -30);
  }

  private buildScene(): void {
    while (this.scene.children.length) {
      this.scene.remove(this.scene.children[0]);
    }

    this.roadSegments = [];
    this.propSegments = [];

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x10141d, 1.35);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xcfe9ff, 1.15);
    moonLight.position.set(8, 20, 10);
    this.scene.add(moonLight);

    const backGlow = new THREE.PointLight(0xef4444, 0.9, 120, 2);
    backGlow.position.set(0, 8, -70);
    this.scene.add(backGlow);

    const roadLength = 34;
    for (let i = 0; i < 11; i++) {
      const segment = this.createRoadSegment();
      segment.position.z = -i * roadLength;
      this.scene.add(segment);
      this.roadSegments.push(segment);
    }

    for (let i = 0; i < 12; i++) {
      const props = this.createPropSegment();
      props.position.z = -i * 34 - 8;
      this.scene.add(props);
      this.propSegments.push(props);
    }

    const moon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.getTexture('moon'),
        transparent: true,
        depthWrite: false,
      }),
    );
    moon.position.set(24, 24, -100);
    moon.scale.set(14, 14, 1);
    this.scene.add(moon);

    this.player = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      roughness: 0.45,
      metalness: 0.1,
    });

    this.playerBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.8), bodyMat);
    this.playerBody.position.y = 1.8;
    this.player.add(this.playerBody);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0xf8d4c0, roughness: 0.8 }),
    );
    head.position.y = 3.4;
    this.player.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.22, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 1 }),
    );
    visor.position.set(0, 3.42, 0.32);
    this.player.add(visor);

    const rifle = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.18, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.35 }),
    );
    rifle.position.set(0.65, 2.2, 0.42);
    rifle.rotation.z = -0.08;
    this.player.add(rifle);

    this.player.position.set(0, 0, 8);
    this.scene.add(this.player);

    this.spawnEnemy('walker');
    this.spawnEnemy('runner');
    this.spawnEnemy('walker');
    this.enemyCount = this.enemies.length;
  }

  private createRoadSegment(): THREE.Group {
    const group = new THREE.Group();

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.3, 34),
      new THREE.MeshStandardMaterial({ color: 0x0e141b, roughness: 0.95 }),
    );
    road.position.y = -0.2;
    group.add(road);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0x1d2833, roughness: 0.95 });
    const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 34), curbMat);
    const rightCurb = leftCurb.clone();
    leftCurb.position.set(-7.6, -0.14, 0);
    rightCurb.position.set(7.6, -0.14, 0);
    group.add(leftCurb, rightCurb);

    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc });
    for (let i = 0; i < 9; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.5), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(-2, -0.03, -14 + i * 4);
      group.add(stripe);
      const stripe2 = stripe.clone();
      stripe2.position.x = 2;
      group.add(stripe2);
    }

    return group;
  }

  private createPropSegment(): THREE.Group {
    const group = new THREE.Group();
    const leftType = Math.random() < 0.25 ? 'fire' : 'building';
    const rightType = Math.random() < 0.18 ? 'billboard' : 'building';

    const left = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.getTexture(leftType),
        transparent: true,
        depthWrite: false,
      }),
    );
    left.position.set(-11 - Math.random() * 3, 7, 0);
    left.scale.set(leftType === 'fire' ? 6 : 12, leftType === 'fire' ? 6 : 15, 1);
    group.add(left);

    const right = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.getTexture(rightType),
        transparent: true,
        depthWrite: false,
      }),
    );
    right.position.set(11 + Math.random() * 3, 7.5, 0);
    right.scale.set(rightType === 'billboard' ? 9 : 12, rightType === 'billboard' ? 8 : 15, 1);
    group.add(right);

    return group;
  }

  private spawnEnemy(forcedType?: EnemyType): void {
    const type = forcedType ?? this.rollEnemyType();
    const lane = Math.floor(Math.random() * 3);
    const texture = this.getTexture(type);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(material);

    const stats = {
      walker: { scale: [5.4, 7.2], hp: 24 + this.wave * 3, speed: 17 + this.wave * 0.6, damage: 12, baseY: 3.6 },
      runner: { scale: [5.2, 6.6], hp: 18 + this.wave * 2, speed: 24 + this.wave * 0.9, damage: 14, baseY: 3.3 },
      spitter: { scale: [5.4, 6.8], hp: 22 + this.wave * 2, speed: 15 + this.wave * 0.5, damage: 10, baseY: 3.4 },
      brute: { scale: [7.4, 9.6], hp: 54 + this.wave * 6, speed: 13 + this.wave * 0.35, damage: 20, baseY: 4.8 },
      abomination: { scale: [9.4, 12.8], hp: 130 + this.wave * 8, speed: 12 + this.wave * 0.25, damage: 28, baseY: 6.1 },
    }[type];

    sprite.scale.set(stats.scale[0], stats.scale[1], 1);
    sprite.position.set(this.laneX[lane], stats.baseY, -120 - Math.random() * 80);
    this.scene.add(sprite);

    this.enemies.push({
      sprite,
      type,
      lane,
      health: stats.hp,
      speed: stats.speed,
      damage: stats.damage,
      shootCooldown: 2.2 + Math.random() * 1.7,
      bob: Math.random() * Math.PI * 2,
      baseY: stats.baseY,
      hitFlash: 0,
    });

    this.enemyCount = this.enemies.length;
  }

  private spawnPickup(kind?: PickupKind): void {
    const actualKind = kind ?? (Math.random() < 0.42 ? 'ammo' : Math.random() < 0.72 ? 'energy' : 'med');
    const lane = Math.floor(Math.random() * 3);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.getTexture(actualKind),
        transparent: true,
        depthWrite: false,
      }),
    );
    sprite.scale.set(3.2, 3.2, 1);
    sprite.position.set(this.laneX[lane], 2.6, -110 - Math.random() * 50);
    this.scene.add(sprite);

    this.pickups.push({
      sprite,
      lane,
      speed: 20,
      kind: actualKind,
      spin: Math.random() * Math.PI * 2,
      baseY: 2.6,
    });
  }

  private fireBullet(): void {
    if (this.shootCooldown > 0 || this.ammo <= 0 || this.paused || this.gameOver) return;

    this.ammo -= 1;
    this.shootCooldown = 0.16;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x8ef7ff }),
    );
    mesh.position.set(this.player.position.x + 0.3, this.player.position.y + 2.1, this.player.position.z - 0.8);
    this.scene.add(mesh);

    this.bullets.push({
      mesh,
      speed: 92,
      damage: 18 + Math.floor(this.wave / 2) * 2,
    });

    this.spawnSpark(mesh.position.clone(), 4, 0x8ef7ff);
  }

  private jump(): void {
    if (this.player.position.y <= 0.02) {
      this.jumpVelocity = 12.5;
      this.statusMessage = 'Jumping.';
    }
  }

  private shiftLane(dir: number): void {
    this.targetLaneIndex = THREE.MathUtils.clamp(this.targetLaneIndex + dir, 0, 2);
  }

  private activatePulse(): void {
    if (this.pulseCooldown > 0 || this.energy < 50) return;

    this.energy -= 50;
    this.pulseCooldown = 7.5;
    this.pulseReady = false;
    this.bannerMessage = 'Pulse Blast';
    this.statusMessage = 'Shockwave unleashed.';
    this.addFeed('Pulse blast erupts down the roadway.');

    this.spawnSpark(new THREE.Vector3(this.player.position.x, this.player.position.y + 2, this.player.position.z - 1), 28, 0x38bdf8);

    for (const enemy of [...this.enemies]) {
      const distance = Math.abs(enemy.sprite.position.z - this.player.position.z);
      if (distance < 34) {
        enemy.health -= 28 + this.wave * 2;
        enemy.sprite.position.z -= 5;
        enemy.hitFlash = 0.18;
        if (enemy.health <= 0) {
          this.killEnemy(enemy);
        }
      }
    }
  }

  private update(dt: number): void {
    this.worldDistance += this.worldSpeed * dt;
    this.distanceMeters = Math.floor(this.worldDistance);
    this.score += Math.floor(dt * (5 + this.wave * 0.9));
    this.updateBest();

    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.pulseReady = this.pulseCooldown <= 0;
    this.pulseCooldownDisplay = Math.ceil(this.pulseCooldown);

    if (this.holdFire && this.shootCooldown <= 0 && this.ammo > 0) {
      this.fireBullet();
    }

    this.energy = Math.min(100, this.energy + dt * 6.5);

    this.updateRoad(dt);
    this.updatePlayer(dt);
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updateEnemyShots(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    this.waveTimer += dt;
    if (this.waveTimer >= 18) {
      this.waveTimer = 0;
      this.wave += 1;
      this.bossIncoming = this.wave % 5 === 0;
      this.bannerMessage = this.bossIncoming ? `Wave ${this.wave} · Boss Rush` : `Wave ${this.wave}`;
      this.statusMessage = this.bossIncoming ? 'Boss wave incoming.' : 'The pressure rises.';
      this.addFeed(this.bossIncoming ? 'Heavy infected signatures ahead.' : `Wave ${this.wave} begins.`);
      if (this.bossIncoming) {
        this.spawnEnemy('abomination');
        this.spawnEnemy('brute');
      }
    }

    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0) {
      this.spawnEnemy();
      const base = Math.max(0.42, 1.1 - this.wave * 0.045);
      this.enemySpawnTimer = base + Math.random() * 0.45;
    }

    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.spawnPickup();
      this.pickupSpawnTimer = 5.5 + Math.random() * 3.2;
    }

    this.enemyCount = this.enemies.length;
  }

  private updateRoad(dt: number): void {
    const segmentLength = 34;
    for (const segment of this.roadSegments) {
      segment.position.z += this.worldSpeed * dt;
      if (segment.position.z > 24) {
        segment.position.z -= segmentLength * this.roadSegments.length;
      }
    }

    for (const segment of this.propSegments) {
      segment.position.z += this.worldSpeed * dt;
      if (segment.position.z > 26) {
        segment.position.z -= segmentLength * this.propSegments.length;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const targetX = this.laneX[this.targetLaneIndex];
    this.player.position.x = THREE.MathUtils.lerp(this.player.position.x, targetX, Math.min(1, dt * 10));
    this.player.rotation.z = (targetX - this.player.position.x) * 0.05;

    this.jumpVelocity -= 25 * dt;
    let y = this.player.position.y + this.jumpVelocity * dt;
    if (y <= 0) {
      y = 0;
      this.jumpVelocity = 0;
    }
    this.player.position.y = y;

    const bodyMat = this.playerBody.material as THREE.MeshStandardMaterial;
    bodyMat.emissiveIntensity = this.invulnerability > 0 ? 1.2 : 0.5;

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.player.position.x * 0.2, Math.min(1, dt * 4));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 6.4 + this.player.position.y * 0.2, Math.min(1, dt * 4));
    this.camera.lookAt(this.player.position.x * 0.15, 2.4 + this.player.position.y * 0.25, -30);
  }

  private updateBullets(dt: number): void {
    for (const bullet of [...this.bullets]) {
      bullet.mesh.position.z -= bullet.speed * dt;
      if (bullet.mesh.position.z < -150) {
        this.removeBullet(bullet);
        continue;
      }

      for (const enemy of [...this.enemies]) {
        const dx = Math.abs(enemy.sprite.position.x - bullet.mesh.position.x);
        const dz = Math.abs(enemy.sprite.position.z - bullet.mesh.position.z);
        const dy = Math.abs(enemy.sprite.position.y - bullet.mesh.position.y);
        if (dx < 1.5 && dz < 3 && dy < 3.5) {
          enemy.health -= bullet.damage;
          enemy.hitFlash = 0.12;
          this.spawnSpark(bullet.mesh.position.clone(), 6, 0xf8fafc);
          this.removeBullet(bullet);
          if (enemy.health <= 0) {
            this.killEnemy(enemy);
          }
          break;
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const enemy of [...this.enemies]) {
      enemy.sprite.position.z += enemy.speed * dt;
      enemy.sprite.position.y = enemy.baseY + Math.sin(this.worldDistance * 0.06 + enemy.bob + enemy.sprite.position.z * 0.04) * 0.22;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 4);

      const material = enemy.sprite.material as THREE.SpriteMaterial;
      material.color.setHex(enemy.hitFlash > 0 ? 0xffc7c7 : 0xffffff);

      if (enemy.type === 'spitter' || enemy.type === 'abomination') {
        enemy.shootCooldown -= dt;
        if (enemy.shootCooldown <= 0 && enemy.sprite.position.z > -65 && enemy.sprite.position.z < 5) {
          this.fireEnemyShot(enemy);
          enemy.shootCooldown = enemy.type === 'abomination' ? 1.2 : 2.2 + Math.random() * 0.8;
        }
      }

      const sameLane = Math.abs(enemy.sprite.position.x - this.player.position.x) < 1.6;
      const closeZ = enemy.sprite.position.z > this.player.position.z - 1.8 && enemy.sprite.position.z < this.player.position.z + 1.8;
      const jumpedOver = this.player.position.y > (enemy.type === 'brute' || enemy.type === 'abomination' ? 2.6 : 1.5);

      if (sameLane && closeZ && !jumpedOver) {
        this.takeDamage(enemy.damage, `${this.labelEnemy(enemy.type)} slams into you.`);
        this.spawnSpark(enemy.sprite.position.clone(), 10, 0xfb7185);
        this.removeEnemy(enemy);
        continue;
      }

      if (enemy.sprite.position.z > 24) {
        this.removeEnemy(enemy);
      }
    }
  }

  private updateEnemyShots(dt: number): void {
    for (const shot of [...this.enemyShots]) {
      shot.mesh.position.z += shot.speed * dt;
      shot.mesh.rotation.x += dt * 9;
      shot.mesh.rotation.y += dt * 11;

      const dx = Math.abs(shot.mesh.position.x - this.player.position.x);
      const dz = Math.abs(shot.mesh.position.z - this.player.position.z);
      const dy = Math.abs(shot.mesh.position.y - (this.player.position.y + 2));
      if (dx < 1.2 && dz < 1.4 && dy < 1.8) {
        this.takeDamage(shot.damage, 'Corrosive spit hits hard.');
        this.spawnSpark(shot.mesh.position.clone(), 12, 0xa78bfa);
        this.removeEnemyShot(shot);
        continue;
      }

      if (shot.mesh.position.z > 26) {
        this.removeEnemyShot(shot);
      }
    }
  }

  private updatePickups(dt: number): void {
    for (const pickup of [...this.pickups]) {
      pickup.sprite.position.z += pickup.speed * dt;
      pickup.sprite.position.y = pickup.baseY + Math.sin(this.worldDistance * 0.07 + pickup.spin) * 0.4;
      (pickup.sprite.material as THREE.SpriteMaterial).rotation += dt * 0.8;

      const dx = Math.abs(pickup.sprite.position.x - this.player.position.x);
      const dz = Math.abs(pickup.sprite.position.z - this.player.position.z);
      const dy = Math.abs(pickup.sprite.position.y - (this.player.position.y + 2.1));

      if (dx < 1.4 && dz < 1.6 && dy < 2) {
        if (pickup.kind === 'ammo') {
          this.ammo += 12;
          this.statusMessage = 'Ammo recovered.';
          this.addFeed('Ammo crate collected.');
        } else if (pickup.kind === 'med') {
          this.health = Math.min(100, this.health + 24);
          this.statusMessage = 'Medical pack recovered.';
          this.addFeed('Med pack collected.');
        } else {
          this.energy = Math.min(100, this.energy + 30);
          this.statusMessage = 'Energy cell recovered.';
          this.addFeed('Energy cell collected.');
        }
        this.spawnSpark(pickup.sprite.position.clone(), 12, pickup.kind === 'med' ? 0x86efac : pickup.kind === 'ammo' ? 0xfef08a : 0x67e8f9);
        this.removePickup(pickup);
        continue;
      }

      if (pickup.sprite.position.z > 24) {
        this.removePickup(pickup);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const particle of [...this.particles]) {
      particle.life -= dt;
      particle.sprite.position.addScaledVector(particle.velocity, dt);
      (particle.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, particle.life / 0.8);

      if (particle.life <= 0) {
        this.scene.remove(particle.sprite);
        this.particles = this.particles.filter((entry) => entry !== particle);
      }
    }
  }

  private takeDamage(amount: number, message: string): void {
    if (this.invulnerability > 0 || this.gameOver) return;
    this.invulnerability = 0.8;
    this.health = Math.max(0, this.health - amount);
    this.statusMessage = message;
    this.addFeed(message);
    if (this.health <= 0) {
      this.gameOver = true;
      this.holdFire = false;
      this.bannerMessage = 'Run Over';
      this.statusMessage = 'You are down.';
      this.updateBest();
    }
  }

  private fireEnemyShot(enemy: Enemy): void {
    const color = enemy.type === 'abomination' ? 0xfb7185 : 0xa78bfa;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(enemy.type === 'abomination' ? 0.42 : 0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set(enemy.sprite.position.x, enemy.sprite.position.y - 1.4, enemy.sprite.position.z + 1.8);
    this.scene.add(mesh);
    this.enemyShots.push({
      mesh,
      speed: enemy.type === 'abomination' ? 30 : 26,
      damage: enemy.type === 'abomination' ? 18 : 11,
    });
  }

  private killEnemy(enemy: Enemy): void {
    const points = {
      walker: 18,
      runner: 24,
      spitter: 28,
      brute: 60,
      abomination: 160,
    }[enemy.type];
    this.score += points;
    if (enemy.type === 'abomination') {
      this.statusMessage = 'Boss down.';
      this.bannerMessage = `Wave ${this.wave} · Boss Crushed`;
      this.bossIncoming = false;
      this.spawnPickup('med');
      this.spawnPickup('energy');
      this.spawnPickup('ammo');
      this.addFeed('Abomination destroyed.');
    } else {
      this.addFeed(`${this.labelEnemy(enemy.type)} dropped.`);
    }
    this.spawnSpark(enemy.sprite.position.clone(), enemy.type === 'abomination' ? 26 : 12, enemy.type === 'abomination' ? 0xfb7185 : 0xf8fafc);
    this.removeEnemy(enemy);
  }

  private removeEnemy(enemy: Enemy): void {
    this.scene.remove(enemy.sprite);
    this.enemies = this.enemies.filter((entry) => entry !== enemy);
    this.enemyCount = this.enemies.length;
  }

  private removeBullet(bullet: Bullet): void {
    this.scene.remove(bullet.mesh);
    this.bullets = this.bullets.filter((entry) => entry !== bullet);
  }

  private removeEnemyShot(shot: Spit): void {
    this.scene.remove(shot.mesh);
    this.enemyShots = this.enemyShots.filter((entry) => entry !== shot);
  }

  private removePickup(pickup: Pickup): void {
    this.scene.remove(pickup.sprite);
    this.pickups = this.pickups.filter((entry) => entry !== pickup);
  }

  private clearDynamicObjects(): void {
    for (const bullet of this.bullets) this.scene?.remove(bullet.mesh);
    for (const shot of this.enemyShots) this.scene?.remove(shot.mesh);
    for (const enemy of this.enemies) this.scene?.remove(enemy.sprite);
    for (const pickup of this.pickups) this.scene?.remove(pickup.sprite);
    for (const particle of this.particles) this.scene?.remove(particle.sprite);
    this.bullets = [];
    this.enemyShots = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
  }

  private loop = (): void => {
    this.animationId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.033);

    if (!this.paused && !this.gameOver) {
      this.update(dt);
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private resizeRenderer(): void {
    if (!this.renderer || !this.camera) return;
    const canvas = this.canvasRef.nativeElement;
    const width = canvas.clientWidth || 1200;
    const height = canvas.clientHeight || 760;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private rollEnemyType(): EnemyType {
    const r = Math.random() * 100;
    if (this.wave >= 5 && r > 97) return 'abomination';
    if (this.wave >= 4 && r > 87) return 'brute';
    if (this.wave >= 3 && r > 68) return 'spitter';
    if (r > 45) return 'runner';
    return 'walker';
  }

  private labelEnemy(type: EnemyType): string {
    return {
      walker: 'Walker',
      runner: 'Runner',
      spitter: 'Spitter',
      brute: 'Brute',
      abomination: 'Abomination',
    }[type];
  }

  private addFeed(line: string): void {
    this.feed = [line, ...this.feed].slice(0, 10);
  }

  private updateBest(): void {
    if (this.score > this.bestScore()) {
      this.bestScore.set(this.score);
      localStorage.setItem(this.bestKey, String(this.score));
    }
  }

  private spawnSpark(origin: THREE.Vector3, count: number, color: number): void {
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.getTexture('glow'),
          color,
          transparent: true,
          depthWrite: false,
          opacity: 0.9,
        }),
      );
      sprite.position.copy(origin);
      const scale = 0.35 + Math.random() * 0.4;
      sprite.scale.set(scale, scale, 1);
      this.scene.add(sprite);

      this.particles.push({
        sprite,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          Math.random() * 6,
          (Math.random() - 0.5) * 10,
        ),
        life: 0.45 + Math.random() * 0.4,
      });
    }
  }

  private getTexture(name: string): THREE.Texture {
    const cached = this.textures.get(name);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    if (name === 'glow') {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 112);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.8)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }

    if (name === 'moon') {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
      grad.addColorStop(0, 'rgba(241,245,249,1)');
      grad.addColorStop(0.35, 'rgba(226,232,240,0.96)');
      grad.addColorStop(1, 'rgba(226,232,240,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 128, 76, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (name === 'building') {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#0f1720';
      ctx.fillRect(20, 80, 80, 160);
      ctx.fillRect(88, 40, 60, 200);
      ctx.fillRect(144, 96, 92, 144);
      ctx.fillStyle = '#1e293b';
      for (let x = 34; x < 88; x += 18) {
        for (let y = 96; y < 222; y += 24) {
          ctx.fillRect(x, y, 8, 12);
        }
      }
      ctx.fillStyle = '#7dd3fc';
      for (let x = 102; x < 140; x += 14) {
        for (let y = 56; y < 220; y += 20) {
          ctx.fillRect(x, y, 6, 10);
        }
      }
      ctx.fillStyle = '#fca5a5';
      for (let x = 160; x < 224; x += 16) {
        for (let y = 110; y < 220; y += 22) {
          ctx.fillRect(x, y, 7, 10);
        }
      }
    }

    if (name === 'billboard') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(60, 70, 136, 100);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(68, 78, 120, 84);
      ctx.fillStyle = '#ecfeff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('RUN', 98, 126);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(118, 170, 20, 72);
    }

    if (name === 'fire') {
      const grad = ctx.createRadialGradient(128, 164, 18, 128, 164, 100);
      grad.addColorStop(0, 'rgba(255,251,191,1)');
      grad.addColorStop(0.3, 'rgba(251,146,60,0.95)');
      grad.addColorStop(0.7, 'rgba(239,68,68,0.5)');
      grad.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(128, 38);
      ctx.bezierCurveTo(194, 108, 180, 176, 128, 234);
      ctx.bezierCurveTo(66, 184, 54, 110, 128, 38);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(128, 82);
      ctx.bezierCurveTo(164, 126, 158, 164, 128, 202);
      ctx.bezierCurveTo(94, 166, 90, 128, 128, 82);
      ctx.fill();
    }

    if (name === 'ammo') {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(82, 58, 22, 112);
      ctx.fillRect(118, 42, 22, 128);
      ctx.fillRect(154, 58, 22, 112);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(82, 156, 22, 28);
      ctx.fillRect(118, 170, 22, 14);
      ctx.fillRect(154, 156, 22, 28);
    }

    if (name === 'med') {
      ctx.fillStyle = '#86efac';
      ctx.fillRect(90, 48, 76, 160);
      ctx.fillRect(48, 90, 160, 76);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(102, 60, 18, 136);
    }

    if (name === 'energy') {
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(136, 30);
      ctx.lineTo(80, 136);
      ctx.lineTo(128, 136);
      ctx.lineTo(116, 224);
      ctx.lineTo(176, 110);
      ctx.lineTo(128, 110);
      ctx.closePath();
      ctx.fill();
    }

    if (['walker', 'runner', 'spitter', 'brute', 'abomination'].includes(name)) {
      const palette: Record<string, { skin: string; eyes: string; blood: string; accent: string }> = {
        walker: { skin: '#7dd3a0', eyes: '#ecfeff', blood: '#7f1d1d', accent: '#14532d' },
        runner: { skin: '#fbbf24', eyes: '#fff7ed', blood: '#7c2d12', accent: '#92400e' },
        spitter: { skin: '#c4b5fd', eyes: '#f5f3ff', blood: '#581c87', accent: '#6d28d9' },
        brute: { skin: '#fb7185', eyes: '#fff1f2', blood: '#7f1d1d', accent: '#9f1239' },
        abomination: { skin: '#ef4444', eyes: '#fef2f2', blood: '#450a0a', accent: '#7f1d1d' },
      };
      const p = palette[name];
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.arc(128, 72, name === 'abomination' ? 46 : name === 'brute' ? 40 : 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(name === 'abomination' ? 64 : name === 'brute' ? 78 : 88, 106, name === 'abomination' ? 128 : name === 'brute' ? 100 : 80, 108);
      ctx.fillStyle = p.accent;
      ctx.fillRect(name === 'abomination' ? 50 : 72, 148, name === 'abomination' ? 156 : 112, 20);
      ctx.fillStyle = p.eyes;
      const eyeY = 64;
      const eyeR = name === 'abomination' ? 9 : 7;
      ctx.beginPath();
      ctx.arc(108, eyeY, eyeR, 0, Math.PI * 2);
      ctx.arc(148, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.blood;
      ctx.beginPath();
      ctx.ellipse(128, 96, 28, 14, 0, 0, Math.PI);
      ctx.fill();
      if (name === 'spitter') {
        ctx.fillStyle = '#d8b4fe';
        ctx.beginPath();
        ctx.arc(128, 104, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      if (name === 'runner') {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(84, 194, 20, 46);
        ctx.fillRect(152, 194, 20, 46);
      }
      if (name === 'abomination') {
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(44, 124, 20, 82);
        ctx.fillRect(192, 124, 20, 82);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    texture.minFilter = THREE.LinearFilter;
    this.textures.set(name, texture);
    return texture;
  }
}
