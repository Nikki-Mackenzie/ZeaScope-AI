import { useState, useEffect, useRef } from "react"
import axios from "axios"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  AreaChart, Area, CartesianGrid,
  PieChart, Pie, Cell,
} from "recharts"

// ─── Theme ────────────────────────────────────────────────────────────────────

const T = {
  bg:           "#050c05",
  surface:      "#0a130a",
  surfaceHigh:  "#0f1a0f",
  border:       "#142414",
  borderHigh:   "#1e3a1e",
  accent:       "#a3e635",
  accentDim:    "#4ade80",
  accentGlow:   "rgba(163,230,53,0.15)",
  muted:        "#4a7a4a",
  mutedLow:     "#2a4a2a",
  text:         "#d1e8d1",
  textDim:      "#7a9e7a",
  danger:       "#ef4444",
  dangerDim:    "rgba(239,68,68,0.12)",
  dangerBorder: "rgba(239,68,68,0.3)",
  warn:         "#f97316",
}

const DISEASE_COLORS = {
  corn_rust:   "#ef4444",
  leaf_blight: "#f97316",
  leaf_spot:   "#eab308",
  healthy:     "#a3e635",
}

const DISEASE_LABELS = {
  corn_rust:   "Corn Rust",
  leaf_blight: "Leaf Blight",
  leaf_spot:   "Leaf Spot",
  healthy:     "Healthy",
}

const NAV_ITEMS = ["Live Feed", "Analytics", "Detection Log", "System"]
const POLL_MS   = 2000

// ─── Axios interceptor ────────────────────────────────────────────────────────

axios.interceptors.request.use(cfg => {
  const t = sessionStorage.getItem("zea_token")
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})

// ─── Utilities ────────────────────────────────────────────────────────────────

const fmt = ts => {
  if (!ts) return "—"
  const [d, t] = ts.split("_")
  if (!d || !t) return ts
  return `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}  ${t.slice(0,2)}:${t.slice(2,4)}:${t.slice(4,6)}`
}

const fmtTime = ts => {
  if (!ts) return "—"
  const t = ts.split("_")[1]
  if (!t) return "—"
  return `${t.slice(0,2)}:${t.slice(2,4)}:${t.slice(4,6)}`
}

const dur = s => {
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`
}

const sevLabel = cls => {
  if (!cls || cls==="—") return "—"
  if (cls==="healthy")     return "HEALTHY"
  if (cls==="leaf_blight") return "HIGH"
  if (cls==="corn_rust")   return "MEDIUM"
  return "LOW"
}

const sevColor = sev => {
  if (sev==="HEALTHY") return { bg:"rgba(163,230,53,0.10)", border:"rgba(163,230,53,0.3)", text:"#a3e635" }
  if (sev==="HIGH")    return { bg:"rgba(239,68,68,0.10)",  border:"rgba(239,68,68,0.3)",  text:"#fca5a5" }
  if (sev==="MEDIUM")  return { bg:"rgba(234,179,8,0.10)",  border:"rgba(234,179,8,0.3)",  text:"#fde047" }
  if (sev==="LOW")     return { bg:"rgba(74,222,128,0.10)", border:"rgba(74,222,128,0.3)", text:"#86efac" }
  return { bg:"transparent", border:"transparent", text:T.muted }
}

const canControl = role => role==="admin" || role==="operator"

// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatusDot({ active }) {
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}>
      <span style={{ width:7, height:7, borderRadius:"50%", background:active?T.accent:T.danger, boxShadow:active?"0 0 0 3px rgba(163,230,53,0.2)":"none", animation:active?"pulse 2s infinite":"none", display:"inline-block", flexShrink:0 }} />
      <span style={{ color:active?T.accent:T.danger, fontSize:11, fontFamily:"monospace", letterSpacing:1 }}>{active?"ONLINE":"OFFLINE"}</span>
    </span>
  )
}

function KpiCard({ label, value, sub, accent }) {
  return (
    <div style={{ background:T.surface, border:`1px solid ${accent?accent+"30":T.border}`, borderRadius:10, padding:"20px 24px", display:"flex", flexDirection:"column", gap:4, flex:1, minWidth:130, boxShadow:accent?`0 0 24px ${accent}0a`:"none" }}>
      <span style={{ fontSize:10, letterSpacing:2, color:T.muted, textTransform:"uppercase", fontFamily:"monospace" }}>{label}</span>
      <span style={{ fontSize:30, fontWeight:700, color:accent||T.text, fontFamily:"'Space Mono',monospace", lineHeight:1.15 }}>{value}</span>
      {sub && <span style={{ fontSize:10, color:T.muted, fontFamily:"monospace" }}>{sub}</span>}
    </div>
  )
}

function Card({ title, children, right }) {
  return (
    <div style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:12, overflow:"hidden" }}>
      <div style={{ padding:"14px 24px", borderBottom:`1px solid ${T.border}`, display:"flex", justifyContent:"space-between", alignItems:"center", background:T.surfaceHigh }}>
        <span style={{ fontSize:10, fontWeight:600, letterSpacing:2.5, textTransform:"uppercase", color:T.muted, fontFamily:"monospace" }}>{title}</span>
        {right}
      </div>
      <div style={{ padding:24 }}>{children}</div>
    </div>
  )
}

function Btn({ label, onClick, variant }) {
  const c = variant==="danger"
    ? { bg:T.dangerDim,  border:T.dangerBorder,  color:"#fca5a5" }
    : { bg:T.accentGlow, border:`${T.accent}40`, color:T.accent  }
  return (
    <button onClick={onClick} style={{ background:c.bg, border:`1px solid ${c.border}`, borderRadius:7, color:c.color, fontFamily:"monospace", fontSize:11, letterSpacing:1.5, padding:"9px 20px", cursor:"pointer", textTransform:"uppercase", transition:"opacity 0.15s" }}
      onMouseEnter={e=>e.currentTarget.style.opacity="0.6"}
      onMouseLeave={e=>e.currentTarget.style.opacity="1"}
    >{label}</button>
  )
}

function AlertBanner({ detections }) {
  const high = detections.filter(d=>d.class==="leaf_blight"&&d.confidence>0.85)
  if (!high.length) return null
  return (
    <div style={{ background:T.dangerDim, border:`1px solid ${T.dangerBorder}`, borderRadius:8, padding:"11px 20px", display:"flex", alignItems:"center", gap:12, animation:"fadeIn 0.3s ease" }}>
      <span style={{ width:7, height:7, borderRadius:"50%", background:T.danger, animation:"pulse 1s infinite", display:"inline-block", flexShrink:0 }} />
      <span style={{ fontFamily:"monospace", fontSize:12, color:"#fca5a5" }}>
        HIGH SEVERITY — Leaf Blight detected at {(high[0].confidence*100).toFixed(1)}% confidence — immediate field inspection recommended
      </span>
    </div>
  )
}

function Empty({ msg }) {
  return <div style={{ color:T.muted, fontFamily:"monospace", fontSize:12, padding:"8px 0" }}>{msg}</div>
}

const TH = { textAlign:"left", padding:"9px 16px", fontSize:10, color:T.muted, fontFamily:"monospace", letterSpacing:1.5, textTransform:"uppercase", borderBottom:`1px solid ${T.border}`, whiteSpace:"nowrap", background:T.surfaceHigh }
const TD = { padding:"10px 16px", borderBottom:`1px solid ${T.border}` }

// ─── Session Summary Banner ───────────────────────────────────────────────────

function SessionSummary({ history, totalProcessed }) {
  const all        = history.flatMap(h=>h.detections||[])
  const diseased   = all.filter(d=>d.class!=="healthy").length
  const healthyPct = all.length ? Math.round(all.filter(d=>d.class==="healthy").length/all.length*100) : 0
  const topDisease = Object.entries(
    all.filter(d=>d.class!=="healthy").reduce((a,d)=>{ a[d.class]=(a[d.class]||0)+1; return a },{})
  ).sort((a,b)=>b[1]-a[1])[0]

  return (
    <div style={{ background:`linear-gradient(135deg,${T.accentGlow},rgba(163,230,53,0.05))`, border:`1px solid ${T.accent}30`, borderRadius:10, padding:"18px 24px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:16, animation:"fadeIn 0.5s ease" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12 }}>
        <span style={{ width:8, height:8, borderRadius:"50%", background:T.accent, display:"inline-block" }} />
        <span style={{ fontFamily:"monospace", fontSize:12, color:T.accent, letterSpacing:1, fontWeight:700 }}>SCAN COMPLETE</span>
      </div>
      <div style={{ display:"flex", gap:32, flexWrap:"wrap" }}>
        {[
          { label:"Images Processed", value:totalProcessed },
          { label:"Diseases Detected", value:diseased },
          { label:"Field Health",      value:`${healthyPct}%` },
          { label:"Primary Threat",    value:topDisease ? DISEASE_LABELS[topDisease[0]]||topDisease[0] : "None" },
        ].map(s=>(
          <div key={s.label} style={{ textAlign:"center" }}>
            <div style={{ fontSize:18, fontWeight:700, color:T.accent, fontFamily:"'Space Mono',monospace" }}>{s.value}</div>
            <div style={{ fontSize:9, color:T.muted, fontFamily:"monospace", letterSpacing:1.5, textTransform:"uppercase", marginTop:2 }}>{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Severity Bar ─────────────────────────────────────────────────────────────

function SeverityBar({ history }) {
  const all = history.flatMap(h=>h.detections||[])
  if (!all.length) return null
  const counts = { HIGH:0, MEDIUM:0, LOW:0, HEALTHY:0 }
  all.forEach(d=>{ const s=sevLabel(d.class); if(counts[s]!==undefined) counts[s]++ })
  const total = all.length
  const segs  = [
    { key:"HIGH",    color:T.danger,  label:"High"    },
    { key:"MEDIUM",  color:"#eab308", label:"Medium"  },
    { key:"LOW",     color:"#4ade80", label:"Low"     },
    { key:"HEALTHY", color:T.accent,  label:"Healthy" },
  ].filter(s=>counts[s.key]>0)

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      <div style={{ display:"flex", height:6, borderRadius:6, overflow:"hidden", gap:1 }}>
        {segs.map(s=>(
          <div key={s.key} style={{ flex:counts[s.key]/total, background:s.color, transition:"flex 0.4s ease" }} />
        ))}
      </div>
      <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
        {segs.map(s=>(
          <span key={s.key} style={{ display:"inline-flex", alignItems:"center", gap:5 }}>
            <span style={{ width:6, height:6, borderRadius:"50%", background:s.color, display:"inline-block" }} />
            <span style={{ fontSize:10, fontFamily:"monospace", color:T.textDim }}>{s.label} ({counts[s.key]})</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// ─── Chart Tooltips ───────────────────────────────────────────────────────────

function BarTip({ active, payload }) {
  if (!active||!payload?.length) return null
  const d = payload[0]; const color = DISEASE_COLORS[d.payload.name]||T.accent
  return (
    <div style={{ background:T.surfaceHigh, border:`1px solid ${T.borderHigh}`, borderRadius:8, padding:"10px 14px", fontFamily:"monospace" }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
        <span style={{ width:8, height:8, borderRadius:"50%", background:color, display:"inline-block" }} />
        <span style={{ fontSize:11, color:T.textDim }}>{DISEASE_LABELS[d.payload.name]||d.payload.name}</span>
      </div>
      <span style={{ fontSize:18, fontWeight:700, color }}>{d.value}</span>
      <span style={{ fontSize:11, color:T.muted }}> detections</span>
    </div>
  )
}

function AreaTip({ active, payload }) {
  if (!active||!payload?.length) return null
  return (
    <div style={{ background:T.surfaceHigh, border:`1px solid ${T.borderHigh}`, borderRadius:8, padding:"10px 14px", fontFamily:"monospace" }}>
      <div style={{ fontSize:9, color:T.muted, letterSpacing:1.5, textTransform:"uppercase", marginBottom:4 }}>Avg Confidence</div>
      <span style={{ fontSize:20, fontWeight:700, color:T.accent }}>{payload[0].value}%</span>
      <div style={{ fontSize:10, color:T.muted, marginTop:4 }}>{payload[0].payload.time}</div>
    </div>
  )
}

function ScanTip({ active, payload }) {
  if (!active||!payload?.length) return null
  return (
    <div style={{ background:T.surfaceHigh, border:`1px solid ${T.borderHigh}`, borderRadius:8, padding:"10px 14px", fontFamily:"monospace" }}>
      <div style={{ fontSize:9, color:T.muted, letterSpacing:1.5, textTransform:"uppercase", marginBottom:4 }}>{payload[0].payload.time}</div>
      <span style={{ fontSize:18, fontWeight:700, color:"#a78bfa" }}>{payload[0].value}</span>
      <span style={{ fontSize:11, color:T.muted }}> detections</span>
    </div>
  )
}

function DonutTip({ active, payload }) {
  if (!active||!payload?.length) return null
  const d = payload[0]; const color = DISEASE_COLORS[d.name]||T.accent
  return (
    <div style={{ background:T.surfaceHigh, border:`1px solid ${T.borderHigh}`, borderRadius:8, padding:"10px 14px", fontFamily:"monospace" }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
        <span style={{ width:8, height:8, borderRadius:"50%", background:color, display:"inline-block" }} />
        <span style={{ fontSize:11, color:T.textDim }}>{DISEASE_LABELS[d.name]||d.name}</span>
      </div>
      <span style={{ fontSize:18, fontWeight:700, color }}>{d.value}</span>
      <span style={{ fontSize:11, color:T.muted }}> detected</span>
    </div>
  )
}

function GradDefs() {
  return (
    <defs>
      {Object.entries(DISEASE_COLORS).map(([cls,color])=>(
        <linearGradient key={cls} id={`grad-${cls}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={color} stopOpacity={0.95} />
          <stop offset="100%" stopColor={color} stopOpacity={0.45} />
        </linearGradient>
      ))}
      <linearGradient id="grad-purple" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stopColor="#a78bfa" stopOpacity={0.95} />
        <stop offset="100%" stopColor="#a78bfa" stopOpacity={0.4}  />
      </linearGradient>
    </defs>
  )
}

// ─── Login Page ───────────────────────────────────────────────────────────────

function LoginPage({ onLogin }) {
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)
  const [showDemo, setShowDemo] = useState(false)

  const submit = async () => {
    if (!email||!password) { setError("Please enter your email and password"); return }
    setLoading(true); setError("")
    try {
      const res = await axios.post("/api/auth/login", { email, password })
      sessionStorage.setItem("zea_token", res.data.access_token)
      onLogin({ role:res.data.role, name:res.data.name, email })
    } catch(err) {
      setError(err.response?.data?.detail||"Invalid email or password")
    } finally { setLoading(false) }
  }

  const inp = { width:"100%", background:"transparent", border:`1px solid ${T.border}`, borderRadius:8, padding:"13px 16px", color:T.text, fontFamily:"'Space Mono',monospace", fontSize:12, outline:"none", transition:"border-color 0.2s, box-shadow 0.2s", letterSpacing:0.5 }

  return (
    <div style={{ minHeight:"100vh", background:T.bg, display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Syne',sans-serif", position:"relative", overflow:"hidden" }}>
      <div style={{ position:"fixed", top:"50%", left:"50%", transform:"translate(-50%,-50%)", width:700, height:700, borderRadius:"50%", background:`radial-gradient(circle,rgba(163,230,53,0.07) 0%,transparent 70%)`, pointerEvents:"none" }} />
      <div style={{ position:"fixed", inset:0, backgroundImage:`linear-gradient(${T.border}88 1px,transparent 1px),linear-gradient(90deg,${T.border}88 1px,transparent 1px)`, backgroundSize:"48px 48px", opacity:0.5, pointerEvents:"none" }} />

      <div style={{ position:"relative", zIndex:1, width:"100%", maxWidth:400, padding:"0 24px", animation:"fadeUp 0.5s ease" }}>
        <div style={{ textAlign:"center", marginBottom:44 }}>
          <div style={{ width:56, height:56, borderRadius:16, background:`linear-gradient(135deg,${T.accent},#65a30d)`, display:"inline-flex", alignItems:"center", justifyContent:"center", fontSize:24, fontWeight:800, color:"#050c05", fontFamily:"'Space Mono',monospace", boxShadow:`0 0 0 1px ${T.accent}30, 0 0 40px rgba(163,230,53,0.2)`, marginBottom:20 }}>Z</div>
          <div style={{ fontSize:22, fontWeight:800, letterSpacing:3, textTransform:"uppercase", color:T.text, lineHeight:1 }}>ZeaScope AI</div>
          <div style={{ fontSize:10, color:T.muted, letterSpacing:3.5, fontFamily:"monospace", textTransform:"uppercase", marginTop:8 }}>Field Intelligence System</div>
        </div>

        <div style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:16, padding:"36px 32px", boxShadow:`0 32px 64px rgba(0,0,0,0.4), 0 0 0 1px ${T.borderHigh}` }}>
          <div style={{ fontSize:13, color:T.textDim, marginBottom:32, letterSpacing:0.3, lineHeight:1.5 }}>Sign in to access the monitoring dashboard</div>

          <div style={{ marginBottom:18 }}>
            <label style={{ display:"block", fontSize:10, fontFamily:"monospace", color:T.muted, letterSpacing:2.5, textTransform:"uppercase", marginBottom:8 }}>Email Address</label>
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} placeholder="you@zeascope.ai" style={inp}
              onFocus={e=>{ e.target.style.borderColor=T.accent; e.target.style.boxShadow=`0 0 0 3px ${T.accentGlow}` }}
              onBlur={e=>{ e.target.style.borderColor=T.border; e.target.style.boxShadow="none" }} />
          </div>

          <div style={{ marginBottom:28 }}>
            <label style={{ display:"block", fontSize:10, fontFamily:"monospace", color:T.muted, letterSpacing:2.5, textTransform:"uppercase", marginBottom:8 }}>Password</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} placeholder="••••••••••" style={inp}
              onFocus={e=>{ e.target.style.borderColor=T.accent; e.target.style.boxShadow=`0 0 0 3px ${T.accentGlow}` }}
              onBlur={e=>{ e.target.style.borderColor=T.border; e.target.style.boxShadow="none" }} />
          </div>

          {error && <div style={{ background:T.dangerDim, border:`1px solid ${T.dangerBorder}`, borderRadius:8, padding:"10px 14px", fontFamily:"monospace", fontSize:12, color:"#fca5a5", marginBottom:20 }}>{error}</div>}

          <button onClick={submit} disabled={loading} style={{ width:"100%", padding:"14px", background:loading?T.mutedLow:`linear-gradient(135deg,${T.accent}22,${T.accent}12)`, border:`1px solid ${loading?T.mutedLow:T.accent}`, borderRadius:9, color:loading?T.muted:T.accent, fontFamily:"monospace", fontSize:11, letterSpacing:2.5, textTransform:"uppercase", cursor:loading?"not-allowed":"pointer", transition:"all 0.2s", fontWeight:700, boxShadow:loading?"none":`0 0 20px ${T.accentGlow}` }}
            onMouseEnter={e=>{ if(!loading) e.currentTarget.style.background=`linear-gradient(135deg,${T.accent}35,${T.accent}20)` }}
            onMouseLeave={e=>{ if(!loading) e.currentTarget.style.background=`linear-gradient(135deg,${T.accent}22,${T.accent}12)` }}
          >{loading?"Authenticating...":"Sign In"}</button>
        </div>

        <div style={{ marginTop:20, textAlign:"center" }}>
          <button onClick={()=>setShowDemo(v=>!v)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, fontFamily:"monospace", color:T.muted, letterSpacing:1, textDecoration:"underline", textUnderlineOffset:3 }}>
            {showDemo?"Hide demo accounts":"Demo access"}
          </button>
        </div>

        {showDemo && (
          <div style={{ marginTop:12, background:`${T.surfaceHigh}cc`, border:`1px solid ${T.border}`, borderRadius:10, padding:"16px 20px", animation:"fadeIn 0.25s ease" }}>
            <div style={{ fontSize:9, fontFamily:"monospace", color:T.mutedLow, letterSpacing:2.5, textTransform:"uppercase", marginBottom:12 }}>Select an account</div>
            {[
              { role:"Admin",    email:"admin@zeascope.ai",    pass:"zeascope2026" },
              { role:"Operator", email:"operator@zeascope.ai", pass:"operator2026" },
              { role:"Viewer",   email:"viewer@zeascope.ai",   pass:"viewer2026"   },
            ].map(c=>(
              <button key={c.role} onClick={()=>{ setEmail(c.email); setPassword(c.pass); setShowDemo(false) }} style={{ display:"flex", width:"100%", justifyContent:"space-between", alignItems:"center", background:"none", border:`1px solid ${T.border}`, borderRadius:7, padding:"10px 14px", marginBottom:8, cursor:"pointer", transition:"border-color 0.15s, background 0.15s" }}
                onMouseEnter={e=>{ e.currentTarget.style.borderColor=T.accent; e.currentTarget.style.background=T.accentGlow }}
                onMouseLeave={e=>{ e.currentTarget.style.borderColor=T.border;  e.currentTarget.style.background="none" }}
              >
                <span style={{ fontFamily:"monospace", fontSize:11, color:T.accent, letterSpacing:1 }}>{c.role}</span>
                <span style={{ fontFamily:"monospace", fontSize:11, color:T.textDim }}>{c.email}</span>
              </button>
            ))}
          </div>
        )}

        <div style={{ textAlign:"center", marginTop:28, fontSize:9, fontFamily:"monospace", color:T.mutedLow, letterSpacing:2, textTransform:"uppercase" }}>
          ZeaScope AI · Secured with JWT
        </div>
      </div>
    </div>
  )
}

// ─── Live Feed Page ───────────────────────────────────────────────────────────

function LiveFeedPage({ latest, status, imageKey, role, startProducer, startConsumer, stopSystem, totalProcessed, sessionCount, history, scanComplete }) {
  const det = latest?.detections||[]
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24, animation:"fadeIn 0.2s ease" }}>
      {det.length>0 && <AlertBanner detections={det} />}
      {scanComplete && <SessionSummary history={history} totalProcessed={totalProcessed} />}

      {canControl(role) && (
        <Card title="System Control">
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:16 }}>
            <span style={{ fontSize:12, color:T.muted, fontFamily:"monospace" }}>Manage the producer and consumer pipeline</span>
            <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
              <Btn label="Start Producer" onClick={startProducer} />
              <Btn label="Start Consumer" onClick={startConsumer} />
              <Btn label="Stop System"    onClick={stopSystem} variant="danger" />
            </div>
          </div>
        </Card>
      )}

      <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
        <KpiCard label="Images Processed" value={totalProcessed}    sub="all time" accent={T.accent} />
        <KpiCard label="Session Scans" value={sessionCount}       sub="since login" accent="#4ade80" />
        <KpiCard label="Producer" value={status?.producer_running?"ON":"OFF"} accent={status?.producer_running?T.accent:T.danger} />
        <KpiCard label="Consumer" value={status?.consumer_running?"ON":"OFF"} accent={status?.consumer_running?T.accent:T.danger} />
        <KpiCard label="Detections" value={det.length} sub="current frame" accent={T.warn} />
      </div>

      {history.length>0 && (
        <Card title="Session Severity Breakdown">
          <SeverityBar history={history} />
        </Card>
      )}

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
        <Card title="Live Feed" right={status?.consumer_running&&(
          <span style={{ display:"flex", alignItems:"center", gap:6, fontSize:10, fontFamily:"monospace", color:T.accent }}>
            <span style={{ width:6, height:6, borderRadius:"50%", background:T.accent, animation:"pulse 1.5s infinite", display:"inline-block" }} />
            LIVE
          </span>
        )}>
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {latest?.image_url ? (
              <img key={imageKey} src={`/api/latest_image_view?token=${sessionStorage.getItem("zea_token")}&filename=${latest.image_filename}&t=${imageKey}`} alt="Latest detection"
                style={{ width:"100%", borderRadius:8, border:`1px solid ${T.borderHigh}`, animation:"fadeIn 0.35s ease" }} />
            ) : (
              <div style={{ width:"100%", aspectRatio:"4/3", borderRadius:8, background:`linear-gradient(90deg,${T.border} 25%,${T.borderHigh} 50%,${T.border} 75%)`, backgroundSize:"800px 100%", animation:"shimmer 1.6s infinite linear", display:"flex", alignItems:"center", justifyContent:"center", color:T.muted, fontFamily:"monospace", fontSize:12 }}>
                Awaiting feed...
              </div>
            )}
            <div style={{ display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontSize:11, fontFamily:"monospace", color:T.muted }}>{latest?.image_filename||"—"}</span>
              <span style={{ fontSize:11, fontFamily:"monospace", color:T.muted }}>{fmt(latest?.timestamp)}</span>
            </div>
          </div>
        </Card>

        <Card title="Current Frame Detections">
          {det.length===0 ? (
            <div style={{ color:T.accent, fontFamily:"monospace", fontSize:13 }}>No disease detected in current frame</div>
          ) : (
            <table style={{ width:"100%", borderCollapse:"collapse" }}>
              <thead><tr>{["Class","Confidence","Severity","Bounding Box"].map(h=><th key={h} style={TH}>{h}</th>)}</tr></thead>
              <tbody>
                {det.map((d,i)=>{ const sev=sevLabel(d.class); const sc=sevColor(sev); return (
                  <tr key={i}>
                    <td style={TD}><span style={{ display:"inline-flex", alignItems:"center", gap:8 }}><span style={{ width:7, height:7, borderRadius:"50%", background:DISEASE_COLORS[d.class]||T.text, display:"inline-block", flexShrink:0 }} /><span style={{ fontFamily:"monospace", fontSize:12, color:DISEASE_COLORS[d.class]||T.text }}>{d.class}</span></span></td>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:12, color:T.text }}>{(d.confidence*100).toFixed(1)}%</td>
                    <td style={TD}><span style={{ fontSize:10, fontFamily:"monospace", letterSpacing:1, padding:"3px 8px", borderRadius:4, background:sc.bg, color:sc.text, border:`1px solid ${sc.border}` }}>{sev}</span></td>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.muted }}>[{d.bbox.join(", ")}]</td>
                  </tr>
                )})}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  )
}

// ─── Analytics Page ───────────────────────────────────────────────────────────

function AnalyticsPage({ history }) {
  const all         = history.flatMap(h=>h.detections||[])
  const classCounts = Object.entries(all.reduce((a,d)=>{ a[d.class]=(a[d.class]||0)+1; return a },{}))
                             .map(([name,count])=>({ name,count }))
                             .sort((a,b)=>b.count-a.count)

  const trend = history.map((h,i)=>({
    index: i+1,
    time:  fmtTime(h.timestamp),
    avg:   h.detections.length ? +(h.detections.reduce((s,d)=>s+d.confidence,0)/h.detections.length*100).toFixed(1) : 0,
  }))

  const totalDis = all.filter(d=>d.class!=="healthy").length
  const healthyCt= all.filter(d=>d.class==="healthy").length
  const cleanFr  = history.filter(h=>h.detections.length===0).length
  const hPct     = all.length ? Math.round(healthyCt/all.length*100) : 0
  const dominant = classCounts[0]
  const domTotal = classCounts.reduce((s,c)=>s+c.count,0)
  const domPct   = dominant&&domTotal ? (dominant.count/domTotal*100) : 0
  const axTick   = { fill:T.muted, fontSize:10, fontFamily:"monospace" }

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24, animation:"fadeIn 0.2s ease" }}>
      <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>
        <KpiCard label="Total Scans"        value={history.length}   accent={T.accent}    />
        <KpiCard label="Diseases Found"     value={totalDis}         accent={T.danger}    />
        <KpiCard label="Healthy Detections" value={healthyCt}        accent={T.accentDim} />
        <KpiCard label="Clean Frames"       value={cleanFr}          accent="#a78bfa"     sub="no detections" />
        <KpiCard label="Field Health"       value={`${hPct}%`}       accent={T.accent}    sub="of all detections" />
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:24 }}>

        <Card title="Detection Breakdown">
          {classCounts.length===0 ? <Empty msg="No data yet — start the system" /> : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={classCounts} barSize={28} margin={{ top:8, right:8, left:-20, bottom:0 }}>
                <GradDefs />
                <CartesianGrid stroke={T.border} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ ...axTick, fontSize:9 }} axisLine={false} tickLine={false} tickFormatter={n=>DISEASE_LABELS[n]?.split(" ")[0]||n} />
                <YAxis tick={axTick} axisLine={false} tickLine={false} />
                <Tooltip content={<BarTip />} cursor={{ fill:`${T.accent}08` }} />
                <Bar dataKey="count" radius={[5,5,0,0]} isAnimationActive animationDuration={800}>
                  {classCounts.map((e,i)=><Cell key={i} fill={`url(#grad-${e.name})`} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Confidence Trend">
          {trend.length<2 ? <Empty msg="Awaiting more scans..." /> : (
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={trend} margin={{ top:8, right:8, left:-20, bottom:0 }}>
                <defs>
                  <linearGradient id="area-accent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={T.accent} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={T.accent} stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={T.border} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" tick={{ ...axTick, fontSize:9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis domain={[0,100]} tick={axTick} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} />
                <Tooltip content={<AreaTip />} cursor={{ stroke:T.accent, strokeWidth:1, strokeDasharray:"4 4" }} />
                <Area type="monotone" dataKey="avg" stroke={T.accent} strokeWidth={2} fill="url(#area-accent)" dot={false} activeDot={{ r:5, fill:T.accent, strokeWidth:0 }} isAnimationActive animationDuration={900} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Class Distribution">
          {classCounts.length===0 ? <Empty msg="No data yet" /> : (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={classCounts} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={76} paddingAngle={3} startAngle={90} endAngle={-270} isAnimationActive animationDuration={900}>
                    {classCounts.map((e,i)=><Cell key={i} fill={DISEASE_COLORS[e.name]||T.accent} stroke="none" />)}
                  </Pie>
                  {dominant && (
                    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central">
                      <tspan x="50%" dy="-8" style={{ fontSize:14, fontWeight:700, fill:DISEASE_COLORS[dominant.name]||T.accent, fontFamily:"monospace" }}>{Math.round(domPct)}%</tspan>
                      <tspan x="50%" dy="20" style={{ fontSize:9, fill:T.muted, fontFamily:"monospace", letterSpacing:1 }}>{(DISEASE_LABELS[dominant.name]||dominant.name).toUpperCase()}</tspan>
                    </text>
                  )}
                  <Tooltip content={<DonutTip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 14px", marginTop:4 }}>
                {classCounts.map(e=>(
                  <span key={e.name} style={{ display:"inline-flex", alignItems:"center", gap:5 }}>
                    <span style={{ width:6, height:6, borderRadius:"50%", background:DISEASE_COLORS[e.name]||T.accent, display:"inline-block" }} />
                    <span style={{ fontSize:10, fontFamily:"monospace", color:T.textDim }}>{DISEASE_LABELS[e.name]||e.name} ({e.count})</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card title="Detections Per Scan">
        {history.length<2 ? <Empty msg="Awaiting more scans..." /> : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={history.map((h,i)=>({ index:i+1, time:fmtTime(h.timestamp), count:h.detections.length }))} barSize={12} margin={{ top:8, right:8, left:-20, bottom:0 }}>
              <defs>
                <linearGradient id="grad-purple" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#a78bfa" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#a78bfa" stopOpacity={0.4}  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={T.border} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" tick={{ ...axTick, fontSize:9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={axTick} axisLine={false} tickLine={false} />
              <Tooltip content={<ScanTip />} cursor={{ fill:`${T.accent}08` }} />
              <Bar dataKey="count" fill="url(#grad-purple)" radius={[4,4,0,0]} isAnimationActive animationDuration={700} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  )
}

// ─── Detection Log Page ───────────────────────────────────────────────────────

function DetectionLogPage({ history }) {
  const rows = [...history].reverse().flatMap((scan,si)=>
    scan.detections.length===0
      ? [{ key:`${si}-clean`, ts:scan.timestamp, img:scan.image_filename||"—", cls:null, conf:null, bbox:null, clean:true }]
      : scan.detections.map((d,di)=>({ key:`${si}-${di}`, ts:scan.timestamp, img:scan.image_filename||"—", cls:d.class, conf:d.confidence, bbox:d.bbox, clean:false }))
  )

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24, animation:"fadeIn 0.2s ease" }}>
      <Card title="Detection History" right={<span style={{ fontSize:11, fontFamily:"monospace", color:T.muted }}>{rows.length} records · last 30 scans</span>}>
        {rows.length===0 ? <Empty msg="No history yet — start the system to begin scanning" /> : (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse" }}>
              <thead><tr>{["Timestamp","Image","Class","Confidence","Severity","Bounding Box"].map(h=><th key={h} style={TH}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((row,i)=>{ const sev=row.cls?sevLabel(row.cls):"—"; const sc=sevColor(sev); return (
                  <tr key={row.key} style={{ background:i%2===0?"transparent":`${T.surfaceHigh}80` }}>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.muted, whiteSpace:"nowrap" }}>{fmt(row.ts)}</td>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.mutedLow, whiteSpace:"nowrap" }}>{row.img}</td>
                    <td style={TD}>
                      {row.clean
                        ? <span style={{ fontFamily:"monospace", fontSize:11, color:T.muted }}>Clean — no detections</span>
                        : <span style={{ display:"inline-flex", alignItems:"center", gap:7 }}><span style={{ width:6, height:6, borderRadius:"50%", background:DISEASE_COLORS[row.cls]||T.text, display:"inline-block", flexShrink:0 }} /><span style={{ fontFamily:"monospace", fontSize:12, color:DISEASE_COLORS[row.cls]||T.text }}>{row.cls}</span></span>}
                    </td>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:12, color:T.text }}>{row.conf!=null?`${(row.conf*100).toFixed(1)}%`:"—"}</td>
                    <td style={TD}>{sev!=="—"&&<span style={{ fontSize:10, fontFamily:"monospace", letterSpacing:1, padding:"3px 8px", borderRadius:4, background:sc.bg, color:sc.text, border:`1px solid ${sc.border}` }}>{sev}</span>}</td>
                    <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.muted }}>{Array.isArray(row.bbox)?`[${row.bbox.join(", ")}]`:"—"}</td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

// ─── System Page ──────────────────────────────────────────────────────────────

function SystemPage({ latest, status, sessionStart, elapsed, user }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24, animation:"fadeIn 0.2s ease" }}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
        <Card title="Pipeline Status">
          <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
            {[
              { label:"Producer Process", active:status?.producer_running, desc:"Reads images from data/input and pushes to data/stream at 1 FPS" },
              { label:"Consumer Process", active:status?.consumer_running, desc:"Watches data/stream, runs YOLO inference, saves outputs and logs" },
            ].map(item=>(
              <div key={item.label} style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  <span style={{ fontFamily:"monospace", fontSize:12, color:T.textDim, letterSpacing:1 }}>{item.label}</span>
                  <StatusDot active={item.active} />
                </div>
                <span style={{ fontSize:11, color:T.mutedLow, fontFamily:"monospace" }}>{item.desc}</span>
                <div style={{ height:1, background:T.border }} />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Session Info">
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {[
              { label:"Logged In As",     value:user?.name||"—" },
              { label:"Role",             value:user?.role?.toUpperCase()||"—" },
              { label:"Email",            value:user?.email||"—" },
              { label:"Session Started",  value:sessionStart?new Date(sessionStart).toLocaleTimeString():"—" },
              { label:"Session Duration", value:dur(elapsed) },
              { label:"Images Processed", value:status?.processed_images??"—" },
              { label:"Poll Interval",    value:`${POLL_MS/1000}s` },
              { label:"API Base",         value:"http://127.0.0.1:8000" },
            ].map(row=>(
              <div key={row.label} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", borderBottom:`1px solid ${T.border}`, paddingBottom:10 }}>
                <span style={{ fontSize:11, color:T.muted, fontFamily:"monospace", letterSpacing:1, textTransform:"uppercase" }}>{row.label}</span>
                <span style={{ fontSize:12, color:T.textDim, fontFamily:"monospace" }}>{row.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Last API Response — /latest_detection">
        <pre style={{ fontFamily:"monospace", fontSize:11, color:T.muted, background:T.bg, borderRadius:8, padding:20, overflowX:"auto", lineHeight:1.7, margin:0, border:`1px solid ${T.border}`, maxHeight:360, overflowY:"auto" }}>
          {latest?JSON.stringify(latest,null,2):"Awaiting first response..."}
        </pre>
      </Card>

      <Card title="API Endpoints">
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr>{["Method","Endpoint","Auth","Description"].map(h=><th key={h} style={TH}>{h}</th>)}</tr></thead>
          <tbody>
            {[
              { m:"POST", p:"/auth/login",        a:"None",           d:"Authenticate and receive JWT token" },
              { m:"GET",  p:"/auth/me",            a:"Any role",       d:"Get current logged in user info" },
              { m:"GET",  p:"/status",             a:"Any role",       d:"Producer/consumer status + image count" },
              { m:"GET",  p:"/latest_image",       a:"Any role",       d:"Serve the latest annotated image" },
              { m:"GET",  p:"/latest_detection",   a:"Any role",       d:"Latest image + detections + timestamp" },
              { m:"POST", p:"/start_producer",     a:"Admin/Operator", d:"Start the replay producer" },
              { m:"POST", p:"/start_consumer",     a:"Admin/Operator", d:"Start the image consumer" },
              { m:"POST", p:"/stop_system",        a:"Admin/Operator", d:"Stop both producer and consumer" },
            ].map((row,i)=>(
              <tr key={i} style={{ background:i%2===0?"transparent":`${T.surfaceHigh}80` }}>
                <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:row.m==="GET"?T.accent:"#a78bfa" }}>{row.m}</td>
                <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.accentDim }}>{row.p}</td>
                <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:row.a==="None"?T.muted:row.a==="Any role"?T.textDim:"#fde047" }}>{row.a}</td>
                <td style={{ ...TD, fontFamily:"monospace", fontSize:11, color:T.textDim }}>{row.d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

// ─── Root App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [user, setUser]                 = useState(null)
  const [page, setPage]                 = useState("Live Feed")
  const [latest, setLatest]             = useState(null)
  const [status, setStatus]             = useState(null)
  const [history, setHistory]           = useState([])
  const [error, setError]               = useState(null)
  const [imageKey, setImageKey]         = useState(0)
  const [sessionStart]                  = useState(Date.now())
  const [elapsed, setElapsed]           = useState(0)
  const [sessionCount, setSessionCount] = useState(0)
  const [scanComplete, setScanComplete] = useState(false)
  const prevTs                          = useRef(null)
  const prevProducer                    = useRef(null)

  useEffect(()=>{
    const token = sessionStorage.getItem("zea_token")
    if (!token) return
    axios.get("/api/auth/me").then(r=>setUser(r.data)).catch(()=>sessionStorage.removeItem("zea_token"))
  },[])

  const handleLogin  = ud => setUser(ud)
  const handleLogout = () => {
    sessionStorage.removeItem("zea_token")
    setUser(null); setLatest(null); setHistory([]); setStatus(null)
    prevTs.current=null; setScanComplete(false)
  }

  const fetchLatest = async () => {
    try {
      const r = await axios.get("/api/latest_detection")
      if (r.data.error) { setError(r.data.error); return }
      setError(null); setLatest(r.data)
      if (r.data.timestamp!==prevTs.current) {
        prevTs.current=r.data.timestamp
        setImageKey(k=>k+1)
        setSessionCount(c=>c+1)
        setHistory(p=>[...p,r.data].slice(-30))
      }
    } catch(e) {
      if (e.response?.status===401) handleLogout()
      else setError("Cannot reach backend — is FastAPI running on port 8000?")
    }
  }

  const fetchStatus = async () => {
    try {
      const r = await axios.get("/api/status")
      setStatus(r.data)
      // Detect when producer finishes — was running, now stopped
      if (prevProducer.current===true && r.data.producer_running===false) {
        setScanComplete(true)
      }
      prevProducer.current = r.data.producer_running
    } catch {}
  }

  const startProducer = () => { setScanComplete(false); axios.post("/api/start_producer").catch(()=>{}) }
  const startConsumer = () => axios.post("/api/start_consumer").catch(()=>{})
  const stopSystem    = () => axios.post("/api/stop_system").catch(()=>{})

  useEffect(()=>{
    if (!user) return
    fetchLatest(); fetchStatus()
    const t1=setInterval(fetchLatest,POLL_MS)
    const t2=setInterval(fetchStatus,POLL_MS)
    const t3=setInterval(()=>setElapsed(e=>e+1),1000)
    return ()=>{ clearInterval(t1); clearInterval(t2); clearInterval(t3) }
  },[user])

  const STYLES = `
    @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Syne:wght@400;600;800&display=swap');
    *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
    body { background:${T.bg}; }
    @keyframes pulse   { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(1.4)} }
    @keyframes fadeIn  { from{opacity:0;transform:translateY(-4px)} to{opacity:1;transform:translateY(0)} }
    @keyframes fadeUp  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
    @keyframes shimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
    ::-webkit-scrollbar       { width:4px; height:4px; }
    ::-webkit-scrollbar-track { background:${T.bg}; }
    ::-webkit-scrollbar-thumb { background:${T.borderHigh}; border-radius:4px; }
    input::placeholder { color:${T.mutedLow}; }
  `

  if (!user) return <><style>{STYLES}</style><LoginPage onLogin={handleLogin} /></>

  const pp = { latest, status, history, imageKey, role:user.role, startProducer, startConsumer, stopSystem, sessionStart, elapsed, user, totalProcessed:status?.processed_images??0, sessionCount, scanComplete }

  return (
    <>
      <style>{STYLES}</style>
      <div style={{ minHeight:"100vh", background:T.bg, color:T.text, fontFamily:"'Syne',sans-serif" }}>

        <div style={{ borderBottom:`1px solid ${T.border}`, padding:"0 40px", background:`${T.surface}f8`, position:"sticky", top:0, zIndex:100, backdropFilter:"blur(12px)", display:"flex", alignItems:"stretch", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"stretch" }}>
            <div style={{ display:"flex", alignItems:"center", gap:12, paddingRight:32, borderRight:`1px solid ${T.border}`, marginRight:8 }}>
              <div style={{ width:32, height:32, borderRadius:8, background:`linear-gradient(135deg,${T.accent},#65a30d)`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15, fontWeight:800, color:"#050c05", fontFamily:"'Space Mono',monospace", flexShrink:0, boxShadow:`0 0 16px ${T.accentGlow}` }}>Z</div>
              <div>
                <div style={{ fontSize:13, fontWeight:800, letterSpacing:2, textTransform:"uppercase", color:T.text, lineHeight:1.2 }}>ZeaScope AI</div>
                <div style={{ fontSize:9, color:T.muted, letterSpacing:2.5, fontFamily:"monospace", textTransform:"uppercase" }}>Field Intelligence</div>
              </div>
            </div>
            {NAV_ITEMS.map(item=>(
              <button key={item} onClick={()=>setPage(item)} style={{ background:"none", border:"none", cursor:"pointer", padding:"0 20px", fontFamily:"'Syne',sans-serif", fontSize:12, fontWeight:page===item?700:400, color:page===item?T.accent:T.muted, borderBottom:page===item?`2px solid ${T.accent}`:"2px solid transparent", transition:"all 0.15s", letterSpacing:0.5, display:"flex", alignItems:"center", minHeight:56 }}
                onMouseEnter={e=>{ if(page!==item) e.currentTarget.style.color=T.textDim }}
                onMouseLeave={e=>{ if(page!==item) e.currentTarget.style.color=T.muted }}
              >{item}</button>
            ))}
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:20 }}>
            {error&&<span style={{ fontSize:11, fontFamily:"monospace", color:"#fca5a5" }}>Connection error</span>}
            <div style={{ textAlign:"right" }}>
              <div style={{ fontSize:9, color:T.mutedLow, fontFamily:"monospace", letterSpacing:2, textTransform:"uppercase" }}>Last Scan</div>
              <div style={{ fontSize:11, color:T.textDim, fontFamily:"monospace" }}>{fmt(latest?.timestamp)}</div>
            </div>
            <div style={{ width:1, height:28, background:T.border }} />
            <div style={{ display:"flex", gap:18 }}>
              {[{l:"Producer",a:status?.producer_running},{l:"Consumer",a:status?.consumer_running}].map(s=>(
                <div key={s.l}>
                  <div style={{ fontSize:9, color:T.mutedLow, fontFamily:"monospace", letterSpacing:1.5, textTransform:"uppercase", marginBottom:3 }}>{s.l}</div>
                  <StatusDot active={s.a} />
                </div>
              ))}
            </div>
            <div style={{ width:1, height:28, background:T.border }} />
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontSize:12, color:T.text, fontWeight:600 }}>{user.name}</div>
                <div style={{ fontSize:10, fontFamily:"monospace", color:T.accent, letterSpacing:1 }}>{user.role.toUpperCase()}</div>
              </div>
              <button onClick={handleLogout} style={{ background:T.dangerDim, border:`1px solid ${T.dangerBorder}`, borderRadius:6, color:"#fca5a5", fontFamily:"monospace", fontSize:10, letterSpacing:1.5, padding:"6px 12px", cursor:"pointer", textTransform:"uppercase", transition:"opacity 0.15s" }}
                onMouseEnter={e=>e.currentTarget.style.opacity="0.6"}
                onMouseLeave={e=>e.currentTarget.style.opacity="1"}
              >Sign Out</button>
            </div>
          </div>
        </div>

        <div style={{ padding:"32px 40px 60px" }}>
          {page==="Live Feed"     && <LiveFeedPage     {...pp} />}
          {page==="Analytics"     && <AnalyticsPage    {...pp} />}
          {page==="Detection Log" && <DetectionLogPage {...pp} />}
          {page==="System"        && <SystemPage       {...pp} />}
        </div>

        <div style={{ textAlign:"center", borderTop:`1px solid ${T.border}`, padding:"20px 0 28px" }}>
          <span style={{ fontSize:9, fontFamily:"monospace", color:T.mutedLow, letterSpacing:2.5, textTransform:"uppercase" }}>
            ZeaScope AI · Maize Disease Detection · Session {dur(elapsed)} · Polling every {POLL_MS/1000}s
          </span>
        </div>
      </div>
    </>
  )
}


