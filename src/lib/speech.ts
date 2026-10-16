export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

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
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported) window.speechSynthesis.cancel()
}
