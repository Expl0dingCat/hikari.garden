<script lang="ts">
	import Dialog from '$lib/components/ui/Dialog.svelte';
	import Field from '$lib/components/ui/Field.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { isAdmin, userRole } from '$lib/stores/garden.js';

	interface Props {
		onclose: () => void;
	}

	let { onclose }: Props = $props();

	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	async function handleLogin() {
		if (!password || loading) return;
		loading = true;
		error = '';

		try {
			const res = await fetch('/api/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ password })
			});

			if (res.ok) {
				const data = await res.json().catch(() => null);
				// companion sessions are not admin — keep owner-only UI hidden,
				// but companions still get the planting UI via userRole
				const role = data?.role === 'owner' || data?.role === 'companion' ? data.role : null;
				isAdmin.set(role === 'owner');
				userRole.set(role);
				onclose();
			} else {
				error = 'Invalid password';
				password = '';
			}
		} catch {
			error = 'Connection error';
		} finally {
			loading = false;
		}
	}
</script>

<Dialog open={true} {onclose} label="enter the garden" size="sm">
	<div class="login-body">
		<h2>enter the garden?</h2>
		<form onsubmit={(e) => { e.preventDefault(); handleLogin(); }}>
			<Field label="key">
				<!-- svelte-ignore a11y_autofocus -->
				<input
					type="password"
					bind:value={password}
					placeholder="key"
					class="password-input"
					autofocus
				/>
			</Field>
			{#if error}
				<div class="error">{error}</div>
			{/if}
			<Button variant="primary" type="submit" disabled={loading}>
				{loading ? '...' : 'unlock'}
			</Button>
		</form>
	</div>
</Dialog>

<style>
	.login-body {
		text-align: center;
	}

	h2 {
		font-weight: 400;
		font-size: 18px;
		margin: 0 0 24px;
		letter-spacing: 1.5px;
		color: var(--ui-text-soft);
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	/* keep the original centered, label-less look */
	form :global(.field-label) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	.password-input {
		font-family: inherit;
		font-size: 14px;
		padding: 12px 16px;
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		background: var(--ui-input);
		color: var(--ui-text);
		text-align: center;
		outline: none;
		transition: border-color 0.2s;
		width: 100%;
	}
	.password-input:focus {
		border-color: var(--ui-input-focus);
	}
	.password-input::placeholder {
		color: var(--ui-text-muted);
	}

	.error {
		color: #e05050;
		font-size: 12px;
	}
</style>
