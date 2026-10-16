import { createClient } from '@supabase/supabase-js'

const url = __SUPABASE_URL__
const key = __SUPABASE_ANON_KEY__

export const supabase = url && key ? createClient(url, key) : null
/** DEMO_MODE=true in .env forces demo mode (fake AI results, no login, nothing stored). */
export const demoForced = __DEMO_MODE__ === 'true' || !supabase
