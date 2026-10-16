export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

const listeners = new Set<(speaking: boolean) => void>()
/** Subscribe to speaking on/off (used to pulse the speaker button). Returns an unsubscribe function. */
export function onSpeaking(cb: (speaking: boolean) => void) {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}
const notify = (v: boolean) => listeners.forEach((l) => l(v))

let voice: SpeechSynthesisVoice | null = null
function pickVoice() {
  if (voice || !speechSupported) return
  const vs = window.speechSynthesis.getVoices()
  voice = vs.find((v) => v.lang === 'en-GB') ?? vs.find((v) => v.lang.startsWith('en')) ?? null
}
if (speechSupported) {
  window.speechSynthesis.onvoiceschanged = pickVoice
  pickVoice()
}

/** Read text aloud with the browser Web Speech API. Calling again replays. */
export function speak(text: string, rate = 0.8) {
  if (!speechSupported) return
  pickVoice()
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-GB'
  u.rate = rate
  if (voice) u.voice = voice
  u.onstart = () => notify(true)
  u.onend = () => notify(false)
  u.onerror = () => notify(false)
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported) window.speechSynthesis.cancel()
  notify(false)
}
