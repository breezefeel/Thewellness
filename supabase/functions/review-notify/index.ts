// 검토 완료 알림 중계. 웹훅 주소와 비밀키는 코드에 없다.
// 환경 변수: REVIEW_WEBHOOK_URL, REVIEW_WEBHOOK_KEY,
// REVIEW_WEBHOOK_HEADER(기본 Authorization), REVIEW_WEBHOOK_PREFIX(기본 "Bearer ").
// 접두사 없이 키만 보내려면 REVIEW_WEBHOOK_PREFIX=-
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

type EntityRow = { key?: string; value?: unknown; deleted?: boolean }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

function json(body: Record<string, unknown>, status: number){
  return new Response(JSON.stringify(body), {
    status: status,
    headers: Object.assign({ 'Content-Type': 'application/json' }, cors)
  })
}

function statusOf(value: unknown){
  if(!value || typeof value !== 'object') return ''
  const row = value as Record<string, unknown>
  const inner = row.value && typeof row.value === 'object'
    ? (row.value as Record<string, unknown>).reviewStatus
    : ''
  const direct = row.reviewStatus
  const raw = String(inner || direct || '').trim()
  if(raw === 'reviewed' || raw === '검토 완료' || raw === '검토완료') return 'reviewed'
  return raw
}

function choicesDone(value: unknown){
  if(!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  const inner = row.value && typeof row.value === 'object'
    ? (row.value as Record<string, unknown>).directorChoices
    : null
  const bag = (inner && typeof inner === 'object' ? inner : row.directorChoices) as Record<string, unknown> | null
  return !!bag && String(bag.status || '') === 'done'
}

function headerValue(key: string){
  const prefix = Deno.env.get('REVIEW_WEBHOOK_PREFIX')
  if(prefix == null || prefix === '') return 'Bearer ' + key
  if(prefix === '-') return key
  return prefix + key
}

Deno.serve(async (req) => {
  if(req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if(req.method !== 'POST') return json({ ok: false, message: 'method' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
  const authHeader = req.headers.get('Authorization') || ''
  if(!supabaseUrl || !anonKey || !authHeader) return json({ ok: false, message: 'login' }, 401)

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } }
  })
  const userRes = await supabase.auth.getUser()
  if(!userRes.data || !userRes.data.user) return json({ ok: false, message: 'login' }, 401)

  let body: Record<string, unknown> = {}
  try { body = await req.json() } catch(_e){ return json({ ok: false, message: 'bad body' }, 400) }
  const eventName = String(body.event || '')
  if(eventName !== 'review_completed' && eventName !== 'choices_completed') return json({ ok: false, message: 'bad event' }, 400)
  const draftId = String(body.draftId || '').trim()
  if(!draftId) return json({ ok: false, message: 'draft' }, 400)

  const keys = ['draft:' + draftId, 'override:' + draftId]
  const rows = await supabase.from('planner_entities').select('key,value,deleted').in('key', keys)
  if(rows.error) return json({ ok: false, message: 'read' }, 500)
  const list = (rows.data || []) as EntityRow[]
  if(eventName === 'review_completed'){
    const reviewed = list.some(function(row){
      return !!row && !row.deleted && statusOf(row.value) === 'reviewed'
    })
    if(!reviewed) return json({ ok: false, message: 'not reviewed' }, 409)
  } else {
    const done = list.some(function(row){
      return !!row && !row.deleted && choicesDone(row.value)
    })
    if(!done) return json({ ok: false, message: 'choices not done' }, 409)
  }

  const url = String(Deno.env.get('REVIEW_WEBHOOK_URL') || '').trim()
  const key = String(Deno.env.get('REVIEW_WEBHOOK_KEY') || '')
  const headerName = String(Deno.env.get('REVIEW_WEBHOOK_HEADER') || 'Authorization').trim() || 'Authorization'
  if(!url || !key) return json({ ok: false, message: 'not configured' }, 503)

  const channels = Array.isArray(body.channels) ? body.channels.map(function(ch){ return String(ch) }) : []
  const outbound = {
    event: eventName,
    draftId: draftId,
    title: String(body.title || ''),
    date: String(body.date || ''),
    channels: channels,
    at: String(body.at || new Date().toISOString())
  }
  let relay: Response
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    headers[headerName] = headerValue(key)
    relay = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(outbound) })
  } catch(_err){
    return json({ ok: false, message: 'relay' }, 502)
  }
  if(!relay.ok) return json({ ok: false, message: 'relay' }, 502)
  return json({ ok: true }, 200)
})
