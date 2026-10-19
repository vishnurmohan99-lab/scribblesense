import type { Lv } from './cards'
import type { TaskReport } from '../types'

/**
 * Deterministic checks that compare what the AI READ against what the child was ASKED to write.
 * The AI only transcribes; counting missing letters and right/wrong words happens here, so the
 * numbers on the results page always add up.
 */

export type TileState = 'ok' | 'missing' | 'flipped' | 'misshapen'

export interface LetterCheck {
  tiles: { ch: string; state: TileState }[]
  read: string[]
  missing: string[]
  flipped: string[]
  misshapen: string[]
  unreadable: number
  outOfOrder: number
  level: Lv
}

export interface WordOp {
  kind: 'ok' | 'wrong' | 'missing' | 'extra'
  expected?: string
  written?: string
}

export interface CopyCheck {
  ops: WordOp[]
  correct: number
  total: number
  level: Lv
}

export interface DictationCheck {
  words: { expected: string; written: string; correct: boolean }[]
  correct: number
  total: number
  level: Lv
}

const rank: Record<Lv, number> = { n: -1, g: 0, a: 1, r: 2 }
export const worse = (a: Lv, b: Lv): Lv => (rank[b] > rank[a] ? b : a)

/** Split a transcription into single letters ("a b c", "abc" and "a, b, c" all work). */
function letterTokens(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .flatMap((t) => (t === '?' ? ['?'] : [...t].filter((c) => /[a-z?]/i.test(c))))
}

const singleLetters = (xs: string[] | undefined) =>
  Array.from(new Set((xs ?? []).flatMap((x) => [...x.trim()]).filter((c) => /[a-z]/i.test(c))))

export function checkLetters(expected: string[], rep: TaskReport | undefined, age: number): LetterCheck | null {
  if (!rep?.read) return null
  const caseSensitive = expected.some((c) => c !== c.toLowerCase())
  const norm = (c: string) => (caseSensitive ? c : c.toLowerCase())
  const read = letterTokens(rep.read)
  const seen = new Set(read.filter((c) => c !== '?').map(norm))
  const flipped = singleLetters(rep.flipped).map(norm)
  const misshapen = singleLetters(rep.misshapen).map(norm)
  const missing = expected.filter((c) => !seen.has(norm(c)))

  // letters written before a letter that should come earlier (e.g. "a b d c")
  let outOfOrder = 0
  let last = -1
  for (const c of read) {
    const i = expected.findIndex((e) => norm(e) === norm(c))
    if (i < 0) continue
    if (i < last) outOfOrder++
    else last = i
  }

  const tiles = expected.map((ch) => ({
    ch,
    state: (!seen.has(norm(ch)) ? 'missing' : flipped.includes(norm(ch)) ? 'flipped' : misshapen.includes(norm(ch)) ? 'misshapen' : 'ok') as TileState,
  }))

  const unreadable = read.filter((c) => c === '?').length
  const gapRatio = (missing.length + unreadable) / expected.length
  let level: Lv = gapRatio === 0 ? 'g' : gapRatio <= 0.15 ? 'a' : 'r'
  // reversals are common up to about age 7, so they only count from age 8
  const flips = flipped.length
  if (age >= 8) level = worse(level, flips >= 3 ? 'r' : flips >= 1 ? 'a' : 'g')
  else level = worse(level, flips >= 4 ? 'a' : 'g')
  if (outOfOrder >= 3) level = worse(level, 'a')
  return { tiles, read, missing, flipped, misshapen, unreadable, outOfOrder, level }
}

const normWord = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '')

/** letter-level edit distance between two words */
function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
/** 0 for the same word, up to 1 for completely different words: a misspelling is cheaper than a missing word */
const sorted = (w: string) => [...w].sort().join('')
const subCost = (a: string, b: string) =>
  a === b ? 0 : sorted(a) === sorted(b) ? 0.45 /* same letters, wrong order ("on" -> "no") */ : 0.2 + 0.8 * (lev(a, b) / Math.max(a.length, b.length, 1))
const words = (s: string) => s.split(/\s+/).map(normWord).filter(Boolean)

/** Word-by-word comparison of the copied sentence (edit distance over words). */
export function checkCopy(sentence: string, rep: TaskReport | undefined): CopyCheck | null {
  if (!rep?.written) return null
  const exp = sentence.split(/\s+/).filter(Boolean)
  const e = exp.map(normWord)
  const raw = rep.written.split(/\s+/).filter(Boolean)
  const w = raw.map(normWord)
  const n = e.length, m = w.length
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + subCost(e[i - 1], w[j - 1]))
  const ops: WordOp[] = []
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
  let i = n, j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && near(d[i][j], d[i - 1][j - 1] + subCost(e[i - 1], w[j - 1]))) {
      ops.unshift({ kind: e[i - 1] === w[j - 1] ? 'ok' : 'wrong', expected: exp[i - 1], written: raw[j - 1] })
      i--; j--
    } else if (i > 0 && near(d[i][j], d[i - 1][j] + 1)) {
      ops.unshift({ kind: 'missing', expected: exp[i - 1] })
      i--
    } else {
      ops.unshift({ kind: 'extra', written: raw[j - 1] })
      j--
    }
  }
  const correct = ops.filter((o) => o.kind === 'ok').length
  const ratio = n ? correct / n : 0
  return { ops, correct, total: n, level: ratio >= 0.9 ? 'g' : ratio >= 0.6 ? 'a' : 'r' }
}

export function checkDictation(expected: string[], rep: TaskReport | undefined): DictationCheck | null {
  if (!rep?.words?.length) return null
  const list = expected.map((ex, i) => {
    const hit = rep.words!.find((w) => normWord(w.expected) === normWord(ex)) ?? rep.words![i]
    const written = (hit?.written ?? '').replace(/\s+/g, '')
    return { expected: ex, written, correct: normWord(written) === normWord(ex) }
  })
  const correct = list.filter((w) => w.correct).length
  const ratio = correct / expected.length
  return { words: list, correct, total: expected.length, level: ratio >= 0.8 ? 'g' : ratio >= 0.6 ? 'a' : 'r' }
}
