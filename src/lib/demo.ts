import type { AiAssessment } from '../types'
import type { TaskDef } from './tasks'

/** Fake AI result for demo mode. NOT based on the child's writing. */
export const DEMO_RESULT: AiAssessment = {
  legibility: { level: 'good', score: 84, explanation: 'Most letters and words are legible, within the expected range for age.' },
  letterFormation: { level: 'watch', score: 58, explanation: 'Some round letters, such as a and g, are not fully closed at the top.' },
  sizeConsistency: { level: 'watch', score: 55, explanation: 'Letter height is inconsistent from one word to the next.' },
  stayingOnLine: { level: 'watch', score: 52, explanation: 'Writing drifts below the baseline towards the end of longer lines.' },
  spacing: { level: 'good', score: 86, explanation: 'Spacing between letters and words is consistent.' },
  letterReversals: { level: 'concern', score: 30, explanation: 'Reversed forms of b, d and p are present, which is beyond the age at which reversals usually resolve.' },
  spelling: { level: 'good', score: 80, explanation: 'Spelling of dictated words is mostly accurate, with one error.' },
  overall: {
    level: 'Some areas to watch',
    score: 62,
    summary:
      'Example result for demo mode. Writing is legible with consistent spacing; letter formation, sizing and b/d reversals are below age expectations and would benefit from targeted practice. Re-screening after a term of support is suggested.',
  },
  assessment: {
    risk: 'Some concern',
    referral: 'Monitor, evaluation if it continues',
    nextSteps: 'Try the practice ideas below and re-screen in 4 to 6 weeks. If the same areas stay flagged, ask the class teacher or a doctor about an evaluation.',
  },
  tips: [
    { title: 'Explicit b/d teaching', detail: 'Teach b and d with consistent starting points and a verbal cue, using a desk reference strip; practise for 5 minutes daily on three-line paper.' },
    { title: 'Letter formation practice', detail: 'Short daily multi-sensory practice (finger tracing, then pencil) of the letters a, g and d, focusing on closing round letters.' },
    { title: 'Share with school', detail: 'Share this report with the class teacher and SENCo and agree a re-screen after about one term (12 weeks) of support.' },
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
