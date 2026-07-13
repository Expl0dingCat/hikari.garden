<script lang="ts">
	import type { PageData } from './$types.js';
	import type { Collection } from '$lib/types.js';
	import type { SlimEntry } from './+page.server.js';
	import FlowerPreview from '$lib/components/FlowerPreview.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Dialog from '$lib/components/ui/Dialog.svelte';
	import Field from '$lib/components/ui/Field.svelte';
	import { toast } from '$lib/stores/toast.js';

	let { data }: { data: PageData } = $props();

	// local reactive copy so owner actions can update optimistically
	// svelte-ignore state_referenced_locally
	let collections = $state<Collection[]>(
		data.collections.map((c) => ({ ...c, entryIds: [...c.entryIds] }))
	);

	const entriesById = $derived(new Map(data.entries.map((e) => [e.id, e])));

	function shelfFlowers(col: Collection): SlimEntry[] {
		return col.entryIds
			.map((id) => entriesById.get(id))
			.filter((e): e is SlimEntry => e !== undefined);
	}

	function formatDate(date: string): string {
		return new Date(date + 'T00:00:00')
			.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
			.toLowerCase();
	}

	// ---- owner state ----
	let createOpen = $state(false);
	let createName = $state('');
	let createDesc = $state('');
	let createBusy = $state(false);

	let editId = $state<string | null>(null);
	let editName = $state('');
	let editDesc = $state('');

	let deleteId = $state<string | null>(null);
	const deleteTarget = $derived(collections.find((c) => c.id === deleteId));

	let pickerId = $state<string | null>(null);
	let pickerQuery = $state('');
	const pickerTarget = $derived(collections.find((c) => c.id === pickerId));
	const pickerResults = $derived.by(() => {
		const q = pickerQuery.trim().toLowerCase();
		if (!q) return data.entries;
		return data.entries.filter(
			(e) =>
				e.title.toLowerCase().includes(q) ||
				e.flowerName.toLowerCase().includes(q) ||
				e.date.includes(q)
		);
	});

	async function submitCreate() {
		const name = createName.trim();
		if (!name || createBusy) return;
		createBusy = true;
		try {
			const res = await fetch('/api/collections', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					name,
					description: createDesc.trim() || undefined
				})
			});
			if (!res.ok) throw new Error('failed');
			const col = (await res.json()) as Collection;
			collections.push({ ...col, entryIds: col.entryIds ?? [] });
			createOpen = false;
			createName = '';
			createDesc = '';
			toast('a new shelf, ready for flowers');
		} catch {
			toast('the shelf would not settle — try again', 'warn');
		} finally {
			createBusy = false;
		}
	}

	function openEdit(col: Collection) {
		editId = col.id;
		editName = col.name;
		editDesc = col.description ?? '';
	}

	async function submitEdit() {
		const col = collections.find((c) => c.id === editId);
		const name = editName.trim();
		if (!col || !name) return;
		const prev = { name: col.name, description: col.description };
		const description = editDesc.trim();
		col.name = name;
		col.description = description || undefined;
		editId = null;
		try {
			const res = await fetch(`/api/collections/${col.id}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name, description: description || null })
			});
			if (!res.ok) throw new Error('failed');
		} catch {
			col.name = prev.name;
			col.description = prev.description;
			toast('the change slipped away — try again', 'warn');
		}
	}

	async function submitDelete() {
		const idx = collections.findIndex((c) => c.id === deleteId);
		if (idx < 0) return;
		const [removed] = collections.splice(idx, 1);
		deleteId = null;
		try {
			const res = await fetch(`/api/collections/${removed.id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error('failed');
			toast('the shelf drifted away');
		} catch {
			collections.splice(idx, 0, removed);
			toast('it would not let go — try again', 'warn');
		}
	}

	async function toggleEntry(col: Collection, entryId: string) {
		const had = col.entryIds.includes(entryId);
		const action = had ? 'remove' : 'add';
		if (had) {
			col.entryIds = col.entryIds.filter((id) => id !== entryId);
		} else {
			col.entryIds = [...col.entryIds, entryId];
		}
		try {
			const res = await fetch(`/api/collections/${col.id}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ action, entryId })
			});
			if (!res.ok) throw new Error('failed');
		} catch {
			if (had) {
				col.entryIds = [...col.entryIds, entryId];
			} else {
				col.entryIds = col.entryIds.filter((id) => id !== entryId);
			}
			toast('that flower stayed put — try again', 'warn');
		}
	}
</script>

<svelte:head>
	<title>the greenhouse · hikari.garden</title>
	<meta name="description" content="pressed flowers, kept close" />
</svelte:head>

<main class="greenhouse">
	<header class="page-header">
		<a class="back-link" href="/">← back to the garden</a>
		<h1>the greenhouse</h1>
		<p class="subtitle">where the dearest flowers are pressed and kept</p>
	</header>

	<section class="kept-close" aria-labelledby="kept-close-heading">
		<h2 id="kept-close-heading">kept close</h2>
		{#if data.starred.length === 0}
			<p class="empty">nothing kept close yet — star a flower and it will rest here</p>
		{:else}
			<div class="starred-grid">
				{#each data.starred as entry (entry.id)}
					<a class="pressed-card" href={'/?flower=' + entry.id}>
						<div class="thumb thumb-lg">
							<FlowerPreview mood={entry.mood} flowerSeed={entry.flowerSeed} />
						</div>
						<div class="card-title">{entry.title}</div>
						<div class="card-date">{formatDate(entry.date)}</div>
					</a>
				{/each}
			</div>
		{/if}
	</section>

	<section class="shelves" aria-labelledby="collections-heading">
		<div class="section-row">
			<h2 id="collections-heading">collections</h2>
			{#if data.isAdmin}
				<Button size="sm" onclick={() => (createOpen = true)}>new shelf</Button>
			{/if}
		</div>

		{#if collections.length === 0}
			<p class="empty">no shelves yet — the glass waits patiently</p>
		{/if}

		{#each collections as col (col.id)}
			<div class="shelf">
				<div class="shelf-head">
					<div class="shelf-titles">
						<h3>{col.name}</h3>
						{#if col.description}
							<p class="shelf-desc">{col.description}</p>
						{/if}
					</div>
					{#if data.isAdmin}
						<div class="shelf-tools">
							<Button size="sm" variant="ghost" onclick={() => openEdit(col)}>edit</Button>
							<Button
								size="sm"
								variant="ghost"
								onclick={() => {
									pickerId = col.id;
									pickerQuery = '';
								}}
							>
								flowers
							</Button>
							<Button size="sm" variant="ghost" onclick={() => (deleteId = col.id)}>
								let go
							</Button>
						</div>
					{/if}
				</div>

				{#if shelfFlowers(col).length === 0}
					<p class="empty shelf-empty">nothing planted here yet</p>
				{:else}
					<div class="shelf-row">
						{#each shelfFlowers(col) as entry (entry.id)}
							<a class="shelf-card" href={'/?flower=' + entry.id}>
								<div class="thumb thumb-sm">
									<FlowerPreview mood={entry.mood} flowerSeed={entry.flowerSeed} />
								</div>
								<div class="card-title">{entry.title}</div>
							</a>
						{/each}
					</div>
				{/if}
			</div>
		{/each}
	</section>
</main>

{#if data.isAdmin}
	<Dialog
		open={createOpen}
		onclose={() => (createOpen = false)}
		label="new collection"
	>
		<h2 class="dialog-heading">a new shelf</h2>
		<div class="dialog-fields">
			<Field label="name">
				<input class="input" bind:value={createName} maxlength="60" placeholder="quiet mornings" />
			</Field>
			<Field label="description" hint="optional — a few soft words">
				<input class="input" bind:value={createDesc} maxlength="300" />
			</Field>
		</div>
		{#snippet footer()}
			<Button variant="ghost" onclick={() => (createOpen = false)}>never mind</Button>
			<Button variant="primary" disabled={!createName.trim() || createBusy} onclick={submitCreate}>
				place it
			</Button>
		{/snippet}
	</Dialog>

	<Dialog open={editId !== null} onclose={() => (editId = null)} label="edit collection">
		<h2 class="dialog-heading">tend this shelf</h2>
		<div class="dialog-fields">
			<Field label="name">
				<input class="input" bind:value={editName} maxlength="60" />
			</Field>
			<Field label="description" hint="optional — a few soft words">
				<input class="input" bind:value={editDesc} maxlength="300" />
			</Field>
		</div>
		{#snippet footer()}
			<Button variant="ghost" onclick={() => (editId = null)}>never mind</Button>
			<Button variant="primary" disabled={!editName.trim()} onclick={submitEdit}>keep</Button>
		{/snippet}
	</Dialog>

	<Dialog open={deleteId !== null} onclose={() => (deleteId = null)} label="delete collection" size="sm">
		<h2 class="dialog-heading">let this shelf go?</h2>
		<p class="dialog-note">
			{deleteTarget?.name ?? ''} will be gone, but its flowers stay safe in the garden.
		</p>
		{#snippet footer()}
			<Button variant="ghost" onclick={() => (deleteId = null)}>keep it</Button>
			<Button variant="primary" onclick={submitDelete}>let it go</Button>
		{/snippet}
	</Dialog>

	<Dialog open={pickerId !== null} onclose={() => (pickerId = null)} label="choose flowers" size="lg">
		<h2 class="dialog-heading">flowers for {pickerTarget?.name ?? 'this shelf'}</h2>
		<input
			class="input picker-search"
			type="search"
			placeholder="search by title, flower, or date…"
			bind:value={pickerQuery}
		/>
		<ul class="picker-list">
			{#each pickerResults as entry (entry.id)}
				<li>
					<label class="picker-row">
						<input
							type="checkbox"
							checked={pickerTarget?.entryIds.includes(entry.id) ?? false}
							onchange={() => pickerTarget && toggleEntry(pickerTarget, entry.id)}
						/>
						<span class="picker-title">{entry.title}</span>
						<span class="picker-meta">{entry.flowerName} · {formatDate(entry.date)}</span>
					</label>
				</li>
			{:else}
				<li class="empty picker-empty">no flowers match that</li>
			{/each}
		</ul>
		{#snippet footer()}
			<Button variant="soft" onclick={() => (pickerId = null)}>done</Button>
		{/snippet}
	</Dialog>
{/if}

<style>
	.greenhouse {
		max-width: 960px;
		margin: 0 auto;
		padding: 48px 24px 96px;
		color: var(--ui-text);
	}

	.page-header {
		margin-bottom: 48px;
	}

	.back-link {
		display: inline-block;
		font-size: 13px;
		letter-spacing: 0.5px;
		color: var(--ui-text-soft);
		text-decoration: none;
		margin-bottom: 20px;
		transition: color 0.2s;
	}
	.back-link:hover {
		color: var(--ui-text);
	}

	h1 {
		font-size: 32px;
		font-weight: 300;
		letter-spacing: 2px;
		margin: 0 0 8px;
	}

	.subtitle {
		font-size: 14px;
		color: var(--ui-text-soft);
		letter-spacing: 0.5px;
		margin: 0;
	}

	h2 {
		font-size: 18px;
		font-weight: 300;
		letter-spacing: 1.5px;
		color: var(--ui-text-soft);
		margin: 0 0 20px;
	}

	.section-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
	}

	.kept-close {
		margin-bottom: 64px;
	}

	.starred-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 20px;
	}

	.pressed-card,
	.shelf-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: 18px 12px 14px;
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 16px;
		box-shadow: var(--ui-shadow);
		text-decoration: none;
		color: var(--ui-text);
		transition: transform 0.25s, border-color 0.25s;
	}
	.pressed-card:hover,
	.shelf-card:hover {
		transform: translateY(-3px);
		border-color: var(--ui-input-focus);
	}

	.thumb :global(canvas) {
		image-rendering: pixelated;
	}
	.thumb :global(.name) {
		display: none;
	}
	.thumb-lg :global(canvas) {
		width: 110px;
		height: 110px;
	}
	.thumb-sm :global(canvas) {
		width: 72px;
		height: 72px;
	}

	.card-title {
		font-size: 13px;
		letter-spacing: 0.5px;
		text-align: center;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.card-date {
		font-size: 11px;
		color: var(--ui-text-muted);
		letter-spacing: 0.5px;
	}

	.shelf {
		margin-bottom: 40px;
		padding: 24px;
		background: var(--ui-bar-bg);
		border: 1px solid var(--ui-divider);
		border-radius: 20px;
	}

	.shelf-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 16px;
	}

	h3 {
		font-size: 16px;
		font-weight: 400;
		letter-spacing: 1px;
		margin: 0 0 4px;
	}

	.shelf-desc {
		font-size: 13px;
		color: var(--ui-text-soft);
		letter-spacing: 0.3px;
		margin: 0;
	}

	.shelf-tools {
		display: flex;
		gap: 4px;
		flex-shrink: 0;
	}

	.shelf-row {
		display: flex;
		gap: 14px;
		overflow-x: auto;
		padding: 4px 2px 10px;
		scrollbar-width: thin;
	}

	.shelf-card {
		flex: 0 0 auto;
		width: 120px;
		padding: 14px 10px 12px;
	}

	.empty {
		font-size: 13px;
		color: var(--ui-text-muted);
		letter-spacing: 0.5px;
		font-style: italic;
	}

	.shelf-empty {
		margin: 8px 0 4px;
	}

	/* dialog innards */
	.dialog-heading {
		font-size: 17px;
		font-weight: 300;
		letter-spacing: 1.5px;
		color: var(--ui-text);
		margin: 0 0 20px;
	}

	.dialog-note {
		font-size: 13px;
		color: var(--ui-text-soft);
		letter-spacing: 0.3px;
		margin: 0;
	}

	.dialog-fields {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.input {
		font-family: inherit;
		font-size: 14px;
		padding: 10px 14px;
		background: var(--ui-input);
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		color: var(--ui-text);
		outline: none;
		transition: border-color 0.2s;
		width: 100%;
		box-sizing: border-box;
	}
	.input:focus {
		border-color: var(--ui-input-focus);
	}

	.picker-search {
		margin-bottom: 14px;
	}

	.picker-list {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 320px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.picker-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 10px;
		font-size: 13px;
		transition: background 0.15s;
	}
	.picker-row:hover {
		background: var(--ui-input);
	}

	.picker-row input[type='checkbox'] {
		accent-color: var(--ui-accent);
		width: 15px;
		height: 15px;
		flex-shrink: 0;
	}

	.picker-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.picker-meta {
		margin-left: auto;
		flex-shrink: 0;
		font-size: 11px;
		color: var(--ui-text-muted);
		letter-spacing: 0.3px;
	}

	.picker-empty {
		padding: 12px 10px;
	}

	@media (max-width: 600px) {
		.greenhouse {
			padding: 32px 16px 72px;
		}
		.starred-grid {
			grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
			gap: 14px;
		}
		.shelf {
			padding: 16px;
		}
		.shelf-head {
			flex-direction: column;
		}
		.picker-meta {
			display: none;
		}
	}
</style>
