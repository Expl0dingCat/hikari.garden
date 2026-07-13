import type { JournalEntry } from '$lib/types.js';
import { generateFlowerDNA, getGrowthFactor } from '$lib/generation/FlowerDNA.js';
import { renderFlower } from '$lib/generation/PixelArtRenderer.js';
import { getBlendedTheme } from '$lib/engine/TimeOfDay.js';

/** Postcard canvas dimensions — 4:5 portrait, prints and shares nicely. */
const CARD_W = 1080;
const CARD_H = 1350;

/** Per-phase ink colors so text stays readable on every gradient. */
const INK: Record<string, { text: string; soft: string; muted: string; border: string }> = {
	dawn: {
		text: 'rgba(74, 53, 32, 0.92)',
		soft: 'rgba(122, 90, 58, 0.8)',
		muted: 'rgba(120, 80, 40, 0.55)',
		border: 'rgba(120, 80, 40, 0.35)'
	},
	day: {
		text: 'rgba(42, 58, 42, 0.92)',
		soft: 'rgba(74, 106, 74, 0.8)',
		muted: 'rgba(50, 80, 50, 0.5)',
		border: 'rgba(50, 80, 50, 0.3)'
	},
	dusk: {
		text: 'rgba(240, 230, 248, 0.95)',
		soft: 'rgba(220, 200, 235, 0.8)',
		muted: 'rgba(220, 200, 235, 0.55)',
		border: 'rgba(230, 210, 245, 0.35)'
	},
	night: {
		text: 'rgba(210, 220, 235, 0.95)',
		soft: 'rgba(170, 190, 215, 0.8)',
		muted: 'rgba(150, 170, 200, 0.55)',
		border: 'rgba(170, 195, 220, 0.3)'
	}
};

function drawRoundedBorder(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number
) {
	ctx.beginPath();
	if (typeof ctx.roundRect === 'function') {
		ctx.roundRect(x, y, w, h, r);
	} else {
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	}
	ctx.stroke();
}

function formatDateLine(dateStr: string): string {
	const d = new Date(dateStr + 'T00:00:00');
	return d
		.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
		.toLowerCase();
}

/**
 * Compose a shareable postcard PNG for a flower entry on an offscreen canvas.
 * Uses the same DNA + pixel raster path FlowerSprite renders from, so v1
 * flowers stay pixel-identical and v2 flowers carry their growth, companion
 * tint, and mutations onto the card. (Hybrids fall back to their own palette —
 * the partner entry isn't available here, and a lone flower reads fine.)
 */
export async function createPostcard(entry: JournalEntry): Promise<Blob> {
	const theme = getBlendedTheme();
	const ink = INK[theme.phase] ?? INK.night;

	// Try to have the display font ready before drawing text; fall through
	// silently — canvas font strings below carry a monospace fallback.
	try {
		await Promise.all([
			document.fonts.load('64px "Darumadrop One"'),
			document.fonts.load('34px "Mona Sans"')
		]);
	} catch {
		// font loading unavailable — fallbacks apply
	}

	// ─── flower raster (same generation path as FlowerSprite) ───
	const version = entry.dnaVersion ?? 1;
	const isV2 = version >= 2;
	const accentOverride = entry.color ?? undefined;
	const dna = isV2
		? generateFlowerDNA(entry.mood, entry.flowerSeed, accentOverride, { author: entry.author })
		: generateFlowerDNA(entry.mood, entry.flowerSeed, accentOverride);

	// v2 growth: young flowers appear as buds on their postcard too
	let renderDna = dna;
	if (isV2) {
		const ageDays = (Date.now() - entry.createdAt) / 86400000;
		const growthFactor = getGrowthFactor(ageDays);
		if (growthFactor < 1) {
			renderDna = { ...dna, bloomState: dna.bloomState * growthFactor };
		}
	}
	const rendered = renderFlower(renderDna);

	const canvas = document.createElement('canvas');
	canvas.width = CARD_W;
	canvas.height = CARD_H;
	const ctx = canvas.getContext('2d')!;

	// ─── phase gradient background ───
	const grad = ctx.createLinearGradient(0, 0, 0, CARD_H);
	grad.addColorStop(0, theme.bgGradientTop);
	grad.addColorStop(1, theme.bgGradientBottom);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, CARD_W, CARD_H);

	// Soft radial glow behind the flower, tinted by its first petal color
	const glowY = CARD_H * 0.42;
	const glow = ctx.createRadialGradient(CARD_W / 2, glowY, 60, CARD_W / 2, glowY, CARD_W * 0.55);
	glow.addColorStop(0, dna.petalColors[0] + '4d');
	glow.addColorStop(1, dna.petalColors[1] + '00');
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, CARD_W, CARD_H);

	// ─── flower, large and chunky (integer scale, no smoothing) ───
	const maxFlowerH = CARD_H * 0.52;
	const maxFlowerW = CARD_W * 0.72;
	const scale = Math.max(
		2,
		Math.floor(Math.min(maxFlowerH / rendered.height, maxFlowerW / rendered.width))
	);
	const fw = rendered.width * scale;
	const fh = rendered.height * scale;
	const fx = Math.round((CARD_W - fw) / 2);
	const fy = Math.round(CARD_H * 0.66 - fh); // base of the stem sits at ~66%

	const raster = document.createElement('canvas');
	raster.width = rendered.width;
	raster.height = rendered.height;
	const pixelData = new Uint8ClampedArray(rendered.pixels.length);
	pixelData.set(rendered.pixels);
	raster
		.getContext('2d')!
		.putImageData(
			new ImageData(pixelData as unknown as Uint8ClampedArray<ArrayBuffer>, rendered.width, rendered.height),
			0,
			0
		);
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(raster, fx, fy, fw, fh);

	// ─── text ───
	ctx.textAlign = 'center';

	ctx.font = '64px "Darumadrop One", monospace';
	ctx.fillStyle = ink.text;
	ctx.fillText(entry.flowerName, CARD_W / 2, CARD_H * 0.75, CARD_W - 160);

	ctx.font = '34px "Mona Sans", monospace';
	ctx.fillStyle = ink.soft;
	ctx.fillText(formatDateLine(entry.date), CARD_W / 2, CARD_H * 0.75 + 64, CARD_W - 160);

	if (entry.moodWords && entry.moodWords.length > 0) {
		ctx.font = '30px "Mona Sans", monospace';
		ctx.fillStyle = ink.muted;
		ctx.fillText(entry.moodWords.join(' · '), CARD_W / 2, CARD_H * 0.75 + 118, CARD_W - 160);
	}

	// ─── thin rounded border + footer ───
	ctx.strokeStyle = ink.border;
	ctx.lineWidth = 3;
	drawRoundedBorder(ctx, 36, 36, CARD_W - 72, CARD_H - 72, 32);

	ctx.font = '26px "Darumadrop One", monospace';
	ctx.fillStyle = ink.muted;
	ctx.fillText('hikari.garden', CARD_W / 2, CARD_H - 72);

	return new Promise<Blob>((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) resolve(blob);
			else reject(new Error('postcard render failed'));
		}, 'image/png');
	});
}
