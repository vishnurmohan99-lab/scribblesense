import type { AiAssessment } from '../types'
import type { TaskDef } from './tasks'

/** Fake AI result for demo mode. NOT based on the child's writing. */
export const DEMO_RESULT: AiAssessment = {
  legibility: { level: 'good', score: 84, explanation: 'Most letters and words can be read easily.' },
  letterFormation: { level: 'watch', score: 58, explanation: 'A few letters such as a and g are left open at the top.' },
  sizeConsistency: { level: 'watch', score: 55, explanation: 'Letter height varies from one word to the next.' },
  stayingOnLine: { level: 'watch', score: 52, explanation: 'Writing drifts a little below the line on longer sentences.' },
  spacing: { level: 'good', score: 86, explanation: 'Gaps between letters and words are even and clear.' },
  letterReversals: { level: 'concern', score: 30, explanation: 'Some b and d letters look swapped, and one p is turned round.' },
  spelling: { level: 'good', score: 80, explanation: 'Spelling is mostly accurate with one small slip.' },
  overall: {
    level: 'Some areas to watch',
    score: 62,
    summary:
      'This is an example result for demo mode. Writing is readable and well spaced, while letter shapes, size and b/d reversals would benefit from some extra practice. A short review again in a few months is a good idea.',
  },
  assessment: {
    risk: 'Some concern',
    referral: 'Monitor, evaluation if it continues',
    nextSteps: 'Try the practice ideas below and re-screen in 4 to 6 weeks. If the same areas stay flagged, ask the class teacher or a doctor about an evaluation.',
  },
  tips: [
    { title: 'Sky, grass, ground', detail: 'Practise b and d on three-line paper for 5 minutes a day. Say "bat then ball" while writing b.' },
    { title: 'Slow and steady strokes', detail: 'Trace letters with a finger first, then a pencil. Praise neat letters rather than speed.' },
    { title: 'Share with school', detail: 'Share this report with the class teacher and ask about a follow-up check in about 3 months.' },
  ],
  sampleNotes: {
    letters: 'd and b look swapped; a left open',
    copy: 'Line drifts below the baseline',
    dictation: 'p turned round in "pig"',
    tracing: 'Mostly on the line; corners rounded',
  },
}

/** Example task reports that match the child's age-based tasks (demo mode only, not a real reading). */
export function demoResult(tasks: TaskDef[]): AiAssessment {
  const lettersDef = tasks.find((t) => t.id === 'letters')!
  const copyDef = tasks.find((t) => t.id === 'copy')!
  const dictDef = tasks.find((t) => t.id === 'dictation')!
  const traceDef = tasks.find((t) => t.id === 'tracing')!
  const expected = lettersDef.expectedLetters ?? []
  const drop = expected.length > 10 ? ['q', 'x'] : [expected[expected.length - 1]]
  const sentence = (copyDef.sentence ?? '').split(' ')
  const last = sentence[sentence.length - 1] ?? ''
  sentence[sentence.length - 1] = last.replace(/[aeiou]/, '')
  const words = dictDef.words ?? []
  const wrongIdx = Math.min(2, words.length - 1)
  const wrongWord = (w: string) => (/[bd]/.test(w) ? w.replace(/[bd]/, (c) => (c === 'b' ? 'd' : 'b')) : w.slice(0, 1) + w.slice(2))
  return {
    ...DEMO_RESULT,
    taskReports: {
      letters: {
        level: 'watch',
        headline: 'Most letters are there, but a few are missing or turned round.',
        read: expected.filter((c) => !drop.includes(c)).join(' '),
        flipped: expected.filter((c) => c === 'b' || c === 'd'),
        misshapen: expected.filter((c) => c === 'a' || c === 'g').slice(0, 2),
        findings: [
          { kind: 'shaky', level: 'good', text: 'Lines are smooth with little wobble.' },
          { kind: 'alignment', level: 'watch', text: 'Letters on the second row drift above the line.' },
        ],
      },
      copy: {
        level: 'watch',
        headline: 'The sentence is nearly right, but the last word has a slip.',
        written: sentence.join(' '),
        flipped: [],
        findings: [
          { kind: 'alignment', level: 'good', text: 'Words sit on the baseline.' },
          { kind: 'spacing', level: 'good', text: 'Gaps between words are even.' },
        ],
      },
      dictation: {
        level: 'watch',
        headline: 'Most words are correct and neatly placed.',
        words: words.map((w, i) => ({ expected: w, written: i === wrongIdx ? wrongWord(w) : w })),
        flipped: /[bd]/.test(words[wrongIdx] ?? '') ? ['b'] : [],
        findings: [
          { kind: 'alignment', level: 'good', text: 'Each word sits on its own numbered line.' },
          { kind: 'structure', level: 'good', text: 'Letters are well formed.' },
        ],
      },
      tracing: {
        level: 'watch',
        headline: `The ${traceDef.shape} is mostly followed, with some rounded corners.`,
        findings: [
          { kind: 'corners', level: 'watch', text: 'The sharp points were rounded off.' },
          { kind: 'closure', level: 'good', text: 'The shape was closed at the start point.' },
        ],
      },
    },
  }
}
