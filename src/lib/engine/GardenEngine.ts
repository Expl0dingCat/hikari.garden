import { Application, Container, Graphics } from 'pixi.js';
import type { JournalEntry } from '$lib/types.js';
import { FlowerSprite } from './FlowerSprite.js';
import { flowerTextureCache } from '$lib/generation/TextureCache.js';
import { ParticleSystem } from './ParticleSystem.js';
import { GrassSystem } from './GrassSystem.js';
import { calculateSpiralPositions, getGardenBounds } from './SpiralLayout.js';
import { Camera } from './Camera.js';
import { getBlendedTheme, type TimeTheme } from './TimeOfDay.js';
import { generateCursors, type CursorSet } from './Cursors.js';
import { WeatherSystem, fetchWeatherCondition } from './WeatherSystem.js';
import { ShootingStars } from './ShootingStars.js';
import { KonamiCode } from './KonamiCode.js';
import { PetalRain } from './PetalRain.js';
import { MidnightBloom } from './MidnightBloom.js';
import { TitleWave } from './TitleWave.js';
import { IdleVisitors } from './IdleVisitors.js';
import { AnniversaryGlow } from './AnniversaryGlow.js';
import { StarField } from './StarField.js';
import { WindSystem } from './WindSystem.js';
import { DewDrops } from './DewDrops.js';
import { Rainbow } from './Rainbow.js';
import { StarMode } from './StarMode.js';
import { getSolarTimes } from './SolarTimes.js';
import { RainRipples } from './RainRipples.js';
import { MilestoneCelebration } from './MilestoneCelebration.js';
import { ResurfacingPetal } from './systems/ResurfacingPetal.js';
import { TreeOfStreaks } from './systems/TreeOfStreaks.js';
import { Pond } from './systems/Pond.js';
import { Bench } from './systems/Bench.js';
import { cursorDefault, cursorPointer } from '$lib/stores/garden.js';
import { EventBus } from './core/EventBus.js';
import {
	detectQuality,
	qualityAtLeast,
	QUALITY_STORAGE_KEY,
	type EngineContext,
	type GardenSystem,
	type QualityTier
} from './core/GardenSystem.js';

/**
 * Per-frame execution order — mirrors the pre-refactor GardenEngine.update()
 * exactly. Systems run in ascending order each tick.
 */
const ORDER = {
	CAMERA: 0, // camera lerp + world transform
	SLEEP_CLOCK: 10, // sleepFactor from time-of-day + solar times
	WIND: 20,
	// Grounds fixtures — world-space props that depth-sort with flowers via
	// zIndex (each sets its own from its y). Updated before flowers so their
	// per-frame redraws never lag a frame behind camera/theme changes.
	GROUNDS_TREE: 22,
	GROUNDS_POND: 24,
	GROUNDS_BENCH: 26,
	FLOWERS: 30, // viewport culling + sleepFactor/windLean + flower.update
	DEW_DROPS: 40,
	IDLE_VISITORS: 50,
	MIDNIGHT_BLOOM: 60,
	TITLE_WAVE: 70,
	ANNIVERSARY_GLOW: 80,
	RAIN_RIPPLES: 90,
	STAR_MODE: 100,
	MILESTONE: 110,
	TIMELAPSE: 120,
	STAR_FIELD: 130,
	RAINBOW: 140,
	SHOOTING_STARS: 150,
	PETAL_RAIN: 160,
	RESURFACING_PETAL: 165, // memory-echo petal drifting across the screen
	GRASS: 170,
	PARTICLES: 180,
	WEATHER: 190,
	TRANSITIONS: 200, // shrink-out / grow-in completion bookkeeping
	PINS: 210, // today/latest flower screen-position emission
	THEME: 220, // periodic theme refresh
	KONAMI: 230 // input listener only — no per-frame work
} as const;

/** World-space margin (px) around the viewport before a flower is culled. */
const CULL_MARGIN = 300;

interface SystemEntry {
	system: GardenSystem;
	/** Display object hidden while the system is quality-gated off. */
	view?: Container;
	active: boolean;
	initialized: boolean;
}

export class GardenEngine {
	private app: Application;
	private world: Container;
	private flowers: FlowerSprite[] = [];
	private particles: ParticleSystem;
	private grass: GrassSystem;
	private weather: WeatherSystem;
	private camera: Camera;
	private background: Graphics;
	private theme: TimeTheme;
	private themeUpdateTimer = 0;
	private todayFlowers: FlowerSprite[] = [];
	private todayFlowerSet = new Set<FlowerSprite>();
	private todayStr = '';
	ownerTimezone = 'America/Toronto';
	private latestFlower: FlowerSprite | null = null;
	private growInActive = false;
	private growInTimer = 0;
	private shrinkOutActive = false;
	deepLinkFlowerId: string | null = null;
	private pendingEntries: JournalEntry[] | null = null;
	private shootingStars: ShootingStars;
	private konamiCode!: KonamiCode;
	private petalRain: PetalRain;
	private midnightBloom: MidnightBloom;
	private titleWave: TitleWave;
	private idleVisitors: IdleVisitors;
	private anniversaryGlow: AnniversaryGlow;
	private rainRipples: RainRipples;
	private milestone: MilestoneCelebration;
	private starField: StarField;
	private windSystem: WindSystem;
	private dewDrops: DewDrops;
	private rainbow: Rainbow;
	private starMode: StarMode;
	private resurfacingPetal: ResurfacingPetal;
	private treeOfStreaks: TreeOfStreaks;
	private pond: Pond;
	private bench: Bench;
	private previousFlowerCount = 0;
	private canvas!: HTMLCanvasElement;
	private cursors!: CursorSet;
	private sleepFactor = 0;
	private hoveredFlower: FlowerSprite | null = null;
	private quality: QualityTier;
	private registry: SystemEntry[] = [];
	private ctx!: EngineContext;

	/** Engine-wide event bus — decorative/phase-4 systems subscribe here. */
	readonly bus = new EventBus();

	onFlowerClick: ((entry: JournalEntry) => void) | null = null;
	onFlowerHover: ((entry: JournalEntry | null, screenX: number, screenY: number) => void) | null = null;
	onTodayFlowers: ((positions: { entry: JournalEntry; x: number; y: number }[]) => void) | null = null;
	onLatestFlower: ((pos: { entry: JournalEntry; x: number; y: number } | null) => void) | null = null;
	onTimelapseDate: ((date: string | null) => void) | null = null;
	private timelapseActive = false;
	private timelapseTimer = 0;
	private timelapseIndex = 0;
	private timelapseFlowers: FlowerSprite[] = [];
	/** Every entry in the garden — NOT filtered to the loaded month/starred view. */
	private allEntries: JournalEntry[] | null = null;

	constructor() {
		this.app = new Application();
		this.world = new Container();
		this.background = new Graphics();
		this.particles = new ParticleSystem();
		this.grass = new GrassSystem();
		this.weather = new WeatherSystem();
		this.shootingStars = new ShootingStars();
		this.petalRain = new PetalRain();
		this.midnightBloom = new MidnightBloom();
		this.titleWave = new TitleWave();
		this.idleVisitors = new IdleVisitors();
		this.anniversaryGlow = new AnniversaryGlow();
		this.rainRipples = new RainRipples();
		this.milestone = new MilestoneCelebration();
		this.starField = new StarField();
		this.windSystem = new WindSystem();
		this.dewDrops = new DewDrops();
		this.rainbow = new Rainbow();
		this.starMode = new StarMode();
		this.resurfacingPetal = new ResurfacingPetal(ORDER.RESURFACING_PETAL);
		this.treeOfStreaks = new TreeOfStreaks();
		this.treeOfStreaks.order = ORDER.GROUNDS_TREE;
		this.pond = new Pond();
		this.pond.order = ORDER.GROUNDS_POND;
		this.bench = new Bench();
		this.bench.order = ORDER.GROUNDS_BENCH;
		this.theme = getBlendedTheme();
		this.camera = null!;
		this.quality = detectQuality();
	}

	async init(canvas: HTMLCanvasElement) {
		this.canvas = canvas;

		// WebGPU is opt-in via localStorage; Pixi falls back to WebGL automatically
		let preference: 'webgl' | 'webgpu' = 'webgl';
		try {
			if (localStorage.getItem('hikari-renderer') === 'webgpu') preference = 'webgpu';
		} catch {
			// localStorage unavailable — keep WebGL
		}

		await this.app.init({
			canvas,
			preference,
			resizeTo: canvas.parentElement ?? window,
			antialias: false,
			backgroundColor: this.theme.bgColor,
			resolution: window.devicePixelRatio || 1,
			autoDensity: true
		});

		// Solar times use month-adjusted defaults (no geolocation prompt)
		this.camera = new Camera(canvas, () => {});
		this.cursors = generateCursors();
		this.camera.setCursorProvider((type) =>
			type === 'grabbing' ? this.cursors.grabbing : this.cursors.default
		);
		canvas.style.cursor = this.cursors.default;

		// Expose cursors globally so UI overlays use them too
		cursorDefault.set(this.cursors.default);
		cursorPointer.set(this.cursors.pointer);

		// Scene graph: background -> starField -> world (grass, dew, flowers, idleVisitors, particles) -> shootingStars -> rainbow -> petalRain -> weather
		this.app.stage.addChild(this.background);
		this.app.stage.addChild(this.starField.getContainer());
		this.app.stage.addChild(this.world);

		this.app.stage.addChild(this.shootingStars.gfx);
		this.app.stage.addChild(this.rainbow.gfx);
		this.app.stage.addChild(this.petalRain.gfx);

		this.app.stage.addChild(this.rainRipples.gfx);
		this.app.stage.addChild(this.milestone.gfx);
		this.app.stage.addChild(this.weather.container);

		this.world.sortableChildren = true;
		this.world.addChild(this.grass.container);
		this.grass.container.zIndex = -10000;
		this.world.addChild(this.midnightBloom.container);
		this.midnightBloom.container.zIndex = 4000;
		this.world.addChild(this.idleVisitors.container);
		this.idleVisitors.container.zIndex = 5000;
		this.world.addChild(this.dewDrops.getContainer());
		this.dewDrops.getContainer().zIndex = 3000;
		// Grounds fixtures live in world space and depth-sort with flowers —
		// each system sets its own zIndex from its world y in setPosition()
		this.world.addChild(this.treeOfStreaks.container);
		this.world.addChild(this.pond.container);
		this.world.addChild(this.bench.container);
		this.world.addChild(this.starMode.gfx);
		this.starMode.gfx.zIndex = 9000;
		this.world.addChild(this.particles.container);
		this.particles.container.zIndex = 10000;

		// Manual click + hover detection on canvas
		canvas.addEventListener('click', this.handleClick);
		canvas.addEventListener('pointermove', this.handleHover);

		// Pause rendering while the tab is hidden
		document.addEventListener('visibilitychange', this.handleVisibility);

		// Konami code → petal rain + midnight bloom
		this.konamiCode = new KonamiCode(() => {
			this.petalRain.setScreenSize(this.app.screen.width, this.app.screen.height);
			this.petalRain.trigger(this.flowers);
			this.midnightBloom.trigger(10);
			this.bus.emit('konami');
		});

		// "stars" secret code → constellation mode
		this.konamiCode.onStars(() => {
			this.starMode.trigger();
		});

		this.ctx = {
			app: this.app,
			stage: this.app.stage,
			world: this.world,
			camera: this.camera,
			bus: this.bus,
			getFlowers: () => this.flowers,
			getAllEntries: () => this.allEntries ?? this.flowers.map((f) => f.entry),
			getTheme: () => this.theme,
			quality: this.quality,
			screenW: this.app.screen.width,
			screenH: this.app.screen.height,
			ownerTimezone: this.ownerTimezone
		};

		this.registerSystems();
		this.applyQualityTuning();

		// Render loop — runs every registered system in ORDER
		this.app.ticker.add((ticker) => this.update(ticker.deltaTime));

		this.updateTheme();

		// Fetch and apply current weather
		this.weather.setScreenSize(this.app.screen.width, this.app.screen.height);
		fetchWeatherCondition().then((condition) => {
			this.weather.setCondition(condition);
			const isRaining = condition === 'rain' || condition === 'drizzle' || condition === 'showers' || condition === 'storm';
			this.rainRipples.setRaining(isRaining);
			this.windSystem.setWeather(condition);
			this.rainbow.checkWeather(condition);
			this.bus.emit('weather:changed', { condition });
		});
	}

	// ------------------------------------------------------------------
	// System registration — every subsystem becomes a GardenSystem adapter.
	// Update order is dictated solely by the ORDER constants above.
	// ------------------------------------------------------------------

	private register(system: GardenSystem, view?: Container) {
		this.registry.push({
			system,
			view,
			active: qualityAtLeast(this.quality, system.minQuality),
			initialized: false
		});
	}

	private registerSystems() {
		this.register({
			name: 'camera',
			order: ORDER.CAMERA,
			update: () => {
				this.camera.update();
				const cx = this.app.screen.width / 2;
				const cy = this.app.screen.height / 2;
				this.world.position.set(
					cx + this.camera.x * this.camera.zoom,
					cy + this.camera.y * this.camera.zoom
				);
				this.world.scale.set(this.camera.zoom);
			},
			destroy: () => this.camera.destroy()
		});

		this.register({
			name: 'sleep-clock',
			order: ORDER.SLEEP_CLOCK,
			update: () => {
				// Compute sleep factor for flowers (night = closed, dawn = waking)
				const h = new Date().getHours();
				const m = new Date().getMinutes();
				const fh = h + m / 60;
				const solar = getSolarTimes();
				const duskEnd = solar.sunset + 0.5;
				const dawnStart = solar.sunrise - 0.5;
				let sleepFactor = 0;
				if (fh >= duskEnd || fh < dawnStart - 1) sleepFactor = 1;         // deep night
				else if (fh >= duskEnd - 1 && fh < duskEnd) sleepFactor = fh - (duskEnd - 1); // dusk → night
				else if (fh < dawnStart) sleepFactor = 1;                         // still night
				else if (fh < dawnStart + 1) sleepFactor = 1 - (fh - dawnStart); // dawn waking
				this.sleepFactor = sleepFactor;
			}
		});

		this.register({
			name: 'wind',
			order: ORDER.WIND,
			update: (dt) => this.windSystem.update(dt)
		});

		// Grounds fixtures — pure systems whose containers were added to world
		// space in init(). Positions/streak are set in loadEntries once garden
		// bounds are known; their fancier effects self-gate on ctx.quality.
		this.register(this.treeOfStreaks, this.treeOfStreaks.container);
		this.register(this.pond, this.pond.container);
		this.register(this.bench, this.bench.container);

		this.register({
			name: 'flowers',
			order: ORDER.FLOWERS,
			update: (dt) => {
				// Viewport culling: flowers fully outside the view (+margin) are
				// hidden and skipped — unless mid-animation, hovered, pinned, or
				// part of an active timelapse.
				const vw = this.app.screen.width / this.camera.zoom;
				const vh = this.app.screen.height / this.camera.zoom;
				const left = -this.camera.x - vw / 2 - CULL_MARGIN;
				const right = -this.camera.x + vw / 2 + CULL_MARGIN;
				const top = -this.camera.y - vh / 2 - CULL_MARGIN;
				const bottom = -this.camera.y + vh / 2 + CULL_MARGIN;

				for (const flower of this.flowers) {
					const exempt =
						!flower.isGrown || // growing in, shrinking out, or timelapse-hidden
						this.timelapseActive ||
						flower === this.hoveredFlower ||
						flower === this.latestFlower ||
						this.todayFlowerSet.has(flower);
					const inView =
						flower.worldX >= left && flower.worldX <= right &&
						flower.worldY >= top && flower.worldY - flower.flowerHeight <= bottom;

					if (!exempt && !inView) {
						if (flower.container.visible) flower.container.visible = false;
						continue;
					}
					if (!flower.container.visible) flower.container.visible = true;

					flower.sleepFactor = this.sleepFactor;
					flower.windLean = this.windSystem.getFlowerLean(flower.dna.stemHeight);
					flower.update(dt);
				}
			},
			destroy: () => {
				for (const f of this.flowers) f.destroy();
				this.flowers = [];
			}
		});

		// Dew drops on flowers at dawn
		this.register({
			name: 'dewDrops',
			order: ORDER.DEW_DROPS,
			minQuality: 'medium',
			update: (dt) => this.dewDrops.update(dt, this.flowers),
			destroy: () => this.dewDrops.getContainer().destroy()
		}, this.dewDrops.getContainer());

		// Easter egg systems
		this.register({
			name: 'idleVisitors',
			order: ORDER.IDLE_VISITORS,
			minQuality: 'medium',
			update: (dt) => this.idleVisitors.update(dt, this.flowers),
			destroy: () => this.idleVisitors.destroy()
		}, this.idleVisitors.container);

		this.register({
			name: 'midnightBloom',
			order: ORDER.MIDNIGHT_BLOOM,
			update: (dt) => this.midnightBloom.update(dt),
			destroy: () => this.midnightBloom.destroy()
		});

		this.register({
			name: 'titleWave',
			order: ORDER.TITLE_WAVE,
			update: (dt) => this.titleWave.update(dt, this.flowers)
			// TitleWave holds no PIXI resources or listeners — nothing to destroy
		});

		this.register({
			name: 'anniversaryGlow',
			order: ORDER.ANNIVERSARY_GLOW,
			update: (dt) => this.anniversaryGlow.update(dt, this.flowers),
			destroy: () => this.anniversaryGlow.destroy()
		});

		this.register({
			name: 'rainRipples',
			order: ORDER.RAIN_RIPPLES,
			update: (dt) => this.rainRipples.update(dt),
			destroy: () => this.rainRipples.destroy()
		});

		this.register({
			name: 'starMode',
			order: ORDER.STAR_MODE,
			update: (dt) => this.starMode.update(dt, this.flowers),
			destroy: () => this.starMode.gfx.destroy()
		});

		this.register({
			name: 'milestone',
			order: ORDER.MILESTONE,
			update: (dt) => {
				this.milestone.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.milestone.update(dt);
			},
			destroy: () => this.milestone.destroy()
		});

		this.register({
			name: 'timelapse',
			order: ORDER.TIMELAPSE,
			update: (dt) => this.updateTimelapse(dt)
		});

		// Stars behind everything — visible at night
		this.register({
			name: 'starField',
			order: ORDER.STAR_FIELD,
			update: (dt) => {
				this.starField.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.starField.update(dt, this.sleepFactor);
			},
			destroy: () => this.starField.getContainer().destroy()
		});

		// Rainbow (triggered by rain→clear transition)
		this.register({
			name: 'rainbow',
			order: ORDER.RAINBOW,
			minQuality: 'medium',
			update: (dt) => {
				this.rainbow.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.rainbow.update(dt);
			},
			destroy: () => this.rainbow.gfx.destroy()
		}, this.rainbow.gfx);

		this.register({
			name: 'shootingStars',
			order: ORDER.SHOOTING_STARS,
			minQuality: 'medium',
			update: (dt) => {
				this.shootingStars.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.shootingStars.update(dt);
			},
			destroy: () => this.shootingStars.destroy()
		}, this.shootingStars.gfx);

		this.register({
			name: 'petalRain',
			order: ORDER.PETAL_RAIN,
			update: (dt) => {
				this.petalRain.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.petalRain.update(dt);
			},
			destroy: () => this.petalRain.destroy()
		});

		// Memory echo — drifting petal from an older flower (adds its own gfx to stage)
		this.resurfacingPetal.onEchoClick = (entryId) => {
			const flower = this.flowers.find((f) => f.entry.id === entryId);
			if (flower) {
				this.centerOnFlower(entryId);
				this.onFlowerClick?.(flower.entry);
			} else {
				this.bus.emit('echo:visit', { entryId });
			}
		};
		this.register(this.resurfacingPetal, this.resurfacingPetal.gfx);

		this.register({
			name: 'grass',
			order: ORDER.GRASS,
			update: (dt) => {
				const vw = this.app.screen.width / this.camera.zoom;
				const vh = this.app.screen.height / this.camera.zoom;
				const viewBounds = {
					left: -this.camera.x - vw / 2,
					right: -this.camera.x + vw / 2,
					top: -this.camera.y - vh / 2,
					bottom: -this.camera.y + vh / 2
				};
				this.grass.update(dt, this.camera.zoom, viewBounds);
			},
			destroy: () => this.grass.destroy()
		});

		this.register({
			name: 'particles',
			order: ORDER.PARTICLES,
			update: (dt) => this.particles.update(dt),
			destroy: () => this.particles.destroy()
		});

		this.register({
			name: 'weather',
			order: ORDER.WEATHER,
			update: (dt) => {
				this.weather.setScreenSize(this.app.screen.width, this.app.screen.height);
				this.weather.update(dt);
			},
			destroy: () => this.weather.destroy()
		});

		this.register({
			name: 'transitions',
			order: ORDER.TRANSITIONS,
			update: (dt) => {
				// Shrink-out → wait for flowers + grass to finish, then load pending entries
				if (this.shrinkOutActive) {
					if (this.flowers.every((f) => f.isShrunk) && this.grass.allShrunk) {
						this.shrinkOutActive = false;
						const pending = this.pendingEntries;
						this.pendingEntries = null;
						if (pending) {
							this.loadEntries(pending);
						}
					}
				}

				// Grow-in → pause → camera pan to latest (skip if deep linked)
				if (this.growInActive) {
					this.growInTimer += dt / 60; // seconds
					const totalGrow = Math.min(this.flowers.length * 0.06, 3);
					if (this.growInTimer > totalGrow + 1.5) {
						this.growInActive = false;
						if (!this.deepLinkFlowerId && this.latestFlower && !this.camera.userInteracted) {
							this.camera.focusOn(this.latestFlower.worldX, this.latestFlower.worldY, 1.2);
						}
						this.deepLinkFlowerId = null;
					}
				}
			}
		});

		this.register({
			name: 'pins',
			order: ORDER.PINS,
			update: () => {
				// Emit today's flower screen positions — only for flowers that have finished growing
				if (this.onTodayFlowers) {
					const positions = this.todayFlowers
						.filter((f) => f.isGrown)
						.map((f) => {
							const topY = f.worldY - f.flowerHeight;
							const sp = this.worldToScreen(f.worldX, topY);
							return { entry: f.entry, x: sp.x, y: sp.y };
						});
					this.onTodayFlowers(positions);
				}

				// Emit latest flower position — only if grown
				if (this.onLatestFlower) {
					if (this.latestFlower?.isGrown) {
						const f = this.latestFlower;
						const topY = f.worldY - f.flowerHeight;
						const sp = this.worldToScreen(f.worldX, topY);
						this.onLatestFlower({ entry: f.entry, x: sp.x, y: sp.y });
					} else {
						this.onLatestFlower(null);
					}
				}
			}
		});

		this.register({
			name: 'theme',
			order: ORDER.THEME,
			update: (dt) => {
				this.themeUpdateTimer += dt;
				if (this.themeUpdateTimer > 60) {
					this.themeUpdateTimer = 0;
					this.updateTheme();
				}
			}
		});

		this.register({
			name: 'konami',
			order: ORDER.KONAMI,
			update: () => {},
			destroy: () => this.konamiCode.destroy()
		});

		this.registry.sort((a, b) => a.system.order - b.system.order);

		for (const entry of this.registry) {
			if (entry.active) {
				entry.system.init?.(this.ctx);
				entry.initialized = true;
			} else if (entry.view) {
				entry.view.visible = false;
			}
		}
	}

	private update(dt: number) {
		this.ctx.screenW = this.app.screen.width;
		this.ctx.screenH = this.app.screen.height;
		this.ctx.ownerTimezone = this.ownerTimezone;
		for (const entry of this.registry) {
			if (!entry.active) continue;
			entry.system.update(dt, this.ctx);
		}
	}

	// ------------------------------------------------------------------
	// Quality tiers
	// ------------------------------------------------------------------

	getQuality(): QualityTier {
		return this.quality;
	}

	/**
	 * Change quality tier at runtime. Persists to localStorage. Raising the
	 * tier re-activates (and lazily inits) systems that were gated off; no
	 * reload is required because all subsystems are constructed up front and
	 * only their update loop is gated.
	 */
	setQuality(tier: QualityTier) {
		if (tier === this.quality) return;
		this.quality = tier;
		try {
			localStorage.setItem(QUALITY_STORAGE_KEY, tier);
		} catch {
			// localStorage unavailable — tier still applies for this session
		}
		if (this.ctx) {
			this.ctx.quality = tier;
			for (const entry of this.registry) {
				const nowActive = qualityAtLeast(tier, entry.system.minQuality);
				if (nowActive && !entry.active) {
					if (!entry.initialized) {
						entry.system.init?.(this.ctx);
						entry.initialized = true;
					}
					if (entry.view) entry.view.visible = true;
				} else if (!nowActive && entry.active) {
					if (entry.view) entry.view.visible = false;
				}
				entry.active = nowActive;
			}
			this.applyQualityTuning();
		}
		this.bus.emit('quality:changed', { tier });
	}

	/** Scale cheap public knobs by tier (no invasive subsystem rewrites). */
	private applyQualityTuning() {
		if (this.quality === 'low') {
			this.particles.maxParticles = 24;
			this.particles.spawnRate = 0.12;
		} else if (this.quality === 'medium') {
			this.particles.maxParticles = 40;
			this.particles.spawnRate = 0.2;
		} else {
			this.particles.maxParticles = 60;
			this.particles.spawnRate = 0.3;
		}
	}

	// ------------------------------------------------------------------
	// Input + coordinate helpers
	// ------------------------------------------------------------------

	private handleVisibility = () => {
		if (document.hidden) {
			this.app.ticker.stop();
		} else {
			this.app.ticker.start();
		}
	};

	private screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
		const rect = this.canvas.getBoundingClientRect();
		const cx = rect.width / 2;
		const cy = rect.height / 2;
		return {
			x: (screenX - rect.left - cx) / this.camera.zoom - this.camera.x,
			y: (screenY - rect.top - cy) / this.camera.zoom - this.camera.y
		};
	}

	private worldToScreen(wx: number, wy: number): { x: number; y: number } {
		const cx = this.app.screen.width / 2;
		const cy = this.app.screen.height / 2;
		return {
			x: (wx + this.camera.x) * this.camera.zoom + cx,
			y: (wy + this.camera.y) * this.camera.zoom + cy
		};
	}

	private handleClick = (e: MouseEvent) => {
		this.idleVisitors.resetIdle();
		if (this.camera.wasDrag()) return;

		const world = this.screenToWorld(e.clientX, e.clientY);

		// Check flowers in reverse order (top-most first)
		for (let i = this.flowers.length - 1; i >= 0; i--) {
			if (this.flowers[i].hitTest(world.x, world.y)) {
				this.onFlowerClick?.(this.flowers[i].entry);
				return;
			}
		}

		// Click on empty ground during rain → ripple
		const rect = this.canvas.getBoundingClientRect();
		this.rainRipples.trigger(e.clientX - rect.left, e.clientY - rect.top);
	};

	private lastHoveredEntry: JournalEntry | null = null;

	private handleHover = (e: PointerEvent) => {
		this.idleVisitors.resetIdle();
		const world = this.screenToWorld(e.clientX, e.clientY);

		// Find only the top-most hit flower
		let hoveredFlower: FlowerSprite | null = null;
		for (let i = this.flowers.length - 1; i >= 0; i--) {
			if (this.flowers[i].hitTest(world.x, world.y)) {
				hoveredFlower = this.flowers[i];
				break;
			}
		}

		for (const flower of this.flowers) {
			flower.setHover(flower === hoveredFlower);
		}
		this.hoveredFlower = hoveredFlower;

		this.canvas.style.cursor = this.camera.wasDrag()
			? this.cursors.grabbing
			: hoveredFlower
				? this.cursors.pointer
				: this.cursors.default;

		const hoveredEntry = hoveredFlower?.entry ?? null;
		if (hoveredEntry !== this.lastHoveredEntry || hoveredEntry) {
			this.lastHoveredEntry = hoveredEntry;
			const rect = this.canvas.getBoundingClientRect();
			this.onFlowerHover?.(hoveredEntry, e.clientX - rect.left, e.clientY - rect.top);
		}
	};

	// ------------------------------------------------------------------
	// Entry loading + transitions
	// ------------------------------------------------------------------

	/**
	 * Provide the FULL entry list (all months). View-independent computations —
	 * the streak tree, 48h hybrid pairing, and the resurfacing petal's pool of
	 * old memories — read this instead of the month-filtered loaded set, so
	 * they don't reset or drift at month boundaries and across views.
	 */
	setAllEntries(entries: JournalEntry[]) {
		this.allEntries = entries;
		// Refresh the streak tree if a garden is already on screen
		if (this.flowers.length > 0) {
			this.treeOfStreaks.setStreak(this.computeStreak(entries));
		}
	}

	/** Update entry data references without re-rendering (e.g. smell count changes) */
	updateEntryData(entries: JournalEntry[]) {
		const byId = new Map(entries.map((e) => [e.id, e]));
		for (const flower of this.flowers) {
			const updated = byId.get(flower.entry.id);
			if (updated) flower.entry = updated;
		}
	}

	/**
	 * Abandon an in-flight timelapse without touching the (possibly already
	 * destroyed) snapshot flowers — used when the garden is reloaded mid-replay
	 * so the stale snapshot can't drive destroyed sprites or yank the camera.
	 */
	private cancelTimelapse() {
		if (!this.timelapseActive) return;
		this.timelapseActive = false;
		this.timelapseFlowers = [];
		this.timelapseIndex = 0;
		this.timelapseTimer = 0;
		this.onTimelapseDate?.(null);
	}

	/** Shrink out current flowers, then load new entries with grow-in */
	transitionEntries(entries: JournalEntry[]) {
		this.cancelTimelapse();

		if (this.flowers.length === 0) {
			this.loadEntries(entries);
			return;
		}

		// Cancel any ongoing grow-in
		this.growInActive = false;

		// Scatter any idle visitors
		this.idleVisitors.resetIdle();

		// Stagger shrink from outside-in (outermost flowers shrink first)
		const n = this.flowers.length;
		const totalShrinkDuration = Math.min(n * 0.03, 1);
		for (let i = 0; i < n; i++) {
			const delay = ((n - 1 - i) / Math.max(1, n - 1)) * totalShrinkDuration;
			this.flowers[i].setShrinkOut(delay);
		}

		// Shrink grass out too
		this.grass.shrinkOut();

		this.pendingEntries = entries;
		this.shrinkOutActive = true;
		this.bus.emit('month:transition', { entryCount: entries.length });
	}

	/**
	 * HYBRIDS: for each dnaVersion >= 2 entry, find the seed of the nearest
	 * OTHER v2 entry planted within 48h (cross-pollination partner). Nearest
	 * in createdAt is always an adjacent neighbor in createdAt order, so a
	 * single sorted pass suffices. Deterministic: ties prefer the earlier
	 * neighbor, and the DNA-level mix hashes the sorted seed pair, so the
	 * same pair always produces the same hybrid regardless of load order.
	 * v1 entries never participate — on either side of a pair.
	 */
	private computeHybridPartnerSeeds(entries: JournalEntry[]): Map<string, number> {
		const WINDOW_MS = 48 * 60 * 60 * 1000;
		const v2 = entries
			.filter((e) => (e.dnaVersion ?? 1) >= 2)
			.sort((a, b) => a.createdAt - b.createdAt || a.flowerSeed - b.flowerSeed);
		const partners = new Map<string, number>();
		for (let i = 0; i < v2.length; i++) {
			const dPrev = i > 0 ? v2[i].createdAt - v2[i - 1].createdAt : Infinity;
			const dNext = i < v2.length - 1 ? v2[i + 1].createdAt - v2[i].createdAt : Infinity;
			const best = dPrev <= dNext ? v2[i - 1] : v2[i + 1];
			if (best && Math.min(dPrev, dNext) <= WINDOW_MS) {
				partners.set(v2[i].id, best.flowerSeed);
			}
		}
		return partners;
	}

	loadEntries(entries: JournalEntry[], skipGrowIn = false) {
		// A replay driving flowers that are about to be destroyed would call
		// setGrowIn on dead containers and keep panning to stale coordinates
		this.cancelTimelapse();

		for (const f of this.flowers) f.destroy();
		this.flowers = [];
		this.todayFlowers = [];
		this.todayFlowerSet = new Set();
		this.latestFlower = null;
		this.hoveredFlower = null;

		if (entries.length === 0) {
			this.grass.generate({ minX: 0, maxX: 0, minY: 0, maxY: 0 }, []);
			this.positionGrounds({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
			this.treeOfStreaks.setStreak(this.computeStreak(this.allEntries ?? []));
			return;
		}

		const sorted = [...entries].sort((a, b) =>
			a.date.localeCompare(b.date) || a.createdAt - b.createdAt
		);
		const positions = calculateSpiralPositions(
			sorted.length,
			sorted.map((e) => e.date)
		);

		// Cross-pollination partners (v2 entries within 48h of each other).
		// Computed over ALL entries — not just the loaded view — so a flower
		// keeps the same partner (and colors) in its month view, the starred
		// garden, and across month boundaries.
		const hybridPartners = this.computeHybridPartnerSeeds(this.allEntries ?? sorted);

		if (skipGrowIn) {
			// No grow-in animation — place all flowers fully grown
			for (let i = 0; i < sorted.length; i++) {
				const flower = new FlowerSprite(sorted[i], {
					hybridPartnerSeed: hybridPartners.get(sorted[i].id)
				});
				flower.setPosition(positions[i].x, positions[i].y);
				flower.container.zIndex = positions[i].y;
				this.world.addChild(flower.container);
				this.flowers.push(flower);
			}
		} else {
			// Calculate stagger delay per flower (center-out grow-in)
			const totalGrowDuration = Math.min(sorted.length * 0.06, 3); // cap at 3s
			for (let i = 0; i < sorted.length; i++) {
				const flower = new FlowerSprite(sorted[i], {
					hybridPartnerSeed: hybridPartners.get(sorted[i].id)
				});
				flower.setPosition(positions[i].x, positions[i].y);
				flower.container.zIndex = positions[i].y;
				const delay = (i / Math.max(1, sorted.length - 1)) * totalGrowDuration;
				flower.setGrowIn(delay);
				this.world.addChild(flower.container);
				this.flowers.push(flower);
			}
		}

		// Force all flower texture sources to upload to the GPU
		for (const flower of this.flowers) {
			flower.forceTextureUpload(this.app.renderer);
		}

		// Cache today's flowers and latest flower (use owner timezone)
		this.todayStr = new Date().toLocaleDateString('en-CA', { timeZone: this.ownerTimezone });
		this.todayFlowers = this.flowers.filter((f) => f.entry.date === this.todayStr);
		this.todayFlowerSet = new Set(this.todayFlowers);
		this.latestFlower = this.flowers.length > 0 ? this.flowers[this.flowers.length - 1] : null;

		// Generate grass across the garden (skip when just adding a flower)
		const bounds = getGardenBounds(positions);
		if (!skipGrowIn) {
			this.grass.container.alpha = 1;
			this.grass.generate(bounds, positions);
		}

		// Grounds fixtures track the (growing) garden bounds, and the streak
		// tree reflects consecutive journaling days in the owner's timezone —
		// counted over ALL entries so it doesn't reset at month boundaries or
		// collapse in past/starred views
		this.positionGrounds(bounds);
		this.treeOfStreaks.setStreak(this.computeStreak(this.allEntries ?? entries));

		if (skipGrowIn) {
			// Just pan to the newest flower
			this.growInActive = false;
			if (this.latestFlower) {
				this.camera.focusOn(this.latestFlower.worldX, this.latestFlower.worldY, 1.2);
			}
		} else if (this.deepLinkFlowerId) {
			// Deep link — start camera focused on the linked flower, skip grow-in pan
			const target = this.flowers.find((f) => f.entry.id === this.deepLinkFlowerId);
			if (target) {
				this.camera.focusOn(target.worldX, target.worldY, 1.2);
				this.camera.x = -target.worldX;
				this.camera.y = -target.worldY;
				this.camera.zoom = 1.2;
			}
			this.growInActive = true;
			this.growInTimer = 0;
		} else {
			// Start camera at center (0,0) during grow-in, then pan to newest
			this.camera.focusOn(0, 0, 0.8);
			this.camera.x = 0;
			this.camera.y = 0;
			this.camera.zoom = 0.8;
			this.growInActive = true;
			this.growInTimer = 0;
		}

		this.particles.setBounds(
			this.app.screen.width / this.camera.zoom,
			this.app.screen.height / this.camera.zoom
		);

		this.previousFlowerCount = entries.length;

		this.bus.emit('flowers:loaded', { count: entries.length });
		if (skipGrowIn && this.latestFlower) {
			this.bus.emit('flower:planted', { entryId: this.latestFlower.entry.id });
		}
	}

	// ------------------------------------------------------------------
	// Grounds fixtures (tree of streaks / pond / bench)
	// ------------------------------------------------------------------

	/**
	 * Place the grounds around the spiral: tree just left of it, pond just
	 * right, bench along the top edge. Called from loadEntries because the
	 * bounds grow with the garden.
	 */
	private positionGrounds(bounds: { minX: number; maxX: number; minY: number; maxY: number }) {
		const midX = (bounds.minX + bounds.maxX) / 2;
		const midY = (bounds.minY + bounds.maxY) / 2;

		this.treeOfStreaks.setPosition(bounds.minX - 220, midY + 60);

		const pondW = Math.max(180, Math.min(340, (bounds.maxX - bounds.minX) * 0.25));
		this.pond.setSize(pondW);
		this.pond.setPosition(bounds.maxX + 160 + pondW / 2, midY);

		this.bench.setPosition(midX, bounds.minY - 140);
	}

	/** YYYY-MM-DD minus one day (UTC arithmetic on the date string only). */
	private static prevDay(dateStr: string): string {
		const d = new Date(dateStr + 'T00:00:00Z');
		d.setUTCDate(d.getUTCDate() - 1);
		return d.toISOString().slice(0, 10);
	}

	/**
	 * Consecutive days with at least one entry, ending today or yesterday in
	 * the owner's timezone (yesterday keeps the streak alive until today's
	 * entry is planted). 0 when the chain is broken.
	 */
	private computeStreak(entries: JournalEntry[]): number {
		const dates = new Set(entries.map((e) => e.date));
		let cursor = new Date().toLocaleDateString('en-CA', { timeZone: this.ownerTimezone });
		if (!dates.has(cursor)) {
			cursor = GardenEngine.prevDay(cursor);
			if (!dates.has(cursor)) return 0;
		}
		let streak = 0;
		while (dates.has(cursor)) {
			streak++;
			cursor = GardenEngine.prevDay(cursor);
		}
		return streak;
	}

	// ------------------------------------------------------------------
	// Timelapse
	// ------------------------------------------------------------------

	private updateTimelapse(dt: number) {
		if (!this.timelapseActive) return;

		this.timelapseTimer += dt;
		const interval = 45; // frames between each flower (~0.75s at 60fps)
		while (this.timelapseIndex < this.timelapseFlowers.length && this.timelapseTimer >= interval) {
			this.timelapseTimer -= interval;
			const f = this.timelapseFlowers[this.timelapseIndex];
			f.setGrowIn(0);
			this.onTimelapseDate?.(f.entry.date);
			// Pan camera to follow
			this.camera.focusOn(f.worldX, f.worldY, 1.0);
			this.timelapseIndex++;
		}
		if (this.timelapseIndex >= this.timelapseFlowers.length) {
			// Timelapse complete — wait a beat then finish
			if (this.timelapseTimer > 120) {
				this.timelapseActive = false;
				this.timelapseFlowers = [];
				this.onTimelapseDate?.(null);
			}
		}
	}

	/** Start timelapse replay: hide all flowers, grow them one by one */
	startTimelapse() {
		if (this.timelapseActive || this.flowers.length === 0) return;
		this.timelapseActive = true;
		this.timelapseTimer = 0;
		this.timelapseIndex = 0;
		this.timelapseFlowers = [...this.flowers];

		// Hide all flowers
		for (const f of this.timelapseFlowers) {
			f.setGrowIn(99999); // effectively hidden
		}

		// Start camera at center
		this.camera.focusOn(0, 0, 0.7);
	}

	/** Stop timelapse and restore all flowers */
	stopTimelapse() {
		if (!this.timelapseActive) return;
		this.timelapseActive = false;
		for (const f of this.timelapseFlowers) {
			f.setGrowIn(0); // instant grow
		}
		this.timelapseFlowers = [];
		this.onTimelapseDate?.(null);
	}

	// ------------------------------------------------------------------
	// Theme + public triggers
	// ------------------------------------------------------------------

	private updateTheme() {
		this.theme = getBlendedTheme();
		this.app.renderer.background.color = this.theme.bgColor;

		const particleColorNum = parseInt(this.theme.particleColor.slice(1), 16);
		this.particles.setTheme(particleColorNum, this.theme.ambientAlpha);

		this.bus.emit('theme:changed', {
			bgColor: this.theme.bgColor,
			particleColor: this.theme.particleColor,
			ambientAlpha: this.theme.ambientAlpha
		});
	}

	triggerTitleWave() {
		if (this.growInActive || this.shrinkOutActive) return;
		this.titleWave.trigger(this.flowers);
		this.bus.emit('title-wave');
	}

	centerOnFlower(id: string) {
		const f = this.flowers.find((fl) => fl.entry.id === id);
		if (f) {
			this.camera.focusOn(f.worldX, f.worldY, 1.2);
		}
	}

	/** Check milestone after planting a new flower */
	checkMilestone(totalFlowers: number) {
		this.milestone.setScreenSize(this.app.screen.width, this.app.screen.height);
		const hit = this.milestone.checkMilestone(totalFlowers);
		if (hit !== null) {
			this.bus.emit('milestone', { milestone: hit, total: totalFlowers });
		}
	}

	// ------------------------------------------------------------------
	// Debug helpers
	// ------------------------------------------------------------------

	/** Debug: trigger rainbow */
	debugRainbow() {
		this.rainbow.trigger();
	}

	/** Debug: trigger star mode */
	debugStarMode() {
		this.starMode.trigger();
	}

	/** Debug: trigger confetti/milestone */
	debugMilestone() {
		this.milestone.setScreenSize(this.app.screen.width, this.app.screen.height);
		(this.milestone as any).burst();
	}

	/** Debug: trigger rain ripple at center (force=true bypasses rain check) */
	debugRainRipple() {
		this.rainRipples.trigger(this.app.screen.width / 2, this.app.screen.height / 2, true);
	}

	/** Debug: force morning dew visible */
	debugDew() {
		this.dewDrops.forceDew();
	}

	/** Debug: trigger petal rain */
	debugPetalRain() {
		this.petalRain.setScreenSize(this.app.screen.width, this.app.screen.height);
		this.petalRain.trigger(this.flowers);
	}

	/** Debug: trigger midnight bloom */
	debugMidnightBloom() {
		this.midnightBloom.trigger(10);
	}

	/** Debug: trigger anniversary glow on first flower */
	debugAnniversary() {
		if (this.flowers.length > 0) {
			this.anniversaryGlow.activate(this.flowers[0]);
		}
	}

	/** Debug: trigger wind gust */
	debugWindGust() {
		this.windSystem.forceGust();
	}

	// ------------------------------------------------------------------
	// Export / lifecycle
	// ------------------------------------------------------------------

	/** Export the current garden view as a PNG data URL */
	exportImage(): string | null {
		try {
			this.app.render();
			return this.canvas.toDataURL('image/png');
		} catch {
			return null;
		}
	}

	resize() {
		this.app.resize();
		if (!this.ctx) return;
		const w = this.app.screen.width;
		const h = this.app.screen.height;
		for (const entry of this.registry) {
			if (entry.active) entry.system.resize?.(w, h, this.ctx);
		}
	}

	destroy() {
		document.removeEventListener('visibilitychange', this.handleVisibility);
		if (this.canvas) {
			this.canvas.removeEventListener('click', this.handleClick);
			this.canvas.removeEventListener('pointermove', this.handleHover);
		}

		// Destroy every registered system (fixes historic leaks: starField,
		// dewDrops, rainbow, starMode were never destroyed pre-refactor)
		for (const entry of this.registry) {
			entry.system.destroy?.(this.ctx);
		}
		this.registry = [];
		this.bus.clear();
		// Cached textures belong to the destroyed renderer — drop them so a
		// remounted engine re-rasterizes instead of reusing invalidated GPU state
		flowerTextureCache.clear();
		this.app.destroy(true);
	}
}
