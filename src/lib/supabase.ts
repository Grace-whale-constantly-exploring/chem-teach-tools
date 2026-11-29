import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
const url = rawUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '')
const key = import.meta.env.VITE_SUPABASE_KEY ?? ''

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key) : null

export const hasSupabase = Boolean(supabase)
