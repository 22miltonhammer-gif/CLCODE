/**
 * The optional account. Talks to Supabase directly: sign in, renew, and read or save rows.
 * Both values below are made to be public. What keeps data private is the rule in
 * supabase/setup.sql, which lets a signed-in user reach their own rows and nothing else.
 */
const URL = 'https://auplszvhkbwzqmgvydzj.supabase.co'
const KEY = 'sb_publishable_6bHZ5mog6MtsXEQW8mGvJQ_6xKeAgaL'
const SAVED = 'comet-session'

export type Session = { access: string; refresh: string; expires: number; user: string; email: string }
/** `offline`: try again later. `signedOut`: the session has ended. `status` is set when the server said no. */
export class CloudError extends Error {
  constructor(message: string, readonly kind: 'offline' | 'signedOut' | 'refused', readonly status = 0, readonly code = '') { super(message) }
}

/** Read from storage each time, so that signing out in one window counts for all. */
export function session(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVED) ?? 'null')
    return s && typeof s.access === 'string' && typeof s.refresh === 'string' && typeof s.user === 'string' ? s : null
  } catch { return null }
}
const keep = (s: Session | null) => (s ? localStorage.setItem(SAVED, JSON.stringify(s)) : localStorage.removeItem(SAVED))

async function call(path: string, init: { method?: string; body?: unknown; access?: string; prefer?: string } = {}): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(URL + path, {
      method: init.method ?? 'GET', cache: 'no-store', signal: AbortSignal.timeout(25_000),
      headers: {
        apikey: KEY, ...(init.access && { Authorization: `Bearer ${init.access}` }),
        ...(init.body !== undefined && { 'Content-Type': 'application/json' }), ...(init.prefer && { Prefer: init.prefer }),
      },
      ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
    })
  } catch {
    throw new CloudError(navigator.onLine ? 'Can’t reach the sync server. If this goes on, the Supabase project may be paused.' : 'You’re offline.', 'offline')
  }
  const text = await res.text().catch(() => '')
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { /* not JSON */ }
  if (res.ok) return data
  const d = (data ?? {}) as Record<string, unknown>
  const code = String(d.error_code ?? d.code ?? '')
  if (res.status >= 500) throw new CloudError('The sync server has a problem. Comet will try again.', 'offline', res.status, code)
  if (res.status === 429) throw new CloudError('Too many tries. Wait a few minutes, then try again.', 'offline', 429, code)
  throw new CloudError(String(d.msg ?? d.message ?? d.error_description ?? 'The sync server said no.'), 'refused', res.status, code)
}

function read(data: unknown): Session {
  const d = data as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string; email?: string } }
  if (!d?.access_token || !d.refresh_token || !d.user?.id) throw new CloudError('The sync server sent an answer Comet can’t read.', 'refused')
  return { access: d.access_token, refresh: d.refresh_token, expires: Date.now() + (d.expires_in ?? 3600) * 1000, user: d.user.id, email: d.user.email ?? '' }
}

/** Checks the password without keeping the session, so the caller can look at whose it is first. */
export async function checkPassword(email: string, password: string): Promise<Session> {
  try {
    return read(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email.trim(), password } }))
  } catch (e) {
    if (e instanceof CloudError && e.kind === 'refused') {
      if (e.code === 'email_not_confirmed') throw new CloudError('This email isn’t confirmed yet.', 'refused', e.status, e.code)
      if (e.code === 'invalid_credentials' || e.status === 400) throw new CloudError('Wrong email or password.', 'refused', e.status, e.code)
    }
    throw e
  }
}
export const keepSession = (s: Session) => keep(s)

const alone = <T>(fn: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('comet-session', fn) as Promise<T> : fn())
/** A session that is good for at least a minute. */
async function fresh(force?: string): Promise<Session> {
  const good = (s: Session) => s.expires - Date.now() > 60_000 && s.access !== force
  const now = session()
  if (now && good(now)) return now
  // One window at a time: each renewal uses up the last token.
  return alone(async () => {
    const s = session()
    if (!s) throw new CloudError('You’re signed out.', 'signedOut')
    if (good(s)) return s
    try {
      const next = read(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } }))
      // Signed out while this was under way.
      if (session()?.refresh !== s.refresh) throw new CloudError('You’re signed out.', 'signedOut')
      keep(next)
      return next
    } catch (e) {
      if (!(e instanceof CloudError) || e.kind !== 'refused') throw e
      keep(null)
      throw new CloudError('Your sign-in has ended. Sign in again to keep syncing.', 'signedOut')
    }
  })
}
/** A request as the signed-in user. Renews the session once if the server no longer takes it. */
async function signed(user: string | null, path: string, init: Parameters<typeof call>[1] = {}) {
  let s = await fresh()
  if (user && s.user !== user) throw new CloudError('You’re signed out.', 'signedOut')
  try {
    return await call(path, { ...init, access: s.access })
  } catch (e) {
    if (!(e instanceof CloudError) || e.status !== 401) throw e
    s = await fresh(s.access)
    if (user && s.user !== user) throw new CloudError('You’re signed out.', 'signedOut')
    return call(path, { ...init, access: s.access })
  }
}

/** `everywhere` ends the sessions on all other devices too. */
export async function endSession(everywhere = false) {
  const s = session()
  if (everywhere) await signed(null, '/auth/v1/logout?scope=global', { method: 'POST' })
  keep(null)
  if (s && !everywhere) await call('/auth/v1/logout?scope=local', { method: 'POST', access: s.access }).catch(() => {})
}
export async function changePassword(password: string) {
  try {
    await signed(null, '/auth/v1/user', { method: 'PUT', body: { password } })
  } catch (e) {
    if (e instanceof CloudError && e.code === 'same_password') throw new CloudError('That is already your password.', 'refused')
    throw e
  }
}
export const sendReset = (email: string) =>
  call(`/auth/v1/recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { method: 'POST', body: { email: email.trim() } })

/** Opened from the link in a "forgot password" email. Signs in with it and takes it out of the address. */
export async function openedFromReset(): Promise<'reset' | 'expired' | null> {
  const h = new URLSearchParams(location.hash.slice(1))
  const access = h.get('access_token'), refresh = h.get('refresh_token')
  if (!h.has('error_code') && !(access && refresh)) return null
  history.replaceState(null, '', location.pathname)
  if (!access || !refresh || h.get('type') !== 'recovery') return h.has('error_code') ? 'expired' : null
  try {
    const u = await call('/auth/v1/user', { access }) as { id?: string; email?: string }
    reset = read({ access_token: access, refresh_token: refresh, expires_in: Number(h.get('expires_in')) || 3600, user: u })
    return 'reset'
  } catch { return 'expired' }
}
let reset: Session | null = null
/** Sets a new password with the session from the email. It is used for nothing else. */
export async function finishReset(password: string) {
  if (!reset) throw new CloudError('This link has expired. Ask for a new one.', 'refused')
  await call('/auth/v1/user', { method: 'PUT', body: { password }, access: reset.access })
  const { email } = reset
  reset = null
  return email
}

/* ---------- rows ---------- */

export type Row = { store: string; id: string; data: unknown; deleted: boolean; changed: number; seq: number }
export type Push = Omit<Row, 'seq'>
export const PAGE = 500
export async function pull(user: string, after: number): Promise<Row[]> {
  const rows = await signed(user, `/rest/v1/items?select=store,id,data,deleted,changed,seq&user_id=eq.${user}&seq=gt.${after}&order=seq.asc&limit=${PAGE}`)
  if (!Array.isArray(rows)) throw new CloudError('The sync server sent an answer Comet can’t read.', 'refused')
  return rows
}
export const push = (user: string, rows: Push[]) =>
  signed(user, '/rest/v1/items?on_conflict=user_id,store,id', { method: 'POST', body: rows.map((r) => ({ user_id: user, ...r })), prefer: 'resolution=merge-duplicates,return=minimal' })
export const wipe = (user: string) => signed(user, `/rest/v1/items?user_id=eq.${user}`, { method: 'DELETE', prefer: 'return=minimal' })
