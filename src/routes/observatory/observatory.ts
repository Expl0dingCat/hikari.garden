import type { MoodVector } from '$lib/types.js';

export type AxisKey = keyof MoodVector;

export interface AxisMeta {
	key: AxisKey;
	label: string;
	/** fixed observatory color for this axis (documented in the petal-year legend) */
	color: string;
}

/** the five mood axes, in canonical order */
export const AXES: AxisMeta[] = [
	{ key: 'joy', label: 'joy', color: 'hsl(45, 88%, 58%)' },
	{ key: 'energy', label: 'energy', color: 'hsl(14, 82%, 62%)' },
	{ key: 'tenderness', label: 'tenderness', color: 'hsl(340, 66%, 70%)' },
	{ key: 'clarity', label: 'clarity', color: 'hsl(202, 70%, 60%)' },
	{ key: 'hope', label: 'hope', color: 'hsl(130, 42%, 52%)' }
];

/** section 1 — pentagon radar */
export interface RadarStats {
	overall: MoodVector;
	recent: MoodVector | null; // last 30 days, null when nothing planted recently
	totalCount: number;
	recentCount: number;
}

/** section 2 — year-of-petals grid */
export interface PetalDay {
	date: string; // YYYY-MM-DD
	axis: AxisKey | null; // dominant mood axis, null = unplanted day
	title: string; // tooltip: pretty date (+ flower name when planted)
}

export interface PetalWeek {
	label: string | null; // short month name when this column contains the 1st
	days: (PetalDay | null)[]; // 7 slots, null = padding outside the year
}

/** section 3 — monthly climate summaries */
export interface SeasonMonth {
	month: string; // YYYY-MM
	label: string; // 'july 2026'
	count: number;
	avg: MoodVector;
	report: string; // deterministic weather line
}

/** section 4 — word cloud */
export interface CloudWord {
	word: string;
	count: number;
	hue: number | null; // from the mood lexicon; null for plain tags
}

/** section 5 — song shelf */
export interface ShelfSong {
	trackId: string;
	title: string;
	artist: string;
	albumArt: string;
	spotifyUrl: string;
	count: number; // deduped play count across entries
	flowerId: string; // first flower this song was pressed into
	flowerName: string;
	mood: MoodVector;
	flowerSeed: number;
	color: string | null;
}

/** section 6 — streaks & milestones */
export interface Milestones {
	currentStreak: number;
	longestStreak: number;
	totalFlowers: number;
	totalWords: number;
	firstFlowerDate: string | null;
	mostSmelled: { id: string; flowerName: string; smells: number } | null;
}
