<script lang="ts">
	import { env } from '$env/dynamic/public';

	const ownerName = env.PUBLIC_OWNER_NAME || 'hikari';
	const isOriginal = env.PUBLIC_ORIGINAL === 'true';
</script>

<svelte:head>
	<title>about · hikari.garden</title>
	<meta name="description" content="what this place is, and how the flowers grow." />
</svelte:head>

<div class="about-scroll">
	<main class="about">
		<h1>about this place</h1>

		<section>
			<p class="soul">write something. anything. a flower grows.</p>
			<p>
				this is {ownerName}'s garden — a journal where every entry becomes a flower.
				soft things, kept carefully. no feeds, no likes, no metrics. just days,
				remembered one bloom at a time.
			</p>
		</section>

		<section>
			<h2>how the flowers grow</h2>
			<p>
				each flower is grown from the mood of its day. the joy or the fog, the
				restlessness, the quiet ache of a tuesday — five gentle sliders bend its
				petals, tint its colors, decide how tall it stands. a little seed of
				randomness makes sure no two are ever the same, even on days that felt
				identical.
			</p>
			<p>
				the garden keeps time, too. morning light gives way to afternoon, bleeds
				into dusk, settles into night. if it's raining where the gardener is, it
				rains here. snow, if it's snowing.
			</p>
		</section>

		<section>
			<h2>hidden things</h2>
			<p>
				there are secrets tucked between the stems. some answer to old codes, some
				to a little persistence, some only to patience — and one keeps very
				particular hours. wander, linger, come back late. the garden notices.
			</p>
		</section>

		<section class="colophon">
			<h2>colophon</h2>
			<p>
				grown with <a href="https://svelte.dev" rel="noopener">sveltekit</a> and
				<a href="https://pixijs.com" rel="noopener">pixijs</a> for the living canvas,
				<a href="https://sqlite.org" rel="noopener">sqlite</a> for memory,
				<a href="https://open-meteo.com" rel="noopener">open-meteo</a> for the weather,
				and <a href="https://developer.spotify.com" rel="noopener">spotify</a> for the songs.
				everything runs on one small server.
			</p>
			{#if isOriginal}
				<p>
					the seeds are free —
					<a href="https://github.com/Expl0dingCat/hikari.garden" rel="noopener">
						grow your own garden
					</a>.
				</p>
			{/if}
		</section>

		<p class="back"><a href="/">← back to the garden</a></p>
	</main>
</div>

<style>
	.about-scroll {
		position: fixed;
		inset: 0;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
	}

	.about {
		max-width: 46rem;
		margin: 0 auto;
		padding: 72px 24px 96px;
		color: var(--ui-text, #555);
	}

	h1 {
		font-size: 28px;
		font-weight: 400;
		letter-spacing: 2px;
		color: var(--overlay-text, rgba(80, 80, 80, 0.8));
		text-shadow: var(--overlay-text-shadow, none);
		margin-bottom: 40px;
	}

	h2 {
		font-size: 16px;
		font-weight: 400;
		letter-spacing: 2px;
		color: var(--ui-text-soft, #888);
		margin-bottom: 12px;
	}

	section {
		margin-bottom: 40px;
		padding: 24px 28px;
		border-radius: 16px;
		background: var(--ui-card, rgba(255, 255, 255, 0.85));
		border: 1px solid var(--ui-card-border, rgba(120, 120, 120, 0.12));
		box-shadow: var(--ui-shadow, 0 10px 30px rgba(0, 0, 0, 0.08));
	}

	p {
		font-family: 'Mona Sans', sans-serif;
		font-size: 15px;
		line-height: 1.75;
		letter-spacing: 0.2px;
	}

	p + p {
		margin-top: 14px;
	}

	.soul {
		font-family: 'Darumadrop One', cursive;
		font-size: 20px;
		letter-spacing: 2px;
		color: var(--ui-accent, #50a8a0);
		margin-bottom: 14px;
	}

	a {
		color: var(--ui-accent, #50a8a0);
		text-decoration: none;
		border-bottom: 1px solid var(--ui-divider, rgba(120, 120, 120, 0.2));
		transition: color 0.15s ease, border-color 0.15s ease;
	}

	a:hover {
		color: var(--ui-accent-hover, #60b8b0);
		border-color: var(--ui-accent-hover, #60b8b0);
	}

	a:focus-visible {
		outline: 2px solid var(--ui-accent, #50a8a0);
		outline-offset: 2px;
		border-radius: 2px;
	}

	.back {
		font-family: 'Darumadrop One', cursive;
		font-size: 14px;
		letter-spacing: 1px;
	}

	.back a {
		border-bottom: none;
		color: var(--ui-text-soft, #888);
	}

	.back a:hover {
		color: var(--ui-text, #555);
	}

	@media (max-width: 600px) {
		.about {
			padding: 48px 16px 96px;
		}

		section {
			padding: 20px;
		}
	}
</style>
