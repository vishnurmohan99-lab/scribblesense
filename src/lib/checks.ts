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
  /** missing letters whose mirror shape was written once (a q shape and no p): maybe written the wrong way round */
  maybeReversed: { letter: string; as: string }[]
  level: Lv
}

export interface WordOp {
  /** reversal = right word, but a letter is written the wrong way round (e.g. "zat" for "sat") */
  kind: 'ok' | 'reversal' | 'wrong' | 'missing' | 'extra'
  expected?: string
  written?: string
  /** for a wrong word: letters that also look written the wrong way round */
  mirrored?: string[]
}

export interface CopyCheck {
  /** words: compared word by word; letters: word gaps could not be seen, so compared letter by letter */
  mode: 'words' | 'letters'
  lettersRight: number
  lettersTotal: number
  ops: WordOp[]
  /** words copied correctly, including those with only a reversed letter */
  correct: number
  total: number
  /** letters written the wrong way round inside otherwise correct words */
  reversed: string[]
  level: Lv
}

export interface DictationWord {
  expected: string
  written: string
  status: 'ok' | 'reversal' | 'wrong' | 'missing'
  /** spelled correctly (a reversed letter is not a spelling mistake) */
  correct: boolean
  /** for a misspelled word: letters that also look written the wrong way round */
  mirrored?: string[]
}

export interface DictationCheck {
  words: DictationWord[]
  correct: number
  total: number
  reversed: string[]
  level: Lv
}

/**
 * Letters children commonly write the wrong way round (mirrored or turned over). A mirrored s is
 * often read as z, a mirrored b as d, and so on. Such a word is spelled right, with a reversal.
 */
const MIRROR: Record<string, string[]> = {
  b: ['d', 'p'], d: ['b', 'q'], p: ['q', 'b'], q: ['p', 'd'], s: ['z'], z: ['s'], n: ['u'], u: ['n'],
}

/** If `written` is `expected` with only reversed letters, return those expected letters; otherwise null. */
function reversalOnly(expected: string, written: string): string[] | null {
  if (!expected || expected.length !== written.length || expected === written) return null
  const out: string[] = []
  for (let i = 0; i < expected.length; i++) {
    if (expected[i] === written[i]) continue
    if (!MIRROR[expected[i]]?.includes(written[i])) return null
    out.push(expected[i])
  }
  return out
}

/**
 * The AI sometimes names the letter it saw ("z") instead of the letter that was reversed ("s").
 * Map such a letter back to the one the child was asked to write.
 */
export function normalizeFlips(flips: string[], expectedText: string): string[] {
  const text = expectedText.toLowerCase()
  return Array.from(new Set(flips.map((f) => f.trim().toLowerCase()).filter((f) => /^[a-z]$/.test(f)).map((f) =>
    text.includes(f) ? f : Object.keys(MIRROR).find((k) => MIRROR[k].includes(f) && text.includes(k)) ?? f)))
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
  const literal = letterTokens(rep.read)
  const read = literal.slice()
  const flipped = singleLetters(rep.flipped).map(norm)
  // a letter the AI calls reversed but transcribed as its mirror ("z" for a backwards s) was written:
  // that token counts for the reversed letter, not for the mirror letter
  for (let i = 0; i < flipped.length; i++) {
    const f = flipped[i]
    if (read.some((c) => norm(c) === f)) {
      // read as f and flagged as reversed, while its mirror image was never written ("z" flagged, no s):
      // that shape is the mirror letter written the wrong way round
      const m = (MIRROR[f.toLowerCase()] ?? []).slice(0, 1).map(norm).find((x) => expected.some((e) => norm(e) === x) && !read.some((c) => norm(c) === x) && !flipped.includes(x))
      if (m && read.filter((c) => norm(c) === f).length === 1) { read[read.findIndex((c) => norm(c) === f)] = m; flipped[i] = m }
      continue
    }
    // prefer a mirror shape written twice (two q shapes: one is the reversed p), else the direct mirror (q for p)
    const mirrors = (MIRROR[f.toLowerCase()] ?? []).map(norm)
    const c = mirrors.find((x) => read.filter((r) => norm(r) === x).length >= 2) ?? mirrors[0]
    const k = c ? read.findIndex((r) => norm(r) === c) : -1
    if (k >= 0) read[k] = f
  }
  // Reversed p/q, b/d, s/z and n/u are found from what was written, never from where a letter sits in
  // the alphabet (children may write the letters in any order). Each letter is asked for once, so:
  // - a mirror shape written twice while its partner is missing (two q shapes, no p): one is a reversed p
  // - written once while its partner is missing (a q shape, no p): it may be a reversed p or p was left
  //   out; that is only a note to check by eye and does not change any score
  const count = (x: string) => read.filter((c) => norm(c) === x).length
  const maybeReversed: LetterCheck['maybeReversed'] = []
  for (const e of expected) {
    const m = norm(e)
    const c = (MIRROR[m.toLowerCase()] ?? []).slice(0, 1).map(norm)[0]
    if (!c || count(m) || flipped.includes(m) || !expected.some((x) => norm(x) === c)) continue
    if (count(c) >= 2) { read[read.findIndex((x) => norm(x) === c)] = m; flipped.push(m) }
    else if (count(c) === 1 && !flipped.includes(c)) maybeReversed.push({ letter: e, as: c })
  }
  const seen = new Set(read.filter((c) => c !== '?').map(norm))
  const misshapen = singleLetters(rep.misshapen).map(norm)
  const missing = expected.filter((c) => !seen.has(norm(c)))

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
  return { tiles, read: literal, missing, flipped, misshapen, unreadable, maybeReversed, level }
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
  a === b ? 0
  : reversalOnly(a, b) ? 0.1 /* reversed letter only ("sat" -> "zat") */
  : sorted(a) === sorted(b) ? 0.45 /* same letters, wrong order ("on" -> "no") */
  : 0.2 + 0.8 * (lev(a, b) / Math.max(a.length, b.length, 1))
const words = (s: string) => s.split(/\s+/).map(normWord).filter(Boolean)

/**
 * For a misspelled word: expected letters that seem to be written the wrong way round anyway
 * ("ztr" for "star": turning the z back into an s brings it closer to the word).
 */
function mirrorHint(expected: string, written: string): string[] {
  const out: string[] = []
  let w = written
  for (let i = 0; i < w.length; i++) {
    for (const [letter, mirrors] of Object.entries(MIRROR)) {
      if (!mirrors.includes(w[i]) || !expected.includes(letter)) continue
      const fixed = w.slice(0, i) + letter + w.slice(i + 1)
      if (lev(expected, fixed) < lev(expected, w)) { w = fixed; out.push(letter); break }
    }
  }
  return Array.from(new Set(out))
}

/** Word-by-word comparison of the copied sentence (edit distance over words). */
export function checkCopy(sentence: string, rep: TaskReport | undefined): CopyCheck | null {
  if (!rep?.written) return null
  const exp = sentence.split(/\s+/).filter(Boolean)
  const e = exp.map(normWord)
  const raw = rep.written.split(/\s+/).filter(Boolean)
  const w = raw.map(normWord)
  const n = e.length, m = w.length
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  // a word split by stray gaps ("z at" for "sat", "m a t") may match as one word, at a small cost per gap
  const SPLIT = 0.15
  const JOIN = [2, 3]
  const joinCost = (i: number, j: number, k: number) => (j >= k ? subCost(e[i - 1], w.slice(j - k, j).join('')) + SPLIT * (k - 1) : Infinity)
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + subCost(e[i - 1], w[j - 1]),
        ...JOIN.map((k) => (j >= k ? d[i - 1][j - k] + joinCost(i, j, k) : Infinity)))
  const ops: WordOp[] = []
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
  /** compare expected word i with what was written (normalised `wr`, shown to the adult as `shown`) */
  const op = (i: number, wr: string, shown: string): WordOp => {
    const ex = e[i]
    const kind = ex === wr ? 'ok' : reversalOnly(ex, wr) ? 'reversal' : 'wrong'
    const mirrored = kind === 'wrong' ? mirrorHint(ex, wr) : []
    return { kind, expected: exp[i], written: shown, ...(mirrored.length ? { mirrored } : {}) }
  }
  let i = n, j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && near(d[i][j], d[i - 1][j - 1] + subCost(e[i - 1], w[j - 1]))) {
      ops.unshift(op(i - 1, w[j - 1], raw[j - 1]))
      i--; j--
    } else if (i > 0 && JOIN.some((k) => j >= k && near(d[i][j], d[i - 1][j - k] + joinCost(i, j, k)))) {
      const k = JOIN.find((k) => j >= k && near(d[i][j], d[i - 1][j - k] + joinCost(i, j, k)))!
      ops.unshift(op(i - 1, w.slice(j - k, j).join(''), raw.slice(j - k, j).join(' ')))
      i--; j -= k
    } else if (i > 0 && near(d[i][j], d[i - 1][j] + 1)) {
      ops.unshift({ kind: 'missing', expected: exp[i - 1] })
      i--
    } else {
      ops.unshift({ kind: 'extra', written: raw[j - 1] })
      j--
    }
  }
  const correct = ops.filter((o) => o.kind === 'ok' || o.kind === 'reversal').length
  const reversed = Array.from(new Set(ops.flatMap((o) =>
    o.kind === 'reversal' ? reversalOnly(normWord(o.expected!), normWord(o.written!.replace(/\s+/g, ''))) ?? [] : o.mirrored ?? [])))

  // letters copied in the right order (longest common subsequence), ignoring spaces
  const ec = e.join(''), wc = w.join('')
  const L = Array.from({ length: ec.length + 1 }, () => Array(wc.length + 1).fill(0))
  for (let a = 1; a <= ec.length; a++)
    for (let b = 1; b <= wc.length; b++)
      L[a][b] = ec[a - 1] === wc[b - 1] || MIRROR[ec[a - 1]]?.includes(wc[b - 1]) ? L[a - 1][b - 1] + 1 : Math.max(L[a - 1][b], L[a][b - 1])
  const lettersRight = L[ec.length][wc.length]
  const lettersTotal = ec.length

  // if the child's word gaps could not be seen (far more "words" than expected), judge letter by letter
  if (m > n * 1.5) {
    const lr = lettersTotal ? lettersRight / lettersTotal : 0
    return { mode: 'letters', lettersRight, lettersTotal, ops, correct, total: n, reversed, level: lr >= 0.9 ? 'a' : lr >= 0.7 ? 'a' : 'r' }
  }
  const ratio = n ? correct / n : 0
  return { mode: 'words', lettersRight, lettersTotal, ops, correct, total: n, reversed, level: ratio >= 0.9 ? 'g' : ratio >= 0.6 ? 'a' : 'r' }
}

export function checkDictation(expected: string[], rep: TaskReport | undefined): DictationCheck | null {
  if (!rep?.words?.length) return null
  const list: DictationWord[] = expected.map((ex, i) => {
    const hit = rep.words!.find((w) => normWord(w.expected) === normWord(ex)) ?? rep.words![i]
    const written = (hit?.written ?? '').replace(/\s+/g, '')
    const a = normWord(ex), b = normWord(written)
    const status: DictationWord['status'] = !b ? 'missing' : a === b ? 'ok' : reversalOnly(a, b) ? 'reversal' : 'wrong'
    const mirrored = status === 'wrong' ? mirrorHint(a, b) : []
    return { expected: ex, written, status, correct: status === 'ok' || status === 'reversal', ...(mirrored.length ? { mirrored } : {}) }
  })
  const correct = list.filter((w) => w.correct).length
  const reversed = Array.from(new Set(list.flatMap((w) => (w.status === 'reversal' ? reversalOnly(normWord(w.expected), normWord(w.written)) ?? [] : w.mirrored ?? []))))
  const ratio = correct / expected.length
  return { words: list, correct, total: expected.length, reversed, level: ratio >= 0.8 ? 'g' : ratio >= 0.6 ? 'a' : 'r' }
}
