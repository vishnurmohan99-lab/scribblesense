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

/**
 * Demo mode: example skill results so the whole flow can be tried without AI credits.
 * It never invents a reading of the child's actual letters or words: the task cards show
 * pen measurements only and say that the sample was not read.
 */
export function demoResult(_tasks: TaskDef[]): AiAssessment {
  return { ...DEMO_RESULT, taskReports: undefined, sampleNotes: undefined }
}
