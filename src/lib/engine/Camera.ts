export interface CameraBounds {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
}

export class Camera {
	x = 0;
	y = 0;
	zoom = 1;
	targetX = 0;
	targetY = 0;
	targetZoom = 1;

	private isDragging = false;
	private didDrag = false;
	userInteracted = false;
	private lastPointerX = 0;
	private lastPointerY = 0;
	private smoothing = 0.12;
	private dragThreshold = 5; // pixels before considered a drag

	// Pinch state (two-finger zoom + pan)
	private activePointers = new Map<number, { x: number; y: number }>();
	private lastPinchDist = 0;
	private lastPinchCX = 0;
	private lastPinchCY = 0;
	private isPinching = false;

	// Inertia state
	private velX = 0;
	private velY = 0;
	private inertiaX = 0;
	private inertiaY = 0;
	private lastMoveTime = 0;
	private inertiaDecay = 0.9;

	// Optional world bounds (soft elastic clamp)
	private bounds: CameraBounds | null = null;

	minZoom = 0.3;
	maxZoom = 3;

	private getCursor: ((type: 'default' | 'grabbing') => string) | null = null;

	constructor(
		private canvas: HTMLCanvasElement,
		private onUpdate: () => void
	) {
		this.bindEvents();
	}

	setCursorProvider(fn: (type: 'default' | 'grabbing') => string) {
		this.getCursor = fn;
	}

	// Track whether the last interaction was a drag (used by GardenEngine)
	wasDrag(): boolean {
		return this.didDrag;
	}

	// Optional world bounds; pass null to remove. The view is softly pulled
	// back when its center drifts more than half a screen beyond the bounds.
	setBounds(bounds: CameraBounds | null) {
		this.bounds = bounds;
	}

	private bindEvents() {
		this.canvas.addEventListener('pointerdown', this.onPointerDown);
		this.canvas.addEventListener('pointermove', this.onPointerMove);
		this.canvas.addEventListener('pointerup', this.onPointerUp);
		this.canvas.addEventListener('pointerleave', this.onPointerUp);
		this.canvas.addEventListener('pointercancel', this.onPointerUp);
		this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
		window.addEventListener('keydown', this.onKeyDown);
		this.canvas.style.touchAction = 'none';
	}

	private onPointerDown = (e: PointerEvent) => {
		this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

		// Any new touch cancels inertia
		this.inertiaX = 0;
		this.inertiaY = 0;

		if (this.activePointers.size === 2) {
			// Start pinch
			this.isPinching = true;
			this.isDragging = false;
			this.lastPinchDist = this.getPinchDist();
			const c = this.getPinchCentroid();
			this.lastPinchCX = c.x;
			this.lastPinchCY = c.y;
			return;
		}

		this.isDragging = true;
		this.didDrag = false;
		this.velX = 0;
		this.velY = 0;
		this.lastMoveTime = performance.now();
		this.lastPointerX = e.clientX;
		this.lastPointerY = e.clientY;
	};

	private onPointerMove = (e: PointerEvent) => {
		this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

		if (this.isPinching && this.activePointers.size === 2) {
			const dist = this.getPinchDist();
			const c = this.getPinchCentroid();

			// Two-finger pan: follow centroid movement
			const dcx = c.x - this.lastPinchCX;
			const dcy = c.y - this.lastPinchCY;
			this.targetX += dcx / this.zoom;
			this.targetY += dcy / this.zoom;

			// Pinch zoom centered on the centroid
			if (this.lastPinchDist > 0) {
				const scale = dist / this.lastPinchDist;
				const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom * scale));
				this.zoomAtPoint(newZoom, c.x, c.y);
			}
			this.userInteracted = true;

			this.lastPinchDist = dist;
			this.lastPinchCX = c.x;
			this.lastPinchCY = c.y;
			return;
		}

		if (!this.isDragging) return;
		const dx = e.clientX - this.lastPointerX;
		const dy = e.clientY - this.lastPointerY;

		if (!this.didDrag && Math.abs(dx) + Math.abs(dy) > this.dragThreshold) {
			this.didDrag = true;
			this.canvas.style.cursor = this.getCursor?.('grabbing') ?? 'grabbing';
		}

		if (this.didDrag) {
			this.targetX += dx / this.zoom;
			this.targetY += dy / this.zoom;
			this.userInteracted = true;

			// Track velocity (world units per ~frame) for release inertia
			const now = performance.now();
			const dt = Math.max(1, now - this.lastMoveTime);
			const frameScale = 16.67 / dt;
			this.velX = this.velX * 0.7 + (dx / this.zoom) * frameScale * 0.3;
			this.velY = this.velY * 0.7 + (dy / this.zoom) * frameScale * 0.3;
			this.lastMoveTime = now;
		}

		this.lastPointerX = e.clientX;
		this.lastPointerY = e.clientY;
	};

	private onPointerUp = (e: PointerEvent) => {
		this.activePointers.delete(e.pointerId);

		if (this.activePointers.size < 2) {
			this.isPinching = false;
			this.lastPinchDist = 0;
		}

		if (this.activePointers.size === 0) {
			if (this.isDragging && this.didDrag) {
				// Gentle inertia: only carry momentum if the pointer was still moving
				const stale = performance.now() - this.lastMoveTime > 80;
				if (!stale) {
					this.inertiaX = this.velX * 0.5;
					this.inertiaY = this.velY * 0.5;
				}
			}
			this.isDragging = false;
			this.canvas.style.cursor = this.getCursor?.('default') ?? 'grab';
		}
	};

	private getPinchDist(): number {
		const pts = [...this.activePointers.values()];
		if (pts.length < 2) return 0;
		const dx = pts[0].x - pts[1].x;
		const dy = pts[0].y - pts[1].y;
		return Math.sqrt(dx * dx + dy * dy);
	}

	private getPinchCentroid(): { x: number; y: number } {
		const pts = [...this.activePointers.values()];
		if (pts.length < 2) return { x: 0, y: 0 };
		return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
	}

	// Adjust targetZoom to newZoom while keeping the world point under the
	// given client (screen) coordinates fixed in place.
	private zoomAtPoint(newZoom: number, clientX: number, clientY: number) {
		const rect = this.canvas.getBoundingClientRect();
		const sx = clientX - rect.left - rect.width / 2;
		const sy = clientY - rect.top - rect.height / 2;
		// World point under cursor at the current target state
		const wx = sx / this.targetZoom - this.targetX;
		const wy = sy / this.targetZoom - this.targetY;
		this.targetZoom = newZoom;
		// Solve for target so the same world point stays under the cursor
		this.targetX = sx / newZoom - wx;
		this.targetY = sy / newZoom - wy;
	}

	private onWheel = (e: WheelEvent) => {
		e.preventDefault();
		this.inertiaX = 0;
		this.inertiaY = 0;
		const factor = e.deltaY > 0 ? 0.9 : 1.1;
		const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom * factor));
		this.zoomAtPoint(newZoom, e.clientX, e.clientY);
		this.userInteracted = true;
	};

	private onKeyDown = (e: KeyboardEvent) => {
		// Only act when no text-entry element has focus
		const el = document.activeElement as HTMLElement | null;
		if (el) {
			const tag = el.tagName;
			if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return;
		}

		const panStep = 60 / this.zoom;
		let handled = true;
		switch (e.key) {
			case 'ArrowLeft':
				this.targetX += panStep;
				break;
			case 'ArrowRight':
				this.targetX -= panStep;
				break;
			case 'ArrowUp':
				this.targetY += panStep;
				break;
			case 'ArrowDown':
				this.targetY -= panStep;
				break;
			case '+':
			case '=':
				this.targetZoom = Math.min(this.maxZoom, this.targetZoom * 1.1);
				break;
			case '-':
			case '_':
				this.targetZoom = Math.max(this.minZoom, this.targetZoom * 0.9);
				break;
			default:
				handled = false;
		}
		if (handled) {
			e.preventDefault();
			this.inertiaX = 0;
			this.inertiaY = 0;
			this.userInteracted = true;
		}
	};

	focusOn(x: number, y: number, zoom?: number) {
		this.targetX = -x;
		this.targetY = -y;
		if (zoom !== undefined) this.targetZoom = zoom;
		this.inertiaX = 0;
		this.inertiaY = 0;
	}

	// Softly pull the target back when the view center drifts more than
	// half a screen beyond the world bounds (elastic resistance, no snap).
	private applyBounds() {
		if (!this.bounds) return;
		const rect = this.canvas.getBoundingClientRect();
		const halfW = rect.width / 2 / Math.max(0.001, this.targetZoom);
		const halfH = rect.height / 2 / Math.max(0.001, this.targetZoom);

		// View center in world coordinates is (-targetX, -targetY)
		const cx = -this.targetX;
		const cy = -this.targetY;
		const clampedX = Math.max(this.bounds.minX - halfW, Math.min(this.bounds.maxX + halfW, cx));
		const clampedY = Math.max(this.bounds.minY - halfH, Math.min(this.bounds.maxY + halfH, cy));

		if (clampedX !== cx) this.targetX += (cx - clampedX) * 0.12;
		if (clampedY !== cy) this.targetY += (cy - clampedY) * 0.12;
	}

	update() {
		const prevX = this.x;
		const prevY = this.y;
		const prevZoom = this.zoom;

		// Apply inertia from a released drag (exponential decay)
		if (Math.abs(this.inertiaX) > 0.05 || Math.abs(this.inertiaY) > 0.05) {
			this.targetX += this.inertiaX;
			this.targetY += this.inertiaY;
			this.inertiaX *= this.inertiaDecay;
			this.inertiaY *= this.inertiaDecay;
		} else {
			this.inertiaX = 0;
			this.inertiaY = 0;
		}

		this.applyBounds();

		this.x += (this.targetX - this.x) * this.smoothing;
		this.y += (this.targetY - this.y) * this.smoothing;
		this.zoom += (this.targetZoom - this.zoom) * this.smoothing;

		if (
			Math.abs(this.x - prevX) > 0.01 ||
			Math.abs(this.y - prevY) > 0.01 ||
			Math.abs(this.zoom - prevZoom) > 0.001
		) {
			this.onUpdate();
		}
	}

	screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
		const rect = this.canvas.getBoundingClientRect();
		const cx = rect.width / 2;
		const cy = rect.height / 2;
		return {
			x: (screenX - cx) / this.zoom - this.x,
			y: (screenY - cy) / this.zoom - this.y
		};
	}

	destroy() {
		this.canvas.removeEventListener('pointerdown', this.onPointerDown);
		this.canvas.removeEventListener('pointermove', this.onPointerMove);
		this.canvas.removeEventListener('pointerup', this.onPointerUp);
		this.canvas.removeEventListener('pointerleave', this.onPointerUp);
		this.canvas.removeEventListener('pointercancel', this.onPointerUp);
		this.canvas.removeEventListener('wheel', this.onWheel);
		window.removeEventListener('keydown', this.onKeyDown);
	}
}
