import { useState } from 'react'
import { supabase, demoForced } from '../lib/supabase'
import { btnGhost, btnPrimary } from '../components/Modal'

export function AuthScreen({ onDemo }: { onDemo: () => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMsg('')
    const { error, data } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) setMsg(error.message)
    else if (mode === 'up' && !data.session) setMsg('Account created. Check your email to confirm, then sign in.')
  }

  const field = 'h-[72px] rounded-[22px] border-[3px] border-line bg-white px-6 text-[28px] outline-none focus:border-pink focus:shadow-[0_0_0_6px_#F8C6D8]'

  return (
    <div className="absolute inset-0 flex items-center justify-center gap-16 px-16">
      <div className="flex w-[420px] flex-col items-center gap-6 text-center">
        <img src="/assets/scribblesense-logo.png" alt="ScribbleSense" className="w-[320px]" />
        <img src="/assets/m5.png" alt="" className="h-[220px]" />
        <div className="text-[24px] text-muted">A gentle handwriting check-in for children aged 6–12.</div>
      </div>
      <div className="w-[540px] rounded-[34px] border-[3px] border-line bg-white p-10">
        <div className="mb-1 text-[16px] font-semibold tracking-[2px] text-pink">FOR THE GROWN-UP</div>
        <div className="mb-6 text-[40px] font-semibold leading-tight">{mode === 'in' ? 'Sign in' : 'Create your account'}</div>
        {supabase ? (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <input className={field} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <input className={field} type="password" required minLength={8} placeholder="Password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
            {msg && <div className="text-[20px] text-concern-ink">{msg}</div>}
            <button disabled={busy} className={btnPrimary + ' h-[76px] text-[28px]'}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
            <button type="button" className="text-[20px] text-pink-dark underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>
              {mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            </button>
            <div className="text-[16px] text-muted">For parents, carers and teachers (18+). Children never sign in.</div>
          </form>
        ) : (
          <div className="mb-4 text-[20px] leading-snug text-muted">Supabase isn't configured yet, so sign-in is switched off. Add your keys to <code>.env</code> (see README) or try the demo.</div>
        )}
        <button className={btnGhost + ' mt-5 w-full'} onClick={onDemo}>Try demo mode (fake AI results, nothing saved)</button>
        {demoForced && !supabase && <div className="mt-3 text-[16px] text-muted">Demo mode uses no API credits.</div>}
      </div>
    </div>
  )
}
