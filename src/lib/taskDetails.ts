import type { AiAssessment, Level, TaskResult } from '../types'
import type { TaskDef } from './tasks'
import type { Lv } from './cards'
import { checkCopy, checkDictation, checkLetters, normalizeFlips, worse, type CopyCheck, type DictationCheck, type LetterCheck } from './checks'

export interface DetailRow {
  kind: string
  l: Lv
  text: string
  /** ai = AI review of the image, check = AI reading compared with the expected answer, pen = measured from pen data, both = AI + pen */
  src: 'ai' | 'check' | 'pen' | 'both'
}

export interface TaskDetail {
  n: number
  def: TaskDef
  r: TaskResult
  l: Lv
  headline: string
  /** one-line count, e.g. "2 of 5 words spelled correctly" */
  facts?: string
  asked: string
  letters?: LetterCheck
  copy?: CopyCheck
  dictation?: DictationCheck
  written?: string
  rows: DetailRow[]
  /** every letter seen written the wrong way round in this task */
  flipped: string[]
}

const fromAi = (l: Level): Lv => (l === 'good' ? 'g' : l === 'watch' ? 'a' : 'r')
const lvOf = (rows: DetailRow[]) => rows.reduce<Lv>((a, r) => worse(a, r.l), 'g')
const list = (xs: string[]) => xs.join(', ')
const mirrorNote = (xs?: string[]) => (xs?.length ? ` (${list(xs)} reversed)` : '')
const reversalAge = (age: number) => (age < 8 ? ' Still common at this age.' : ' Persisting beyond the age at which reversals usually resolve (about 7–8).')

/** Professional names for the rows (AI findings use short kinds such as "alignment"). */
const LABEL: Record<string, string> = {
  missing: 'Letter recall', 'maybe reversed': 'Possible reversal', unreadable: 'Legibility', reversed: 'Reversals',
  misshapen: 'Letter formation', copying: 'Copying accuracy', 'word spaces': 'Word spacing', spelling: 'Spelling',
  shakiness: 'Line quality', shaky: 'Line quality', accuracy: 'Tracing accuracy', coverage: 'Completion', baseline: 'Baseline alignment',
  alignment: 'Baseline alignment', size: 'Letter sizing', spacing: 'Spacing', 'writing box': 'Use of writing area',
  'lines used': 'Line use', overflow: 'Use of space', capitals: 'Capital letters', structure: 'Letter structure',
  corners: 'Corners', closure: 'Shape closure', overshoot: 'Overshoot', formation: 'Letter formation',
}
const label = (r: DetailRow): DetailRow => ({ ...r, kind: LABEL[r.kind.toLowerCase()] ?? r.kind })

/** Measures taken from the pen data (no AI), phrased for the adult. */
function measuredRows(def: TaskDef, r: TaskResult): DetailRow[] {
  const s = r.stats
  const rows: DetailRow[] = []
  const pen = (kind: string, l: Lv, text: string) => rows.push({ kind, l, text, src: 'pen' })
  const quality = s.shakiness === 'steady' ? 'smooth and controlled' : s.shakiness === 'slightly shaky' ? 'mildly irregular' : 'irregular, tremor-like'
  pen('shakiness', s.shakiness === 'steady' ? 'g' : s.shakiness === 'slightly shaky' ? 'a' : 'r', `Line quality ${quality} (smoothness ${s.steadiness}/100).`)
  if (def.id === 'tracing') {
    if (r.trace) {
      const acc = Math.round(r.trace.acc)
      const cov = Math.round(r.trace.cov)
      pen('accuracy', acc >= 80 ? 'g' : acc >= 55 ? 'a' : 'r', `Remained within the guide line ${acc}% of the time (${100 - acc}% outside).`)
      pen('coverage', cov >= 80 ? 'g' : cov >= 50 ? 'a' : 'r', `${cov}% of the ${def.shape} completed.`)
    }
    return rows
  }
  if (s.baselinePct !== null) {
    const extra = [s.floating ? `${s.floating} above the line` : '', s.sunk ? `${s.sunk} below the line` : ''].filter(Boolean).join(', ')
    pen('baseline', s.baselinePct >= 80 ? 'g' : s.baselinePct >= 60 ? 'a' : 'r', `${s.baselinePct}% of letters placed on the baseline${extra ? ` (${extra})` : ''}.`)
  }
  if (s.heightPct !== null)
    pen('size', s.heightPct >= 70 ? 'g' : s.heightPct >= 50 ? 'a' : 'r', `${s.heightPct}% of letters reach the correct guide line (middle line for small letters, top line for tall letters).`)
  if (s.spacingVariationPct !== null)
    pen('spacing', s.spacingVariationPct < 60 ? 'g' : s.spacingVariationPct < 100 ? 'a' : 'r', `Spacing between letters varies by ${s.spacingVariationPct}% (lower is more consistent).`)
  pen('writing box', s.offLinePct < 5 ? 'g' : s.offLinePct < 15 ? 'a' : 'r', `${100 - s.offLinePct}% of pen movement kept within the writing area.`)
  if (def.id === 'dictation') {
    const want = def.words!.length
    pen('lines used', s.rowsUsed >= want ? 'g' : 'a', `Writing placed on ${s.rowsUsed} of the ${want} numbered lines.`)
  }
  if (s.reachedEdge) pen('overflow', 'a', 'Writing extended to the edge of the writing area, suggesting difficulty planning the use of space.')
  return rows
}

function asked(def: TaskDef): string {
  if (def.id === 'letters') return def.prompt
  if (def.id === 'copy') return `Copy: “${def.sentence}”`
  if (def.id === 'dictation') return `Words: ${def.words!.join(', ')}`
  return `Trace the ${def.shape}`
}

export function buildTaskDetails(tasks: TaskDef[], results: TaskResult[], ai: AiAssessment | null, age: number, demo = false): TaskDetail[] {
  return results.map((r, i) => {
    const def = tasks.find((t) => t.id === r.taskId)!
    const rep = ai?.taskReports?.[r.taskId]
    const pen = measuredRows(def, r)
    const checks: DetailRow[] = []
    const chk = (kind: string, l: Lv, text: string) => checks.push({ kind, l, text, src: 'check' })
    let facts: string | undefined
    let letters: LetterCheck | undefined
    let copy: CopyCheck | undefined
    let dictation: DictationCheck | undefined
    let copyFlips: string[] = []
    let dictFlips: string[] = []

    if (def.id === 'letters' && def.expectedLetters) {
      letters = checkLetters(def.expectedLetters, rep, age) ?? undefined
      if (letters) {
        const got = def.expectedLetters.length - letters.missing.length
        facts = `${got} of ${def.expectedLetters.length} letters produced`
        chk('missing', letters.missing.length ? (letters.missing.length / def.expectedLetters.length <= 0.15 ? 'a' : 'r') : 'g',
          letters.missing.length ? `Not produced or not legible: ${list(letters.missing)}.` : 'All expected letters produced.')
        if (letters.maybeReversed.length) {
          const mr = letters.maybeReversed
          chk('maybe reversed', 'g', `${list(mr.map((x) => x.letter))} not produced; ${mr.length > 1 ? 'the' : 'a'} ${list(mr.map((x) => `“${x.as}”`))} form may be a reversed ${list(mr.map((x) => x.letter))}. Verify against the sample.`)
        }
        if (letters.unreadable) chk('unreadable', 'a', `${letters.unreadable} letter form${letters.unreadable > 1 ? 's' : ''} not legible.`)
        chk('reversed', letters.flipped.length ? (age >= 8 ? (letters.flipped.length >= 3 ? 'r' : 'a') : 'g') : 'g',
          letters.flipped.length ? `Reversed forms: ${list(letters.flipped)}.${reversalAge(age)}` : 'No reversed letter forms.')
        if (letters.misshapen.length) chk('misshapen', 'a', `Poorly formed: ${list(letters.misshapen)}.`)
      }
    }
    if (def.id === 'copy' && def.sentence) {
      copy = checkCopy(def.sentence, rep) ?? undefined
      if (copy && copy.mode === 'letters') {
        facts = `${copy.lettersRight} of ${copy.lettersTotal} letters reproduced in sequence`
        chk('copying', copy.level, `Word boundaries could not be identified, so accuracy was assessed letter by letter: ${copy.lettersRight} of ${copy.lettersTotal} letters reproduced in sequence.`)
        chk('word spaces', 'a', 'Spaces between words were not consistently present.')
      } else if (copy) {
        const rev = copy.ops.filter((o) => o.kind === 'reversal').length
        facts = `${copy.correct} of ${copy.total} words copied accurately${rev ? ` (${rev} with a reversed letter)` : ''}`
        const wrong = copy.ops.filter((o) => o.kind === 'wrong').map((o) => `“${o.expected}” as “${o.written}”${mirrorNote(o.mirrored)}`)
        const missing = copy.ops.filter((o) => o.kind === 'missing').map((o) => `“${o.expected}”`)
        const extra = copy.ops.filter((o) => o.kind === 'extra').map((o) => `“${o.written}”`)
        chk('copying', copy.level, !wrong.length && !missing.length && !extra.length ? 'All words copied accurately.' : [
          wrong.length ? `Copying errors: ${list(wrong)}` : '', missing.length ? `Omitted: ${list(missing)}` : '', extra.length ? `Added: ${list(extra)}` : '',
        ].filter(Boolean).join('. ') + '.')
      }
      const flips = normalizeFlips([...(copy?.reversed ?? []), ...(rep?.flipped ?? [])], def.sentence)
      if (flips.length) chk('reversed', age >= 8 ? 'a' : 'g', `Reversed forms: ${list(flips)}.${reversalAge(age)}`)
      copyFlips = flips
    }
    if (def.id === 'dictation' && def.words) {
      dictation = checkDictation(def.words, rep) ?? undefined
      if (dictation) {
        const rev = dictation.words.filter((w) => w.status === 'reversal').length
        facts = `${dictation.correct} of ${dictation.total} words spelled correctly${rev ? ` (${rev} with a reversed letter)` : ''}`
        const wrong = dictation.words.filter((w) => !w.correct).map((w) => (w.written ? `“${w.expected}” as “${w.written}”${mirrorNote(w.mirrored)}` : `“${w.expected}” not attempted`))
        chk('spelling', dictation.level, wrong.length ? `Misspelled: ${list(wrong)}.` : 'All dictated words spelled correctly.')
      }
      const flips = normalizeFlips([...(dictation?.reversed ?? []), ...(rep?.flipped ?? [])], def.words.join(' '))
      if (flips.length) chk('reversed', age >= 8 ? 'a' : 'g', `Reversed forms: ${list(flips)}.${reversalAge(age)}`)
      dictFlips = flips
    }

    // (in demo mode the AI text is made up, so its notes are not shown next to real measurements;
    // shakiness always comes from the pen data, which measures tremor better than a picture can)
    const aiRows: DetailRow[] = (demo ? [] : rep?.findings ?? [])
      .filter((f) => !/shak|wobbl|tremor/i.test(f.kind))
      .filter((f) => !(def.id === 'letters' && /missing/i.test(f.kind)))
      .filter((f) => !(def.id === 'dictation' && /spelling/i.test(f.kind)))
      .filter((f) => !(def.id === 'copy' && /spelling|copying/i.test(f.kind)))
      .filter((f) => !(rep?.flipped && /flip|revers/i.test(f.kind)))
      .filter((f) => !(def.id === 'letters' && rep?.misshapen?.length && /misshap|formation/i.test(f.kind)))
      .map((f) => ({ kind: f.kind, l: fromAi(f.level), text: f.text, src: 'ai' as const }))

    // the task's rating can never be milder than its own checks (tracing also respects the pen accuracy)
    let l: Lv = rep ? fromAi(rep.level) : lvOf(pen)
    l = worse(l, lvOf(checks))
    if (def.id === 'tracing') l = worse(l, lvOf(pen.filter((p) => p.kind !== 'shakiness')))

    // where the AI and the pen data describe the same thing, show one row with both (and the stricter rating)
    const SAME: Record<string, RegExp> = {
      baseline: /align|baseline/i, size: /size|height/i, spacing: /spac|gap/i, overflow: /overflow|edge/i,
      accuracy: /accura|outside|on the line|track/i, coverage: /cover|clos|complet|unfinish/i,
    }
    const merged: DetailRow[] = []
    const usedPen = new Set<DetailRow>()
    for (const a of aiRows) {
      const p = pen.find((x) => !usedPen.has(x) && SAME[x.kind]?.test(a.kind))
      if (p) {
        usedPen.add(p)
        merged.push({ kind: a.kind, l: worse(a.l, p.l), text: `${a.text} Measured: ${p.text.charAt(0).toLowerCase()}${p.text.slice(1)}`, src: 'both' })
      } else merged.push(a)
    }
    const penLeft = pen.filter((x) => !usedPen.has(x))

    return {
      flipped: Array.from(new Set([...(letters?.flipped ?? []), ...copyFlips, ...dictFlips])),
      n: i + 1, def, r, l,
      headline: rep?.headline ?? (demo
        ? (def.id === 'tracing' ? 'Demo mode: measured from the pen data only.' : 'Demo mode: the AI has not read this sample, so letters and words are not checked. Sign in for a real reading.')
        : 'Pen measurements only; the AI reading is not available for this task.'),
      facts, asked: asked(def), letters, copy, dictation, written: rep?.written,
      rows: [...checks, ...merged, ...penLeft].map(label),
    }
  })
}
