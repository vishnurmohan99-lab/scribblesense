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
  countsLetters: boolean
  sentence?: string
  words?: string[]
  shape?: string
  vertices?: [number, number][]
}

/** The four exercises of the design, adapted to the child's age. */
export function buildTasks(age: number): TaskDef[] {
  const c = cfgFor(age)
  return [
    {
      key: 't1', id: 'letters', label: 'Letters', sub: 'Letters',
      prompt: c.t1, speakText: c.t1,
      aiInstruction: `Letters from memory on lined paper: "${c.t1}".`,
      countsLetters: true,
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
      countsLetters: true,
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
