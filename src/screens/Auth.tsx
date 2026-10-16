import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Banner } from '../components/Banner'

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

  const field = 'h-[72px] rounded-[22px] border-[3px] border-white bg-white px-6 text-[28px] outline-none focus:border-pink'

  return (
    <div className="absolute inset-0">
      <Banner title="Grown-ups" sub={mode === 'in' ? 'Sign in to start' : 'Create your account'} />
      <div className="absolute inset-x-[23px] top-[218px] flex flex-col gap-5 rounded-[25px] bg-[#EECBF4] p-8">
        <img src="/assets/m5.png" alt="" className="mx-auto h-[190px]" />
        <div className="text-center text-[22px] text-ink">A gentle handwriting check-in for children aged 6–12.</div>
        {supabase ? (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <input className={field} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <input className={field} type="password" required minLength={8} placeholder="Password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
            {msg && <div className="rounded-2xl bg-white p-3 text-[19px] text-concern-ink">{msg}</div>}
            <button disabled={busy} className="h-[65px] rounded-[30px] bg-[rgba(217,22,86,0.8)] text-[24px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-60">{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
            <button type="button" className="text-[20px] font-bold text-pink-dark underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>
              {mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            </button>
            <div className="text-center text-[16px] text-ink">For parents, carers and teachers (18+). Children never sign in.</div>
          </form>
        ) : (
          <div className="rounded-2xl bg-white p-4 text-[19px] leading-snug">Supabase isn't configured yet, so sign-in is switched off. Add your keys to <code>.env</code> (see README) or try the demo.</div>
        )}
        <button className="h-[62px] rounded-[30px] border-[3px] border-pink bg-white text-[21px] font-bold text-pink-dark" onClick={onDemo}>Try demo mode (fake AI results, nothing saved)</button>
      </div>
    </div>
  )
}
