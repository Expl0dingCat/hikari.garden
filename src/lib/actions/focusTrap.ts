/* focusTrap — svelte action.
 * Traps Tab focus within the node while mounted and
 * returns focus to the previously focused element on destroy. */

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusTrap(node: HTMLElement) {
	const previouslyFocused = document.activeElement as HTMLElement | null;

	function focusables(): HTMLElement[] {
		return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
			(el) => el.offsetParent !== null || el === document.activeElement
		);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key !== 'Tab') return;
		const items = focusables();
		if (items.length === 0) {
			e.preventDefault();
			return;
		}
		const first = items[0];
		const last = items[items.length - 1];
		const active = document.activeElement;

		if (e.shiftKey) {
			if (active === first || !node.contains(active)) {
				e.preventDefault();
				last.focus();
			}
		} else if (active === last || !node.contains(active)) {
			e.preventDefault();
			first.focus();
		}
	}

	// move focus inside if nothing within the node is focused yet
	// (autofocus inputs win because they focus before this microtask runs)
	queueMicrotask(() => {
		if (!node.contains(document.activeElement)) {
			const items = focusables();
			if (items.length > 0) items[0].focus();
			else node.focus();
		}
	});

	node.addEventListener('keydown', handleKeydown);

	return {
		destroy() {
			node.removeEventListener('keydown', handleKeydown);
			previouslyFocused?.focus?.();
		}
	};
}
