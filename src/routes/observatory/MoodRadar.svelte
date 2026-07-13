<script lang="ts">
	import type { MoodVector } from '$lib/types.js';
	import { AXES } from './observatory.js';

	interface Props {
		overall: MoodVector;
		recent: MoodVector | null;
	}

	let { overall, recent }: Props = $props();

	const CX = 160;
	const CY = 130;
	const R = 90;
	const IDX = [0, 1, 2, 3, 4];
	const ANCHORS = ['middle', 'start', 'start', 'end', 'end'];
	const DY = [-8, 4, 12, 12, 4];

	function pt(i: number, v: number): [number, number] {
		const a = ((i * 72 - 90) * Math.PI) / 180;
		return [CX + Math.cos(a) * R * v, CY + Math.sin(a) * R * v];
	}

	function ringPoints(v: number): string {
		return IDX.map((i) => pt(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');
	}

	function moodPoints(m: MoodVector): string {
		return IDX.map((i) => {
			const v = Math.min(Math.max(m[AXES[i].key], 0), 1);
			return pt(i, v).map((n) => n.toFixed(1)).join(',');
		}).join(' ');
	}

	const rings = [0.25, 0.5, 0.75, 1].map(ringPoints);
	const labels = IDX.map((i) => {
		const [x, y] = pt(i, 1.2);
		return { text: AXES[i].label, x: x.toFixed(1), y: (y + DY[i]).toFixed(1), anchor: ANCHORS[i] };
	});

	let overallPoints = $derived(moodPoints(overall));
	let recentPoints = $derived(recent ? moodPoints(recent) : null);
	let overallDots = $derived(
		IDX.map((i) => {
			const v = Math.min(Math.max(overall[AXES[i].key], 0), 1);
			const [x, y] = pt(i, v);
			return { x: x.toFixed(1), y: y.toFixed(1) };
		})
	);
</script>

<svg
	viewBox="0 0 320 250"
	role="img"
	aria-label="pentagon radar of the five mood axes: joy, energy, tenderness, clarity, hope"
>
	{#each rings as points (points)}
		<polygon {points} fill="none" stroke="var(--ui-divider)" stroke-width="1" />
	{/each}
	{#each IDX as i (i)}
		<line
			x1={CX}
			y1={CY}
			x2={pt(i, 1)[0].toFixed(1)}
			y2={pt(i, 1)[1].toFixed(1)}
			stroke="var(--ui-divider)"
			stroke-width="1"
		/>
	{/each}

	<polygon
		points={overallPoints}
		fill="var(--ui-accent)"
		fill-opacity="0.16"
		stroke="var(--ui-accent)"
		stroke-width="1.5"
		stroke-linejoin="round"
	/>
	{#each overallDots as d (d)}
		<circle cx={d.x} cy={d.y} r="2.6" fill="var(--ui-accent)" />
	{/each}

	{#if recentPoints}
		<polygon
			points={recentPoints}
			fill="var(--ui-text-soft)"
			fill-opacity="0.08"
			stroke="var(--ui-text-soft)"
			stroke-width="1.2"
			stroke-dasharray="5 4"
			stroke-linejoin="round"
		/>
	{/if}

	{#each labels as l (l.text)}
		<text x={l.x} y={l.y} text-anchor={l.anchor} class="axis-label">{l.text}</text>
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 24rem;
		margin: 0 auto;
	}

	.axis-label {
		font-family: inherit;
		font-size: 12px;
		letter-spacing: 1px;
		fill: var(--ui-text-soft);
	}
</style>
