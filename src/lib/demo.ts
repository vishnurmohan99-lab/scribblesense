import type { AiAssessment } from '../types'

/** Fake AI result for demo mode. NOT based on the child's writing. */
export const DEMO_RESULT: AiAssessment = {
  legibility: { level: 'good', explanation: 'Most letters and words can be read easily.' },
  letterFormation: { level: 'watch', explanation: 'A few letters such as a and g are left open at the top.' },
  sizeConsistency: { level: 'watch', explanation: 'Letter height varies from one word to the next.' },
  stayingOnLine: { level: 'watch', explanation: 'Writing drifts a little below the line on longer sentences.' },
  spacing: { level: 'good', explanation: 'Gaps between letters and words are even and clear.' },
  letterReversals: { level: 'concern', explanation: 'Some b and d letters look swapped, and one p is turned round.' },
  spelling: { level: 'good', explanation: 'Spelling is mostly accurate with one small slip.' },
  overall: {
    level: 'Some areas to watch',
    summary:
      'This is an example result for demo mode. Writing is readable and well spaced, while letter shapes, size and b/d reversals would benefit from some extra practice. A short review again in a few months is a good idea.',
  },
  tips: [
    { title: 'Sky, grass, ground', detail: 'Practise b and d on three-line paper for 5 minutes a day. Say "bat then ball" while writing b.' },
    { title: 'Slow and steady strokes', detail: 'Trace letters with a finger first, then a pencil. Praise neat letters rather than speed.' },
    { title: 'Share with school', detail: 'Share this report with the class teacher and ask about a follow-up check in about 3 months.' },
  ],
  sampleNotes: {
    letters: 'd and b look swapped; a left open',
    numbers: 'Numbers are clear and even',
    copy: 'Line drifts below the baseline',
    dictation: 'p turned round in "pig"',
    shapes: 'Square corners are rounded',
    free: 'Readable; one small spelling slip',
    fast: 'Letters get larger as speed rises',
  },
}
