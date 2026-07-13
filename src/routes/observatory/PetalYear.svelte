<script lang="ts">
	import { AXES } from './observatory.js';
	import type { PetalWeek } from './observatory.js';

	interface Props {
		weeks: PetalWeek[];
	}

	let { weeks }: Props = $props();

	const axisColor: Record<string, string> = Object.fromEntries(AXES.map((a) => [a.key, a.color]));

	// five petal positions around a 12x12 glyph
	const PETALS = [0, 1, 2, 3, 4].map((i) => {
		const a = ((i * 72 - 90) * Math.PI) / 180;
		return {
			x: +(6 + 3.1 * Math.cos(a)).toFixed(2),
			y: +(6 + 3.1 * Math.sin(a)).toFixed(2)
		};
	});
</script>

{#snippet glyph(color: string)}
	<svg class="glyph" viewBox="0 0 12 12" aria-hidden="true" style="color: {color}">
		{#each PETALS as p (p)}
			<circle cx={p.x} cy={p.y} r="2.4" fill="currentColor" opacity="0.85" />
		{/each}
		<circle cx="6" cy="6" r="1.8" fill="currentColor" />
	</svg>
{/snippet}

<div class="petal-year">
	<div class="scroll">
		<div class="months" aria-hidden="true">
			{#each weeks as week, wi (wi)}
				<span>{week.label ?? ''}</span>
			{/each}
		</div>
		<div class="grid">
			{#each weeks as week, wi (wi)}
				<div class="week">
					{#each week.days as day, di (di)}
						{#if day === null}
							<span class="pad"></span>
						{:else if day.axis === null}
							<span class="dot" title={day.title}></span>
						{:else}
							<span class="bloom" title={day.title}>
								{@render glyph(axisColor[day.axis])}
							</span>
						{/if}
					{/each}
				</div>
			{/each}
		</div>
	</div>

	<div class="legend">
		{#each AXES as axis (axis.key)}
			<span class="legend-item">
				{@render glyph(axis.color)}
				{axis.label}
			</span>
		{/each}
		<span class="legend-item">
			<span class="dot"></span>
			unplanted
		</span>
	</div>
</div>

<style>
	.scroll {
		overflow-x: auto;
		padding-bottom: 4px;
	}

	.months {
		display: flex;
		margin-bottom: 6px;
	}

	.months span {
		flex: 0 0 16px;
		width: 16px;
		font-size: 10px;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
		white-space: nowrap;
		overflow: visible;
	}

	.grid {
		display: flex;
		gap: 3px;
	}

	.week {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.pad,
	.dot,
	.bloom {
		width: 13px;
		height: 13px;
		display: block;
		position: relative;
	}

	.glyph {
		width: 13px;
		height: 13px;
		display: block;
	}

	.dot::after {
		content: '';
		position: absolute;
		inset: 5px;
		border-radius: 50%;
		background: var(--ui-text-muted);
		opacity: 0.55;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 16px;
		margin-top: 18px;
	}

	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		letter-spacing: 0.5px;
		color: var(--ui-text-soft);
	}

	.legend-item .dot {
		width: 13px;
		height: 13px;
	}
</style>
