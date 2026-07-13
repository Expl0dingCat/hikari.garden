<script lang="ts">
	interface Props {
		onrecorded: (blob: Blob, durationSec: number) => void;
		oncleared: () => void;
		locked?: boolean;
	}

	let { onrecorded, oncleared, locked = false }: Props = $props();

	const MAX_SECONDS = 180;
	const BAR_COUNT = 5;

	let phase = $state<'idle' | 'recording' | 'recorded' | 'denied'>('idle');
	let elapsed = $state(0);
	let levels = $state<number[]>(Array(BAR_COUNT).fill(0.15));
	let previewUrl = $state<string | null>(null);

	let recorder: MediaRecorder | null = null;
	let stream: MediaStream | null = null;
	let audioCtx: AudioContext | null = null;
	let analyser: AnalyserNode | null = null;
	let rafId = 0;
	let timerId: ReturnType<typeof setInterval> | null = null;
	let startedAt = 0;
	let chunks: Blob[] = [];
	let mimeType = '';
	let reducedMotion = false;

	const remaining = $derived(Math.max(0, MAX_SECONDS - elapsed));

	function pickMimeType(): string {
		if (typeof MediaRecorder === 'undefined') return '';
		const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
		for (const c of candidates) {
			if (MediaRecorder.isTypeSupported(c)) return c;
		}
		return '';
	}

	function formatTime(s: number): string {
		const m = Math.floor(s / 60);
		const sec = Math.floor(s % 60);
		return `${m}:${sec.toString().padStart(2, '0')}`;
	}

	function tickLevels() {
		if (!analyser) return;
		const data = new Uint8Array(analyser.frequencyBinCount);
		analyser.getByteFrequencyData(data);
		const chunkSize = Math.floor(data.length / BAR_COUNT);
		const next: number[] = [];
		for (let i = 0; i < BAR_COUNT; i++) {
			let sum = 0;
			for (let j = 0; j < chunkSize; j++) sum += data[i * chunkSize + j];
			next.push(Math.max(0.15, Math.min(1, sum / chunkSize / 160)));
		}
		levels = next;
		rafId = requestAnimationFrame(tickLevels);
	}

	async function startRecording() {
		if (locked) return;
		clearPreview();
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			phase = 'denied';
			return;
		}
		mimeType = pickMimeType();
		try {
			recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
		} catch {
			recorder = new MediaRecorder(stream);
			mimeType = recorder.mimeType || '';
		}
		chunks = [];
		recorder.ondataavailable = (e) => {
			if (e.data.size > 0) chunks.push(e.data);
		};
		recorder.onstop = () => {
			const blob = new Blob(chunks, { type: mimeType || recorder?.mimeType || 'audio/webm' });
			const duration = Math.min(MAX_SECONDS, Math.round((Date.now() - startedAt) / 1000));
			previewUrl = URL.createObjectURL(blob);
			phase = 'recorded';
			onrecorded(blob, duration);
			cleanupStream();
		};

		reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (!reducedMotion) {
			try {
				audioCtx = new AudioContext();
				const source = audioCtx.createMediaStreamSource(stream);
				analyser = audioCtx.createAnalyser();
				analyser.fftSize = 128;
				source.connect(analyser);
				rafId = requestAnimationFrame(tickLevels);
			} catch {
				analyser = null;
			}
		} else {
			levels = Array(BAR_COUNT).fill(0.5);
		}

		startedAt = Date.now();
		elapsed = 0;
		phase = 'recording';
		recorder.start();
		timerId = setInterval(() => {
			elapsed = Math.round((Date.now() - startedAt) / 1000);
			if (elapsed >= MAX_SECONDS) stopRecording();
		}, 250);
	}

	function stopRecording() {
		if (timerId) {
			clearInterval(timerId);
			timerId = null;
		}
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		if (recorder && recorder.state !== 'inactive') {
			recorder.stop();
		}
	}

	function cleanupStream() {
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		analyser = null;
		audioCtx?.close().catch(() => {});
		audioCtx = null;
		levels = Array(BAR_COUNT).fill(0.15);
	}

	function clearPreview() {
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
			previewUrl = null;
		}
	}

	function reRecord() {
		if (locked) return;
		clearPreview();
		oncleared();
		phase = 'idle';
	}

	function tryAgain() {
		phase = 'idle';
	}

	$effect(() => {
		return () => {
			if (timerId) clearInterval(timerId);
			if (rafId) cancelAnimationFrame(rafId);
			if (recorder && recorder.state !== 'inactive') recorder.stop();
			cleanupStream();
			clearPreview();
		};
	});
</script>

<div class="voice-note">
	{#if phase === 'idle'}
		<button class="record-btn" onclick={startRecording} disabled={locked}>
			<span class="rec-dot"></span>
			leave a little voice note
		</button>
	{:else if phase === 'recording'}
		<div class="recording-row">
			<div class="bars" aria-hidden="true">
				{#each levels as level}
					<span class="bar" style="height: {Math.round(level * 100)}%"></span>
				{/each}
			</div>
			<span class="time" class:ending={remaining <= 15}>
				{formatTime(elapsed)}
				<span class="time-max">/ {formatTime(MAX_SECONDS)}</span>
			</span>
			<button class="stop-btn" onclick={stopRecording} aria-label="stop recording">
				<span class="stop-square"></span>
				done
			</button>
		</div>
		{#if remaining <= 15}
			<p class="soft-hint">almost out of room... {remaining}s left</p>
		{/if}
	{:else if phase === 'recorded'}
		<div class="preview-row">
			{#if previewUrl}
				<audio controls src={previewUrl} class="preview-audio"></audio>
			{/if}
			{#if !locked}
				<button class="rerecord-btn" onclick={reRecord}>record again</button>
			{/if}
		</div>
	{:else if phase === 'denied'}
		<div class="denied">
			<p class="denied-text">the microphone stayed quiet — maybe permission was declined. it's okay, words work too.</p>
			<button class="rerecord-btn" onclick={tryAgain} disabled={locked}>try again</button>
		</div>
	{/if}
</div>

<style>
	.voice-note {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.record-btn {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 12px;
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		background: transparent;
		color: var(--ui-text-soft);
		font-family: inherit;
		font-size: 13px;
		cursor: var(--cursor-pointer, pointer);
		transition: border-color 0.2s, color 0.2s;
	}
	.record-btn:hover:not(:disabled) {
		border-color: var(--ui-input-focus);
		color: var(--ui-text);
	}
	.record-btn:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.rec-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #c98a8a;
		flex-shrink: 0;
	}

	.recording-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 12px;
		border: 1px solid var(--ui-input-focus);
		border-radius: 10px;
		background: var(--ui-input);
	}

	.bars {
		display: flex;
		align-items: flex-end;
		gap: 3px;
		height: 22px;
		flex-shrink: 0;
	}

	.bar {
		width: 4px;
		min-height: 3px;
		border-radius: 2px;
		background: var(--ui-accent);
		transition: height 0.12s ease;
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}

	.time {
		font-size: 12px;
		color: var(--ui-text-soft);
		font-variant-numeric: tabular-nums;
		flex: 1;
	}
	.time.ending {
		color: var(--ui-accent);
	}

	.time-max {
		color: var(--ui-text-muted);
	}

	.stop-btn {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border: none;
		border-radius: 8px;
		background: var(--ui-bar-bg, rgba(255, 255, 255, 0.08));
		color: var(--ui-text);
		font-family: inherit;
		font-size: 12px;
		cursor: var(--cursor-pointer, pointer);
		transition: background 0.2s;
	}
	.stop-btn:hover {
		background: var(--ui-cancel-hover);
	}

	.stop-square {
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: currentColor;
		flex-shrink: 0;
	}

	.soft-hint {
		margin: 0;
		font-size: 11px;
		color: var(--ui-text-muted);
	}

	.preview-row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.preview-audio {
		height: 36px;
		flex: 1;
		min-width: 180px;
		max-width: 100%;
	}

	.rerecord-btn {
		padding: 6px 12px;
		border: 1px solid var(--ui-input-border);
		border-radius: 8px;
		background: transparent;
		color: var(--ui-text-soft);
		font-family: inherit;
		font-size: 12px;
		cursor: var(--cursor-pointer, pointer);
		transition: border-color 0.2s, color 0.2s;
	}
	.rerecord-btn:hover:not(:disabled) {
		border-color: var(--ui-input-focus);
		color: var(--ui-text);
	}
	.rerecord-btn:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.denied {
		display: flex;
		flex-direction: column;
		gap: 8px;
		align-items: flex-start;
	}

	.denied-text {
		margin: 0;
		font-size: 12px;
		color: var(--ui-text-muted);
		line-height: 1.5;
	}
</style>
