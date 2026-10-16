export type TaskKind = 'plain' | 'copy' | 'dictation' | 'shapes' | 'free' | 'fast'

export interface TaskDef {
  id: string
  kind: TaskKind
  title: string
  sub?: string
  /** read aloud by the speaker icon */
  speakText: string
  /** sent to the AI so it knows what was asked */
  aiInstruction: string
  countsLetters: boolean
  sentence?: string
  words?: string[]
  timerSec?: number
  /** short label for thumbnails and the PDF */
  label: string
}

export const DICTATION_WORDS = ['cat', 'dog', 'bed', 'pig', 'sun']
export const COPY_SENTENCE = 'The quick brown fox jumps over the lazy dog.'
export const FAST_PHRASE = 'the cat sat on the mat'

export const TASKS: TaskDef[] = [
  {
    id: 'letters', kind: 'plain', label: 'Alphabet',
    title: 'Write the letters a to z', sub: 'from memory',
    speakText: 'Write the letters a to z, from memory.',
    aiInstruction: 'Write the alphabet a to z from memory, on lined paper.',
    countsLetters: true,
  },
  {
    id: 'numbers', kind: 'plain', label: 'Numbers',
    title: 'Write the numbers 1 to 20', sub: 'from memory',
    speakText: 'Write the numbers one to twenty, from memory.',
    aiInstruction: 'Write the numbers 1 to 20 from memory, on lined paper.',
    countsLetters: true,
  },
  {
    id: 'copy', kind: 'copy', label: 'Copy',
    title: 'Copy the sentence', sentence: COPY_SENTENCE,
    speakText: `Copy this sentence. ${COPY_SENTENCE}`,
    aiInstruction: `Copy this sentence: "${COPY_SENTENCE}"`,
    countsLetters: true,
  },
  {
    id: 'dictation', kind: 'dictation', label: 'Dictation',
    title: 'Tap to hear a word. Write it.', words: DICTATION_WORDS,
    speakText: 'Tap the speaker to hear a word, then write it.',
    aiInstruction: `Dictation: the child heard 5 words and wrote one per numbered row, in this order: ${DICTATION_WORDS.join(', ')}.`,
    countsLetters: true,
  },
  {
    id: 'shapes', kind: 'shapes', label: 'Shapes',
    title: 'Copy the shapes', sub: 'circle, square, triangle, cross',
    speakText: 'Copy the shapes: a circle, a square, a triangle and a cross.',
    aiInstruction: 'Copy 4 shapes into 4 boxes, left to right: circle, square, triangle, cross.',
    countsLetters: false,
  },
  {
    id: 'free', kind: 'free', label: 'Free writing',
    title: 'Write 2 sentences about your favourite animal.', timerSec: 120,
    speakText: 'Write two sentences about your favourite animal.',
    aiInstruction: 'Free writing (2 minutes): two sentences about the child\'s favourite animal.',
    countsLetters: true,
  },
  {
    id: 'fast', kind: 'fast', label: 'Fast writing',
    title: 'Write it again and again, as fast as you can', sentence: FAST_PHRASE, timerSec: 60,
    speakText: `Write the cat sat on the mat as many times as you can in one minute.`,
    aiInstruction: `Fast writing (1 minute): write "${FAST_PHRASE}" as many times as possible.`,
    countsLetters: true,
  },
]
