<script lang="ts">
	interface Props {
		onchange: (blob: Blob | null) => void;
		locked?: boolean;
	}

	let { onchange, locked = false }: Props = $props();

	type Tool = 'pen' | 'soft' | 'eraser';

	interface Stroke {
		tool: Tool;
		color: string;
		points: { x: number; y: number }[];
	}

	const WIDTH = 320;
	const HEIGHT = 200;
	const MAX_UNDO = 10;

	const inks = ['#45454f', '#7d92a8', '#8aa88a', '#c08a6a', '#9a7da8', '#c98a9a'];

	let tool = $state<Tool>('pen');
	let ink = $state(inks[0]);
	let strokes = $state<Stroke[]>([]);
	let hasAnything = $state(false);

	let canvasEl: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let baked: HTMLCanvasElement | null = null;
	let bakedCtx: CanvasRenderingContext2D | null = null;
	let current: Stroke | null = null;
	let drawing = false;
	let dpr = 1;
	let exportTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		dpr = window.devicePixelRatio || 1;
		canvasEl.width = WIDTH * dpr;
		canvasEl.height = HEIGHT * dpr;
		ctx = canvasEl.getContext('2d');
		baked = document.createElement('canvas');
		baked.width = WIDTH * dpr;
		baked.height = HEIGHT * dpr;
		bakedCtx = baked.getContext('2d');
		redraw();
		return () => {
			if (exportTimer) clearTimeout(exportTimer);
		};
	});

	function applyStroke(c: CanvasRenderingContext2D, stroke: Stroke) {
		if (stroke.points.length === 0) return;
		c.save();
		c.scale(dpr, dpr);
		c.lineCap = 'round';
		c.lineJoin = 'round';
		if (stroke.tool === 'eraser') {
			c.globalCompositeOperation = 'destination-out';
			c.strokeStyle = 'rgba(0,0,0,1)';
			c.lineWidth = 16;
		} else if (stroke.tool === 'soft') {
			c.globalAlpha = 0.25;
			c.strokeStyle = stroke.color;
			c.lineWidth = 12;
		} else {
			c.strokeStyle = stroke.color;
			c.lineWidth = 2.5;
		}
		c.beginPath();
		const pts = stroke.points;
		c.moveTo(pts[0].x, pts[0].y);
		if (pts.length === 1) {
			c.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
		} else {
			for (let i = 1; i < pts.length; i++) {
				c.lineTo(pts[i].x, pts[i].y);
			}
		}
		c.stroke();
		c.restore();
	}

	function redraw() {
		if (!ctx) return;
		ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
		if (baked) ctx.drawImage(baked, 0, 0);
		for (const s of strokes) applyStroke(ctx, s);
	}

	function pointFromEvent(e: PointerEvent) {
		const rect = canvasEl.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) / rect.width) * WIDTH,
			y: ((e.clientY - rect.top) / rect.height) * HEIGHT
		};
	}

	function handleDown(e: PointerEvent) {
		if (locked) return;
		e.preventDefault();
		canvasEl.setPointerCapture(e.pointerId);
		drawing = true;
		current = { tool, color: ink, points: [pointFromEvent(e)] };
		redraw();
		if (current) applyStroke(ctx!, current);
	}

	function handleMove(e: PointerEvent) {
		if (!drawing || !current) return;
		e.preventDefault();
		current.points.push(pointFromEvent(e));
		redraw();
		applyStroke(ctx!, current);
	}

	function handleUp(e: PointerEvent) {
		if (!drawing || !current) return;
		e.preventDefault();
		drawing = false;
		strokes = [...strokes, current];
		current = null;
		// bake oldest strokes beyond the undo window into the base layer
		while (strokes.length > MAX_UNDO) {
			const oldest = strokes[0];
			if (bakedCtx) applyStroke(bakedCtx, oldest);
			strokes = strokes.slice(1);
		}
		hasAnything = true;
		redraw();
		scheduleExport();
	}

	function scheduleExport() {
		if (exportTimer) clearTimeout(exportTimer);
		exportTimer = setTimeout(() => {
			exportTimer = null;
			canvasEl.toBlob((blob) => {
				onchange(blob);
			}, 'image/png');
		}, 400);
	}

	function undo() {
		if (locked || strokes.length === 0) return;
		strokes = strokes.slice(0, -1);
		hasAnything = strokes.length > 0 || bakedHasContent();
		redraw();
		if (hasAnything) {
			scheduleExport();
		} else {
			if (exportTimer) clearTimeout(exportTimer);
			exportTimer = null;
			onchange(null);
		}
	}

	function bakedHasContent(): boolean {
		if (!bakedCtx || !baked) return false;
		const data = bakedCtx.getImageData(0, 0, baked.width, baked.height).data;
		for (let i = 3; i < data.length; i += 4) {
			if (data[i] !== 0) return true;
		}
		return false;
	}

	function clear() {
		if (locked) return;
		strokes = [];
		hasAnything = false;
		if (bakedCtx && baked) bakedCtx.clearRect(0, 0, baked.width, baked.height);
		redraw();
		if (exportTimer) clearTimeout(exportTimer);
		exportTimer = null;
		onchange(null);
	}
</script>

<div class="doodle-pad">
	<canvas
		bind:this={canvasEl}
		class="pad"
		class:locked
		style="width: {WIDTH}px; height: {HEIGHT}px;"
		onpointerdown={handleDown}
		onpointermove={handleMove}
		onpointerup={handleUp}
		onpointercancel={handleUp}
		aria-label="doodle pad"
	></canvas>

	<div class="toolbar">
		<div class="tools" role="group" aria-label="drawing tools">
			<button
				class="tool-btn"
				class:active={tool === 'pen'}
				onclick={() => (tool = 'pen')}
				disabled={locked}
				aria-pressed={tool === 'pen'}
			>pen</button>
			<button
				class="tool-btn"
				class:active={tool === 'soft'}
				onclick={() => (tool = 'soft')}
				disabled={locked}
				aria-pressed={tool === 'soft'}
			>soft</button>
			<button
				class="tool-btn"
				class:active={tool === 'eraser'}
				onclick={() => (tool = 'eraser')}
				disabled={locked}
				aria-pressed={tool === 'eraser'}
			>eraser</button>
		</div>

		<div class="swatches" role="group" aria-label="ink colors">
			{#each inks as c}
				<button
					class="swatch"
					class:active={ink === c && tool !== 'eraser'}
					style="background: {c}"
					onclick={() => {
						ink = c;
						if (tool === 'eraser') tool = 'pen';
					}}
					disabled={locked}
					aria-label="ink color {c}"
					aria-pressed={ink === c && tool !== 'eraser'}
				></button>
			{/each}
		</div>

		<div class="edits">
			<button class="edit-btn" onclick={undo} disabled={locked || strokes.length === 0}>undo</button>
			<button class="edit-btn" onclick={clear} disabled={locked || !hasAnything}>clear</button>
		</div>
	</div>
</div>

<style>
	.doodle-pad {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.pad {
		max-width: 100%;
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		background: var(--ui-input);
		touch-action: none;
		cursor: crosshair;
	}
	.pad.locked {
		pointer-events: none;
		opacity: 0.6;
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}

	.tools {
		display: flex;
		gap: 4px;
	}

	.tool-btn {
		padding: 4px 10px;
		border: 1px solid var(--ui-input-border);
		border-radius: 8px;
		background: transparent;
		color: var(--ui-text-muted);
		font-family: inherit;
		font-size: 11px;
		cursor: var(--cursor-pointer, pointer);
		transition: border-color 0.2s, color 0.2s, background 0.2s;
	}
	.tool-btn:hover:not(:disabled) {
		color: var(--ui-text);
	}
	.tool-btn.active {
		border-color: var(--ui-input-focus);
		color: var(--ui-text);
		background: var(--ui-bar-bg, rgba(255, 255, 255, 0.06));
	}
	.tool-btn:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.swatches {
		display: flex;
		gap: 6px;
	}

	.swatch {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		border: 2px solid transparent;
		cursor: var(--cursor-pointer, pointer);
		padding: 0;
		transition: transform 0.15s, border-color 0.15s;
	}
	.swatch:hover:not(:disabled) {
		transform: scale(1.15);
	}
	.swatch.active {
		border-color: var(--ui-text);
	}
	.swatch:disabled {
		opacity: 0.5;
		cursor: default;
	}

	@media (prefers-reduced-motion: reduce) {
		.swatch {
			transition: none;
		}
		.swatch:hover:not(:disabled) {
			transform: none;
		}
	}

	.edits {
		display: flex;
		gap: 4px;
		margin-left: auto;
	}

	.edit-btn {
		padding: 4px 10px;
		border: none;
		border-radius: 8px;
		background: transparent;
		color: var(--ui-text-muted);
		font-family: inherit;
		font-size: 11px;
		cursor: var(--cursor-pointer, pointer);
		transition: color 0.2s, background 0.2s;
	}
	.edit-btn:hover:not(:disabled) {
		color: var(--ui-text);
		background: var(--ui-cancel-hover);
	}
	.edit-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}
</style>
