import { createClient } from "@supabase/supabase-js"
import { envs } from "../../config/envs.js"

// Solo se usa para auth.signInWithPassword: la sesión de Supabase nunca sale del servidor
export const supabase = createClient(envs.SUPABASE_URL, envs.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
})
