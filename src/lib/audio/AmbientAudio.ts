/**
 * ambient audio — generative garden soundscape, pure web audio synthesis.
 * no samples, no assets. everything is noise, sines, and patience.
 *
 * layers:
 *   wind     — looped pink-ish noise through a slow-breathing lowpass
 *   rain     — hissy highpassed noise + random droplet grains (rainy weather)
 *   crickets — sparse tremolo'd sine chirps around 4.2 kHz (night)
 *   birds    — soft frequency-swept sine phrases, 2-4 notes (dawn/day)
 *   chimes   — very rare pentatonic tines, long triangle decays (any time)
 *
 * created lazily on first start() — call it from a user gesture.
 */

export type ScenePhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface AudioScene {
	phase: ScenePhase;
	weather?: string;
}

type LayerName = 'wind' | 'rain' | 'crickets' | 'birds' | 'chimes';

const LAYERS: LayerName[] = ['wind', 'rain', 'crickets', 'birds', 'chimes'];

/** the garden never gets loud. */
const MASTER_CEILING = 0.25;
/** seconds for scene crossfades */
const CROSSFADE = 3;
/** seconds for the stop() fade */
const STOP_FADE = 1;

const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];

function rand(lo: number, hi: number): number {
	return lo + Math.random() * (hi - lo);
}

class AmbientAudio {
	private ctx: AudioContext | null = null;
	private master: GainNode | null = null;
	private layerGains = new Map<LayerName, GainNode>();
	private loopSources: AudioScheduledSourceNode[] = [];
	private timers = new Set<ReturnType<typeof setTimeout>>();
	private teardownTimer: ReturnType<typeof setTimeout> | null = null;
	private scene: AudioScene = { phase: 'day' };
	private volume = 0.5;
	private _running = false;
	private visibilityHandler: (() => void) | null = null;

	get running(): boolean {
		return this._running;
	}

	async start(): Promise<void> {
		if (this._running) return;

		// a stop() fade may still be tearing down — reclaim the graph if so
		if (this.teardownTimer !== null) {
			clearTimeout(this.teardownTimer);
			this.teardownTimer = null;
			this.teardown();
		}

		if (!this.ctx) {
			this.ctx = new AudioContext();
			this.buildGraph(this.ctx);
		}
		if (this.ctx.state === 'suspended') {
			await this.ctx.resume();
		}

		this._running = true;

		const now = this.ctx.currentTime;
		const master = this.master;
		if (master) {
			master.gain.cancelScheduledValues(now);
			master.gain.setValueAtTime(0.0001, now);
			master.gain.linearRampToValueAtTime(this.volume * MASTER_CEILING, now + 1);
		}
		this.applyScene(0.5);

		this.loopDroplets();
		this.loopCrickets();
		this.loopBirds();
		this.loopChimes();

		if (!this.visibilityHandler) {
			this.visibilityHandler = () => {
				const ctx = this.ctx;
				if (!ctx || !this._running) return;
				if (document.hidden) {
					void ctx.suspend();
				} else {
					void ctx.resume();
				}
			};
			document.addEventListener('visibilitychange', this.visibilityHandler);
		}
	}

	stop(): void {
		if (!this._running) return;
		this._running = false;

		for (const id of this.timers) clearTimeout(id);
		this.timers.clear();

		if (this.visibilityHandler) {
			document.removeEventListener('visibilitychange', this.visibilityHandler);
			this.visibilityHandler = null;
		}

		const ctx = this.ctx;
		const master = this.master;
		if (!ctx || !master) return;

		const now = ctx.currentTime;
		master.gain.cancelScheduledValues(now);
		master.gain.setValueAtTime(master.gain.value, now);
		master.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE);

		this.teardownTimer = setTimeout(() => {
			this.teardownTimer = null;
			this.teardown();
		}, (STOP_FADE + 0.2) * 1000);
	}

	setScene(scene: AudioScene): void {
		this.scene = scene;
		if (this._running && this.ctx) {
			this.applyScene(CROSSFADE);
		}
	}

	setVolume(v: number): void {
		this.volume = Math.min(1, Math.max(0, v));
		const ctx = this.ctx;
		const master = this.master;
		if (ctx && master && this._running) {
			const now = ctx.currentTime;
			master.gain.cancelScheduledValues(now);
			master.gain.setValueAtTime(master.gain.value, now);
			master.gain.linearRampToValueAtTime(this.volume * MASTER_CEILING, now + 0.15);
		}
	}

	// ---------------------------------------------------------------- graph

	private buildGraph(ctx: AudioContext): void {
		// master gain -> gentle lowpass -> destination
		const master = ctx.createGain();
		master.gain.value = 0;

		const softener = ctx.createBiquadFilter();
		softener.type = 'lowpass';
		softener.frequency.value = 5200;
		softener.Q.value = 0.5;

		master.connect(softener);
		softener.connect(ctx.destination);
		this.master = master;

		for (const name of LAYERS) {
			const g = ctx.createGain();
			g.gain.value = 0;
			g.connect(master);
			this.layerGains.set(name, g);
		}

		this.buildWind(ctx);
		this.buildRainBed(ctx);
	}

	/**
	 * wind: looped pink noise -> lowpass (~400 Hz), with one slow LFO
	 * breathing on both the inner gain and the filter cutoff.
	 */
	private buildWind(ctx: AudioContext): void {
		const layer = this.layerGains.get('wind');
		if (!layer) return;

		const src = ctx.createBufferSource();
		src.buffer = this.makeNoiseBuffer(ctx, true);
		src.loop = true;

		const lp = ctx.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.value = 420;
		lp.Q.value = 0.6;

		const inner = ctx.createGain();
		inner.gain.value = 0.32;

		src.connect(lp);
		lp.connect(inner);
		inner.connect(layer);

		const lfo = ctx.createOscillator();
		lfo.type = 'sine';
		lfo.frequency.value = 0.06;

		const lfoToGain = ctx.createGain();
		lfoToGain.gain.value = 0.14;
		lfo.connect(lfoToGain);
		lfoToGain.connect(inner.gain);

		const lfoToFreq = ctx.createGain();
		lfoToFreq.gain.value = 180;
		lfo.connect(lfoToFreq);
		lfoToFreq.connect(lp.frequency);

		src.start();
		lfo.start();
		this.loopSources.push(src, lfo);
	}

	/**
	 * rain bed: looped white noise -> highpass (~1.4 kHz), kept faint;
	 * droplet grains are layered on top by loopDroplets().
	 */
	private buildRainBed(ctx: AudioContext): void {
		const layer = this.layerGains.get('rain');
		if (!layer) return;

		const src = ctx.createBufferSource();
		src.buffer = this.makeNoiseBuffer(ctx, false);
		src.loop = true;

		const hp = ctx.createBiquadFilter();
		hp.type = 'highpass';
		hp.frequency.value = 1400;
		hp.Q.value = 0.5;

		const inner = ctx.createGain();
		inner.gain.value = 0.05;

		src.connect(hp);
		hp.connect(inner);
		inner.connect(layer);

		src.start();
		this.loopSources.push(src);
	}

	private makeNoiseBuffer(ctx: AudioContext, pink: boolean): AudioBuffer {
		const length = Math.floor(ctx.sampleRate * 4);
		const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
		const data = buffer.getChannelData(0);

		if (pink) {
			// paul kellet's economy pink noise approximation
			let b0 = 0,
				b1 = 0,
				b2 = 0;
			for (let i = 0; i < length; i++) {
				const white = Math.random() * 2 - 1;
				b0 = 0.99765 * b0 + white * 0.099046;
				b1 = 0.963 * b1 + white * 0.2965164;
				b2 = 0.57 * b2 + white * 1.0526913;
				data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
			}
		} else {
			for (let i = 0; i < length; i++) {
				data[i] = Math.random() * 2 - 1;
			}
		}
		return buffer;
	}

	// ---------------------------------------------------------------- scene

	private layerTargets(): Record<LayerName, number> {
		const { phase, weather } = this.scene;
		const rainy = (weather ?? '').toLowerCase().includes('rain');
		return {
			wind: phase === 'night' ? 0.55 : 0.85,
			rain: rainy ? 1 : 0,
			crickets: phase === 'night' && !rainy ? 1 : 0,
			birds: (phase === 'dawn' ? 1 : phase === 'day' ? 0.6 : 0) * (rainy ? 0.25 : 1),
			chimes: 1
		};
	}

	private applyScene(fade: number): void {
		const ctx = this.ctx;
		if (!ctx) return;
		const targets = this.layerTargets();
		const now = ctx.currentTime;
		for (const name of LAYERS) {
			const g = this.layerGains.get(name);
			if (!g) continue;
			g.gain.cancelScheduledValues(now);
			g.gain.setValueAtTime(g.gain.value, now);
			g.gain.linearRampToValueAtTime(targets[name], now + fade);
		}
	}

	// --------------------------------------------------------------- events

	private after(ms: number, fn: () => void): void {
		const id = setTimeout(() => {
			this.timers.delete(id);
			fn();
		}, ms);
		this.timers.add(id);
	}

	/** random droplet grains while it rains — tiny bandpassed noise blips. */
	private loopDroplets(): void {
		if (!this._running) return;
		this.after(rand(45, 220), () => {
			if (this.layerTargets().rain > 0) this.spawnDroplet();
			this.loopDroplets();
		});
	}

	private spawnDroplet(): void {
		const ctx = this.ctx;
		const layer = this.layerGains.get('rain');
		if (!ctx || !layer) return;

		const t = ctx.currentTime;
		const dur = rand(0.015, 0.05);

		const src = ctx.createBufferSource();
		src.buffer = this.makeGrainBuffer(ctx);

		const bp = ctx.createBiquadFilter();
		bp.type = 'bandpass';
		bp.frequency.value = rand(900, 4200);
		bp.Q.value = rand(4, 10);

		const env = ctx.createGain();
		env.gain.setValueAtTime(rand(0.03, 0.09), t);
		env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.03);

		src.connect(bp);
		bp.connect(env);
		env.connect(layer);
		src.onended = () => env.disconnect();
		src.start(t);
	}

	private grainBuffer: AudioBuffer | null = null;

	private makeGrainBuffer(ctx: AudioContext): AudioBuffer {
		if (!this.grainBuffer) {
			const length = Math.floor(ctx.sampleRate * 0.1);
			this.grainBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
			const data = this.grainBuffer.getChannelData(0);
			for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
		}
		return this.grainBuffer;
	}

	/** cricket chirps: short 4.2 kHz sine trains with fast tremolo. */
	private loopCrickets(): void {
		if (!this._running) return;
		this.after(rand(600, 3200), () => {
			if (this.layerTargets().crickets > 0) this.spawnChirpBurst();
			this.loopCrickets();
		});
	}

	private spawnChirpBurst(): void {
		const ctx = this.ctx;
		const layer = this.layerGains.get('crickets');
		if (!ctx || !layer) return;

		const t = ctx.currentTime;
		const dur = rand(0.25, 0.5);

		const osc = ctx.createOscillator();
		osc.type = 'sine';
		osc.frequency.value = 4200 + rand(-250, 250);

		// tremolo: gain sits at 0.5, LFO swings it 0..1 at ~30-45 Hz
		const trem = ctx.createGain();
		trem.gain.value = 0.5;
		const tremLfo = ctx.createOscillator();
		tremLfo.type = 'sine';
		tremLfo.frequency.value = rand(28, 45);
		const tremDepth = ctx.createGain();
		tremDepth.gain.value = 0.5;
		tremLfo.connect(tremDepth);
		tremDepth.connect(trem.gain);

		const env = ctx.createGain();
		env.gain.setValueAtTime(0.0001, t);
		env.gain.linearRampToValueAtTime(rand(0.015, 0.03), t + 0.03);
		env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

		osc.connect(trem);
		trem.connect(env);
		env.connect(layer);
		osc.onended = () => env.disconnect();
		osc.start(t);
		osc.stop(t + dur + 0.05);
		tremLfo.start(t);
		tremLfo.stop(t + dur + 0.05);
	}

	/** bird phrases: 2-4 soft frequency-swept sine notes. */
	private loopBirds(): void {
		if (!this._running) return;
		this.after(rand(5000, 16000), () => {
			if (this.layerTargets().birds > 0) this.spawnBirdPhrase();
			this.loopBirds();
		});
	}

	private spawnBirdPhrase(): void {
		const ctx = this.ctx;
		const layer = this.layerGains.get('birds');
		if (!ctx || !layer) return;

		const notes = 2 + Math.floor(Math.random() * 3);
		let t = ctx.currentTime + 0.05;
		const base = rand(1900, 3400);

		for (let i = 0; i < notes; i++) {
			const dur = rand(0.08, 0.2);
			const f0 = base * rand(0.9, 1.1);
			const f1 = f0 * rand(0.65, 1.45);

			const osc = ctx.createOscillator();
			osc.type = 'sine';
			osc.frequency.setValueAtTime(f0, t);
			osc.frequency.exponentialRampToValueAtTime(f1, t + dur);

			const env = ctx.createGain();
			env.gain.setValueAtTime(0.0001, t);
			env.gain.linearRampToValueAtTime(rand(0.02, 0.04), t + 0.015);
			env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

			osc.connect(env);
			env.connect(layer);
			osc.onended = () => env.disconnect();
			osc.start(t);
			osc.stop(t + dur + 0.05);

			t += dur + rand(0.06, 0.18);
		}
	}

	/** chimes: very rare 2-3 note pentatonic tines, long triangle decays. */
	private loopChimes(): void {
		if (!this._running) return;
		this.after(rand(120000, 360000), () => {
			this.spawnChime();
			this.loopChimes();
		});
	}

	private spawnChime(): void {
		const ctx = this.ctx;
		const layer = this.layerGains.get('chimes');
		if (!ctx || !layer) return;

		const notes = 2 + Math.floor(Math.random() * 2);
		const base = Math.random() < 0.5 ? 660 : 880;
		let t = ctx.currentTime + 0.05;

		for (let i = 0; i < notes; i++) {
			const ratio = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
			const decay = rand(3.5, 6);

			const osc = ctx.createOscillator();
			osc.type = 'triangle';
			osc.frequency.value = base * ratio;

			const env = ctx.createGain();
			env.gain.setValueAtTime(0.0001, t);
			env.gain.linearRampToValueAtTime(rand(0.035, 0.055), t + 0.01);
			env.gain.exponentialRampToValueAtTime(0.0001, t + decay);

			osc.connect(env);
			env.connect(layer);
			osc.onended = () => env.disconnect();
			osc.start(t);
			osc.stop(t + decay + 0.1);

			t += rand(0.35, 0.9);
		}
	}

	// ------------------------------------------------------------- teardown

	private teardown(): void {
		for (const src of this.loopSources) {
			try {
				src.stop();
			} catch {
				// already stopped
			}
			src.disconnect();
		}
		this.loopSources = [];
		this.layerGains.clear();
		this.master = null;
		this.grainBuffer = null;
		if (this.ctx) {
			void this.ctx.close();
			this.ctx = null;
		}
	}
}

/** the one ambient audio instance for the whole garden. */
export const ambientAudio = new AmbientAudio();
