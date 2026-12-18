import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'

const upstream = new URL(process.env.SUPABASE_URL || 'https://kzucvgjvilehibnybjae.supabase.co')
const key = process.env.SUPABASE_PUBLISHABLE_KEY
const origin = new URL(process.env.APP_ORIGIN || (process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN : 'http://localhost:8080'))
if (!key || !key.startsWith('sb_publishable_') || upstream.protocol !== 'https:') {
  throw Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required.')
}
const secure = origin.protocol === 'https:'
const cookie = name => (secure ? '__Host-' : '') + 'tausch_' + name
const makeCookie = (name, value, age) => cookie(name) + '=' + encodeURIComponent(value) +
  '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (secure ? '; Secure' : '')
const assets = new Map(Object.entries({
  'index.html':'text/html; charset=utf-8', 'style.css':'text/css', 'manifest.webmanifest':'application/manifest+json',
  'logo.webp':'image/webp', 'icon192.png':'image/png', 'icon512.png':'image/png',
  'hero.jpg':'image/jpeg', 'lukas.jpg':'image/jpeg',
}))
for (let i=0;i<12;i++) assets.set(i+'.jpg','image/jpeg')
for (const name of ['data','plz','exchange','updates','swiss','qr','community','app','tensorflow','mobilenet','skin','sw']) assets.set(name+'.js','text/javascript; charset=utf-8')

const routes = {
  'offers':['GET','POST','PATCH','DELETE'], 'offer_messages':['GET','POST'], 'exchanges':['GET'],
  'market_profiles':['GET','POST','PATCH'], 'market_reviews':['GET','POST'], 'market_blocks':['GET','POST','DELETE'],
  'market_reports':['GET','POST','PATCH'], 'market_moderators':['GET'], 'rpc/market_exchange':['POST'], 'rpc/review_offer':['POST'],
}
const auth = new Map([
  ['auth/v1/token','POST'], ['auth/v1/recover','POST'], ['auth/v1/user','PUT'], ['auth/v1/logout','POST'],
  ['functions/v1/boerse-signup','POST'],
])
const imagePath = /^storage\/v1\/object\/(public\/)?boerse-images\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/
class HttpError extends Error { constructor(status){super(String(status));this.status=status} }
async function body(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new HttpError(413)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
function json(res,status,obj) {
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(obj))
}
function clearSession(res) {res.setHeader('Set-Cookie',['access','refresh'].map(name=>makeCookie(name,'',0)))}
function identity(user,expires_at) {
  return {user:{id:user.id,user_metadata:{nickname:String(user.user_metadata?.nickname || user.user_metadata?.display_name || '').slice(0,25)}},expires_at}
}
function sessionResponse(res,data) {
  if (!data.access_token || !data.refresh_token || !data.user?.id) throw new HttpError(502)
  const ttl = Math.min(3600, Math.max(1, Number(data.expires_in)||3600))
  res.setHeader('Set-Cookie',[makeCookie('access',data.access_token,ttl),makeCookie('refresh',data.refresh_token,2592000)])
  json(res,200,identity(data.user,Math.floor(Date.now()/1000)+ttl))
}
async function proxy(req,res,url) {
  const path=url.pathname.slice(5)
  const method=req.method
  const image=imagePath.exec(path)
  const allowed = auth.get(path)===method || Object.hasOwn(routes,path.slice(8)) && path.startsWith('rest/v1/') && routes[path.slice(8)].includes(method) ||
    image && method===(image[1]?'GET':'POST') || path==='storage/v1/object/boerse-images' && method==='DELETE' ||
    ['session','session/recovery'].includes(path) && method==='POST'
  if (!allowed) throw new HttpError(404)
  if (method!=='GET' && req.headers.origin!==origin.origin) throw new HttpError(403)
  const cookies=Object.fromEntries((req.headers.cookie||'').split(/;\s*/).map(s=>s.split('=')))
  const access=cookies[cookie('access')]
  const refresh=cookies[cookie('refresh')]
  const login = path==='auth/v1/token' && url.searchParams.get('grant_type')==='password'
  const recovery = path==='session/recovery';
  const renew = recovery || path==='session' || path==='auth/v1/token' && url.searchParams.get('grant_type')==='refresh_token'
  if (renew && !recovery && !refresh) {if (path==='session') return json(res,200,null);throw new HttpError(401)}
  if (path==='auth/v1/token' && !login && !renew) throw new HttpError(400)
  const guestWrite=login||renew||path==='functions/v1/boerse-signup'||path==='auth/v1/recover'
  if (method!=='GET' && !guestWrite && !access) {
    if (path==='auth/v1/logout') {clearSession(res);return json(res,200,null)}
    throw new HttpError(401)
  }
  if (path==='session' && access) {
    const response=await fetch(new URL('/auth/v1/user',upstream),{headers:{apikey:key,Authorization:'Bearer '+access},signal:AbortSignal.timeout(6000),redirect:'error'})
    if (response.ok) {
      const payload=JSON.parse(Buffer.from(access.split('.')[1],'base64url'))
      if (payload.exp > Math.floor(Date.now()/1000)+45) return json(res,200,identity(await response.json(),payload.exp))
    }
    if (response.status>=500) throw new HttpError(502)
  }
  let destination = new URL('/'+path+url.search,upstream)
  const headers = {apikey:key}
  if (access && !guestWrite) headers.Authorization='Bearer '+access
  if (req.headers.prefer && path.startsWith('rest/v1/')) headers.Prefer=req.headers.prefer
  let data=method==='GET'?undefined:await body(req,image?5*1024*1024:65536)
  if (renew) {
    destination=new URL('/auth/v1/token?grant_type=refresh_token',upstream)
    let token = refresh
    if (recovery) {
      try { token = JSON.parse(data).refresh_token } catch { throw new HttpError(400) }
      if (typeof token!=='string'||token.length>256||token.length<8) throw new HttpError(400)
    }
    data=JSON.stringify({refresh_token:token})
  }
  if (image && !image[1]) {
    if(data.length<4||data[0]!==255||data[1]!==216||data[2]!==255) throw new HttpError(415)
    headers['Content-Type']='image/jpeg'
  } else if (data?.length) headers['Content-Type']='application/json'
  if(path==='auth/v1/recover') destination.searchParams.set('redirect_to',origin.origin+'/')
  if(path==='auth/v1/logout') {
    clearSession(res)
    destination.searchParams.set('scope','local')
  }
  if(path==='auth/v1/user') {
    let value
    try {value=JSON.parse(data)} catch {throw new HttpError(400)}
    if (typeof value.password!=='string'||value.password.length<10||Buffer.byteLength(value.password)>72||
        !/[a-z]/.test(value.password)||!/[A-Z]/.test(value.password)||!/[0-9]/.test(value.password)) throw new HttpError(400)
    data=JSON.stringify({password:value.password})
  }
  const response=await fetch(destination,{method:renew?'POST':method,headers,body:data?.length?data:undefined,signal:AbortSignal.timeout(12000),redirect:'error'})
  if ((login||renew) && response.ok) return sessionResponse(res,await response.json())
  if (path==='auth/v1/logout' || renew && [400,401,403].includes(response.status)) clearSession(res)
  if (path==='session' && [400,401,403].includes(response.status)) return json(res,200,null)
  res.writeHead(response.status,{'Cache-Control':image?.[1]?'public, max-age=300':'no-store',
    'Content-Type':image?.[1]&&response.ok?'image/jpeg':'application/json'})
  res.end(Buffer.from(await response.arrayBuffer()))
}
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
createServer(async(req,res)=>{
  const requestId=randomUUID()
  res.setHeader('X-Request-Id',requestId)
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',csp)
  try{
    const url=new URL(req.url,origin)
    if(url.pathname==='/healthz' && req.method==='GET') return json(res,200,{status:'ok'})
    if(url.pathname.startsWith('/api/')) return await proxy(req,res,url)
    const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
    if(!assets.has(name)||!['GET','HEAD'].includes(req.method)) throw new HttpError(404)
    const bytes=await readFile(new URL('./'+name,import.meta.url))
    res.writeHead(200,{'Content-Type':assets.get(name),'Cache-Control':'no-cache','Content-Length':bytes.length})
    res.end(req.method==='HEAD'?undefined:bytes)
  }catch(error){
    const status=error instanceof HttpError?error.status:502
    if(status>=500) console.error(JSON.stringify({event:'request_failed',status,requestId}))
    if(!res.headersSent) json(res,status,{message:'Anfrage fehlgeschlagen.'})
    else res.end()
  }
}).listen(Number(process.env.PORT||8080),'0.0.0.0')
