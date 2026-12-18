// Registrieren ist vor der ersten Sitzung möglich. Die Funktion prüft den öffentlichen App-Key.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
}

function reply(status: number, message: string) {
  return Response.json({ message }, { status, headers })
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers })
  if (request.method !== "POST") return reply(405, "Bitte verwende das Registrierungsformular.")

  const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}")
  const key = keys.default || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
  if (!key || request.headers.get("apikey") !== key) return reply(401, "Ungültiger App-Schlüssel.")

  const data = await request.json().catch(() => null)
  const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : ""
  const nickname = typeof data?.nickname === "string" ? data.nickname.trim() : ""
  const age = Number(data?.age)
  const password = data?.password
  if (!nickname || nickname.length > 25 || !Number.isInteger(age) || age < 1 || age > 120 ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply(400, "Prüfe E-Mail-Adresse, Anzeigenamen und Alter.")
  }
  if (typeof password !== "string" || [...password].length < 10 ||
      !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return reply(400, "Das Passwort braucht mindestens 10 Zeichen mit Gross- und Kleinbuchstaben und einer Zahl.")
  }
  if (new TextEncoder().encode(password).length > 72) return reply(400, "Das Passwort ist zu lang.")

  const endpoint = new URL("/auth/v1/signup", Deno.env.get("SUPABASE_URL"))
  endpoint.searchParams.set("redirect_to", "https://tauschrauschboerse-production.up.railway.app/")
  const result = await fetch(endpoint, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, data: { nickname, display_name: nickname, age } }),
  })
  if (result.status === 429) return reply(429, "Bitte warte kurz, bevor du es erneut versuchst.")
  if (!result.ok) return reply(400, "Registrierung fehlgeschlagen. Prüfe die Angaben oder melde dich an.")
  const account = await result.json()
  return Response.json({ signedIn: Boolean(account.access_token) }, { headers })
})
