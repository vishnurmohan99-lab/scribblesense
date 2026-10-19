import type { AiAssessment } from '../types'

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
  taskReports: {
    letters: {
      level: 'watch',
      headline: 'Most letters are there, but a few are missing or turned round.',
      findings: [
        { kind: 'missing', level: 'watch', text: 'Missing letters: q and x.' },
        { kind: 'misshapen', level: 'watch', text: 'a and g are left open at the top.' },
        { kind: 'flipped', level: 'concern', text: 'b and d look swapped in two places.' },
        { kind: 'shaky', level: 'good', text: 'Lines are smooth with little wobble.' },
        { kind: 'alignment', level: 'watch', text: 'Letters on the second row drift above the line.' },
      ],
    },
    copy: {
      level: 'watch',
      headline: 'The sentence is nearly right, but the last word runs off the line.',
      written: 'The cat sat on a mt',
      findings: [
        { kind: 'spelling', level: 'watch', text: '"mat" was written as "mt" (the a is missing).' },
        { kind: 'overflow', level: 'watch', text: 'The last word runs past the end of the line.' },
        { kind: 'alignment', level: 'good', text: 'Words sit on the baseline.' },
        { kind: 'spacing', level: 'good', text: 'Gaps between words are even.' },
      ],
    },
    dictation: {
      level: 'good',
      headline: 'Four of five words are correct and neatly placed.',
      words: [
        { expected: 'fish', written: 'fish', correct: true },
        { expected: 'tree', written: 'tree', correct: true },
        { expected: 'book', written: 'dook', correct: false },
        { expected: 'rain', written: 'rain', correct: true },
        { expected: 'star', written: 'star', correct: true },
      ],
      findings: [
        { kind: 'spelling', level: 'watch', text: '"book" was written as "dook" (b and d swapped).' },
        { kind: 'alignment', level: 'good', text: 'Each word sits on its own numbered line.' },
        { kind: 'structure', level: 'good', text: 'Letters are well formed and joined sensibly.' },
      ],
    },
    tracing: {
      level: 'watch',
      headline: 'The shape is mostly followed, with some rounded corners.',
      findings: [
        { kind: 'accuracy', level: 'good', text: 'Stayed close to the line for most of the shape.' },
        { kind: 'corners', level: 'watch', text: 'The sharp points were rounded off.' },
        { kind: 'closure', level: 'good', text: 'The shape was closed at the start point.' },
        { kind: 'shaky', level: 'good', text: 'Pencil control was steady.' },
      ],
    },
  },
  sampleNotes: {
    letters: 'd and b look swapped; a left open',
    copy: 'Line drifts below the baseline',
    dictation: 'p turned round in "pig"',
    tracing: 'Mostly on the line; corners rounded',
  },
}
