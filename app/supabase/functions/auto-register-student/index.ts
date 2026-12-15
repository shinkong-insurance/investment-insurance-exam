import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

function generateKeyCode(): string {
  const year = new Date().getFullYear()
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const rand4a = Array.from({ length: 4 }, () => alpha[Math.floor(Math.random() * alpha.length)]).join('')
  const rand4n = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
  return `SK-${year}-${rand4a}-${rand4n}`
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400)
  }

  const name = String(body.name ?? '').trim()
  const unitName = String(body.unit_name ?? '').trim()
  const employeeId = String(body.employee_id ?? '').trim()

  if (!name) return jsonResponse({ error: '請填寫姓名' }, 400)
  if (!unitName) return jsonResponse({ error: '請填寫單位' }, 400)
  if (!employeeId) return jsonResponse({ error: '請填寫員編' }, 400)

  const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

  const expiresAtDate = new Date()
  expiresAtDate.setDate(expiresAtDate.getDate() + 60)
  const expiresAtIso = expiresAtDate.toISOString()

  const { data: existingRows, error: findErr } = await sb
    .from('students')
    .select('id, key_id, key_code, is_active')
    .eq('name', name)
    .eq('unit_name', unitName)
    .eq('employee_id', employeeId)
    .order('created_at', { ascending: false })
    .limit(1)

  if (findErr) {
    console.error('auto-register-student: findErr', findErr)
    return jsonResponse({ error: '系統忙碌，請稍後再試' }, 500)
  }
  const existing = existingRows?.[0] ?? null

  // 後台停用的學員／授權碼：重新報名不可自動恢復（2026-12-15 修正：以前會直接設回 is_active=true，
  // 等於停用無效）。要恢復請管理員在 admin.html 按「啟用」。
  const DISABLED_MSG = '此帳號已停用，如有疑問請洽訓練中心'
  if (existing && existing.is_active === false) {
    return jsonResponse({ error: DISABLED_MSG }) // 用 200：前端 invoke 遇非 2xx 會丟例外、顯示不出這段中文
  }
  if (existing?.key_id) {
    const { data: keyRow, error: keyErr } = await sb
      .from('license_keys')
      .select('is_active')
      .eq('id', existing.key_id)
      .maybeSingle()
    if (keyErr) {
      console.error('auto-register-student: keyErr', keyErr)
      return jsonResponse({ error: '系統忙碌，請稍後再試' }, 500)
    }
    if (keyRow && keyRow.is_active === false) {
      return jsonResponse({ error: DISABLED_MSG }) // 用 200：前端 invoke 遇非 2xx 會丟例外、顯示不出這段中文
    }
  }

  // Generates and inserts a fresh, unique license_keys row; retries on the
  // (rare) key_code collision.
  async function createLicenseKey(): Promise<{ id: string; keyCode: string } | { error: string }> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateKeyCode()
      const { data: inserted, error: insKeyErr } = await sb
        .from('license_keys')
        .insert({
          key_code: candidate,
          batch_name: 'AUTO',
          max_uses: 0,
          expires_at: expiresAtIso,
          is_active: true,
        })
        .select('id, key_code')
        .single()
      if (!insKeyErr) return { id: inserted.id, keyCode: inserted.key_code }
      if (insKeyErr.code !== '23505') {
        console.error('auto-register-student: insKeyErr (createLicenseKey)', insKeyErr)
        return { error: '系統忙碌，請稍後再試' }
      }
    }
    return { error: '授權碼產生失敗，請重試' }
  }

  if (existing) {
    // A student row can exist without a key_id (e.g. added manually via
    // admin.html without assigning a key yet) — generate one now rather
    // than returning a null key_id/key_code to the client.
    let keyId = existing.key_id as string | null
    let keyCode = existing.key_code as string | null

    if (!keyId) {
      const created = await createLicenseKey()
      if ('error' in created) return jsonResponse({ error: created.error }, 500)
      keyId = created.id
      keyCode = created.keyCode
    } else {
      const { error: updKeyErr } = await sb
        .from('license_keys')
        .update({ expires_at: expiresAtIso })
        .eq('id', keyId)
      if (updKeyErr) {
        console.error('auto-register-student: updKeyErr', updKeyErr)
        return jsonResponse({ error: '系統忙碌，請稍後再試' }, 500)
      }
    }

    const { error: updStudentErr } = await sb
      .from('students')
      .update({
        key_id: keyId,
        key_code: keyCode,
        expires_at: expiresAtIso,
      })
      .eq('id', existing.id)
    if (updStudentErr) {
      console.error('auto-register-student: updStudentErr', updStudentErr)
      return jsonResponse({ error: '系統忙碌，請稍後再試' }, 500)
    }

    return jsonResponse({ key_id: keyId, key_code: keyCode, expires_at: expiresAtIso })
  }

  const created = await createLicenseKey()
  if ('error' in created) return jsonResponse({ error: created.error }, 500)
  const { id: keyId, keyCode } = created

  const { error: insStudentErr } = await sb.from('students').insert({
    name,
    unit_name: unitName,
    employee_id: employeeId,
    key_id: keyId,
    key_code: keyCode,
    expires_at: expiresAtIso,
    is_active: true,
  })
  if (insStudentErr) {
    console.error('auto-register-student: insStudentErr', insStudentErr)
    return jsonResponse({ error: '系統忙碌，請稍後再試' }, 500)
  }

  return jsonResponse({ key_id: keyId, key_code: keyCode, expires_at: expiresAtIso })
})
