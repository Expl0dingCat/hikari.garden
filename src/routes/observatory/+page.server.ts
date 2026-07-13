import { env } from '$env/dynamic/public';
import { getAllEntries } from '$lib/server/entries.js';
import { findMoodWord } from '$lib/generation/MoodWords.js';
import type { JournalEntry, MoodVector } from '$lib/types.js';
import { AXES } from './observatory.js';
import type {
	AxisKey,
	CloudWord,
	Milestones,
	PetalDay,
	PetalWeek,
	RadarStats,
	SeasonMonth,
	ShelfSong
} from './observatory.js';
import type { PageServerLoad } from './$types.js';

const OWNER_TZ = env.PUBLIC_OWNER_TIMEZONE || 'America/Toronto';
const DAY_MS = 86_400_000;

function isoDate(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function utcMs(date: string): number {
	return new Date(date + 'T00:00:00Z').getTime();
}

function prettyDate(date: string): string {
	return new Date(date + 'T00:00:00Z')
		.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
		.toLowerCase();
}

function avgMood(list: JournalEntry[]): MoodVector {
	const sum: MoodVector = { joy: 0, energy: 0, tenderness: 0, clarity: 0, hope: 0 };
	for (const e of list) {
		for (const a of AXES) sum[a.key] += e.mood[a.key];
	}
	const n = Math.max(list.length, 1);
	return {
		joy: sum.joy / n,
		energy: sum.energy / n,
		tenderness: sum.tenderness / n,
		clarity: sum.clarity / n,
		hope: sum.hope / n
	};
}

/** axes sorted by strength, descending; ties keep canonical order */
function rankAxes(m: MoodVector): AxisKey[] {
	return AXES.map((a) => a.key).sort((x, y) => m[y] - m[x]);
}

/** 0 = faint, 1 = passing, 2 = strong */
function bucket(v: number): 0 | 1 | 2 {
	return v < 0.4 ? 0 : v < 0.65 ? 1 : 2;
}

/* deterministic weather phrases, keyed by dominant axis + strength bucket */
const PRIMARY: Record<AxisKey, [string, string, string]> = {
	joy: ['mostly overcast', 'partly sunlit', 'mostly sunlit'],
	energy: ['still air', 'a light breeze', 'brisk winds'],
	tenderness: ['a cool edge to the air', 'mild and soft-aired', 'warm fronts throughout'],
	clarity: ['thick fog', 'a thin haze', 'clear skies'],
	hope: ['low light', 'slow clearings', 'wide horizons']
};

/* trailing clause, keyed by secondary axis + strength bucket */
const SECONDARY: Record<AxisKey, [string, string, string]> = {
	joy: ['with the sun kept behind clouds', 'with sun through the gaps', 'with long golden hours'],
	energy: ['with hardly a breeze', 'with passing gusts', 'with restless winds'],
	tenderness: ['with a guarded chill', 'with gentle evenings', 'with warmth moving through'],
	clarity: ['with passing fog', 'with a soft haze', 'with far-off views'],
	hope: ['with low ceilings', 'with patches of blue expected', 'with bright spells ahead']
};

function weatherReport(avg: MoodVector): string {
	const [dominant, secondary] = rankAxes(avg);
	return `${PRIMARY[dominant][bucket(avg[dominant])]}, ${SECONDARY[secondary][bucket(avg[secondary])]}`;
}

export const load: PageServerLoad = () => {
	const entries = getAllEntries(); // sorted by date ascending

	const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: OWNER_TZ });
	const [ty, tm, td] = todayStr.split('-').map(Number);
	const todayUTC = Date.UTC(ty, tm - 1, td);

	// ── 1. the shape of you ──
	const cutoff = isoDate(todayUTC - 29 * DAY_MS);
	const recentEntries = entries.filter((e) => e.date >= cutoff && e.date <= todayStr);
	const radar: RadarStats = {
		overall: avgMood(entries),
		recent: recentEntries.length > 0 ? avgMood(recentEntries) : null,
		totalCount: entries.length,
		recentCount: recentEntries.length
	};

	// ── 2. a year of petals ──
	const byDate = new Map<string, JournalEntry[]>();
	for (const e of entries) {
		const list = byDate.get(e.date);
		if (list) list.push(e);
		else byDate.set(e.date, [e]);
	}

	const days: PetalDay[] = [];
	for (let i = 364; i >= 0; i--) {
		const date = isoDate(todayUTC - i * DAY_MS);
		const planted = byDate.get(date);
		if (planted?.length) {
			const extra = planted.length > 1 ? ` +${planted.length - 1} more` : '';
			days.push({
				date,
				axis: rankAxes(avgMood(planted))[0],
				title: `${prettyDate(date)} — ${planted[0].flowerName}${extra}`
			});
		} else {
			days.push({ date, axis: null, title: prettyDate(date) });
		}
	}

	const firstDow = new Date(todayUTC - 364 * DAY_MS).getUTCDay();
	const cells: (PetalDay | null)[] = [...Array(firstDow).fill(null), ...days];
	while (cells.length % 7 !== 0) cells.push(null);

	const weeks: PetalWeek[] = [];
	for (let i = 0; i < cells.length; i += 7) {
		const col = cells.slice(i, i + 7);
		const firstOfMonth = col.find((c) => c !== null && c.date.endsWith('-01'));
		weeks.push({
			label: firstOfMonth
				? new Date(firstOfMonth.date + 'T00:00:00Z')
						.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
						.toLowerCase()
				: null,
			days: col
		});
	}

	// ── 3. seasons of the heart ──
	const byMonth = new Map<string, JournalEntry[]>();
	for (const e of entries) {
		const month = e.date.slice(0, 7);
		const list = byMonth.get(month);
		if (list) list.push(e);
		else byMonth.set(month, [e]);
	}
	const seasons: SeasonMonth[] = [...byMonth.keys()]
		.sort()
		.reverse()
		.slice(0, 12)
		.map((month) => {
			const monthEntries = byMonth.get(month)!;
			const avg = avgMood(monthEntries);
			return {
				month,
				label: new Date(month + '-01T00:00:00Z')
					.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
					.toLowerCase(),
				count: monthEntries.length,
				avg,
				report: weatherReport(avg)
			};
		});

	// ── 4. the words you reach for ──
	const wordCounts = new Map<string, CloudWord>();
	const addWord = (raw: string) => {
		const word = raw.trim().toLowerCase();
		if (!word) return;
		const existing = wordCounts.get(word);
		if (existing) existing.count += 1;
		else wordCounts.set(word, { word, count: 1, hue: findMoodWord(word)?.hue ?? null });
	};
	for (const e of entries) {
		for (const w of e.moodWords ?? []) addWord(w);
		for (const t of e.tags ?? []) addWord(t);
	}
	const words: CloudWord[] = [...wordCounts.values()]
		.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
		.slice(0, 24);

	// ── 5. the song shelf ──
	const songMap = new Map<string, ShelfSong>();
	for (const e of entries) {
		const s = e.song;
		if (!s) continue;
		const existing = songMap.get(s.trackId);
		if (existing) {
			existing.count += 1;
		} else {
			songMap.set(s.trackId, {
				trackId: s.trackId,
				title: s.title,
				artist: s.artist,
				albumArt: s.albumArt,
				spotifyUrl: s.spotifyUrl,
				count: 1,
				flowerId: e.id,
				flowerName: e.flowerName,
				mood: e.mood,
				flowerSeed: e.flowerSeed,
				color: e.color ?? null
			});
		}
	}
	const songs: ShelfSong[] = [...songMap.values()];

	// ── 6. streaks & milestones ──
	const dateSet = new Set(entries.map((e) => e.date));
	const sortedDates = [...dateSet].sort();

	let currentStreak = 0;
	if (sortedDates.length > 0) {
		// walk back from today, or from the latest planted day if today is still bare
		let cursor = dateSet.has(todayStr) ? todayUTC : utcMs(sortedDates[sortedDates.length - 1]);
		while (dateSet.has(isoDate(cursor))) {
			currentStreak += 1;
			cursor -= DAY_MS;
		}
	}

	let longestStreak = 0;
	let run = 0;
	let prev = 0;
	for (const ds of sortedDates) {
		const t = utcMs(ds);
		run = prev !== 0 && t - prev === DAY_MS ? run + 1 : 1;
		if (run > longestStreak) longestStreak = run;
		prev = t;
	}

	let totalWords = 0;
	for (const e of entries) totalWords += e.text.split(/\s+/).filter(Boolean).length;

	let mostSmelled: Milestones['mostSmelled'] = null;
	for (const e of entries) {
		const smells = e.smells || 0;
		if (smells > 0 && (mostSmelled === null || smells > mostSmelled.smells)) {
			mostSmelled = { id: e.id, flowerName: e.flowerName, smells };
		}
	}

	const milestones: Milestones = {
		currentStreak,
		longestStreak,
		totalFlowers: entries.length,
		totalWords,
		firstFlowerDate: sortedDates.length > 0 ? sortedDates[0] : null,
		mostSmelled
	};

	return { radar, weeks, seasons, words, songs, milestones };
};
