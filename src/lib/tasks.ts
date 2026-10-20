import { cfgFor } from './config'

export type TaskKey = 't1' | 't2' | 't3' | 't4'

export interface TaskDef {
  key: TaskKey
  id: 'letters' | 'copy' | 'dictation' | 'tracing'
  /** short name used on thumbnails and in the PDF */
  label: string
  /** banner subtitle */
  sub: string
  /** line shown under the banner */
  prompt: string
  /** read aloud by the speaker button */
  speakText: string
  /** sent to the AI so it knows what was asked */
  aiInstruction: string
  /** letters and copy count towards writing speed and pauses (dictation includes listening time) */
  countsLetters: boolean
  /** letters task: the letters the child was asked to write */
  expectedLetters?: string[]
  sentence?: string
  words?: string[]
  shape?: string
  vertices?: [number, number][]
}

/** The four exercises of the design, adapted to the child's age. */
const range = (a: string, b: string) => Array.from({ length: b.charCodeAt(0) - a.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(a.charCodeAt(0) + i))

/** Matches the age bands of the design config: a to f (6-7), a to z (8-9), a to z then A to Z (10-12). */
export function expectedLettersFor(age: number): string[] {
  if (age <= 7) return range('a', 'f')
  if (age <= 9) return range('a', 'z')
  return [...range('a', 'z'), ...range('A', 'Z')]
}

export function buildTasks(age: number): TaskDef[] {
  const c = cfgFor(age)
  const letters = expectedLettersFor(age)
  return [
    {
      key: 't1', id: 'letters', label: 'Letters', sub: 'Letters',
      prompt: c.t1, speakText: c.t1,
      aiInstruction: `Letters from memory on lined paper: "${c.t1}". Expected letters (in any order; do not judge the order): ${letters.join(' ')}.`,
      countsLetters: true, expectedLetters: letters,
    },
    {
      key: 't2', id: 'copy', label: 'Copy', sub: 'Copy',
      prompt: 'Copy the sentence below', sentence: c.sentence,
      speakText: `Copy this sentence. ${c.sentence}`,
      aiInstruction: `Copy this sentence: "${c.sentence}"`,
      countsLetters: true,
    },
    {
      key: 't3', id: 'dictation', label: 'Dictation', sub: 'Dictation',
      prompt: 'Tap the speaker. Write the word.', words: c.words,
      speakText: 'Tap the speaker to hear a word, then write it.',
      aiInstruction: `Dictation: the child heard 5 words and wrote them on the numbered lines, in this order: ${c.words.join(', ')}.`,
      countsLetters: false,
    },
    {
      key: 't4', id: 'tracing', label: 'Tracing', sub: 'Tracing',
      prompt: `Trace the ${c.shape}. Stay on the line.`, shape: c.shape, vertices: c.v,
      speakText: `Trace the ${c.shape}. Stay on the line.`,
      aiInstruction: `Tracing: the child traced a ${c.shape} (guide drawn as a dotted line inside a pale band). Red pen segments mean the pen left the line.`,
      countsLetters: false,
    },
  ]
}
