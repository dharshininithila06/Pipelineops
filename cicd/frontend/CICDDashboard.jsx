import { useState, useEffect, useCallback, useRef } from "react";

/* ═══════════════════════════════════════════════════
   MOCK DATA
═══════════════════════════════════════════════════ */
const PIPELINES = [
  { id: "p1", name: "frontend-service", branch: "main", status: "success", duration: "2m 34s", triggered: "2m ago", commit: "a3f9c2d", message: "feat: add dark mode toggle", stages: ["checkout","install","test","build","deploy"], currentStage: 4, coverage: 94 },
  { id: "p2", name: "auth-service", branch: "main", status: "running", duration: "1m 12s", triggered: "1m ago", commit: "b7e1a4f", message: "fix: JWT token expiry bug", stages: ["checkout","install","test","build","deploy"], currentStage: 2, coverage: 88 },
  { id: "p3", name: "payment-service", branch: "feature/stripe", status: "failed", duration: "0m 58s", triggered: "5m ago", commit: "c2d8b3e", message: "refactor: payment gateway", stages: ["checkout","install","test","build","deploy"], currentStage: 2, coverage: 76 },
  { id: "p4", name: "api-gateway", branch: "main", status: "success", duration: "3m 10s", triggered: "12m ago", commit: "d4f7a1b", message: "perf: reduce cold start time", stages: ["checkout","install","test","build","deploy"], currentStage: 4, coverage: 91 },
  { id: "p5", name: "notification-svc", branch: "develop", status: "queued", duration: "--", triggered: "just now", commit: "e9c3f2a", message: "feat: email templates", stages: ["checkout","install","test","build","deploy"], currentStage: 0, coverage: 82 },
  { id: "p6", name: "data-pipeline", branch: "main", status: "success", duration: "8m 45s", triggered: "28m ago", commit: "f1b6d9c", message: "chore: update dependencies", stages: ["checkout","install","test","build","deploy"], currentStage: 4, coverage: 89 },
];

const DEPLOYMENTS = [
  { env: "PRODUCTION", service: "frontend-service", version: "v2.4.1", status: "healthy", uptime: "99.98%", pods: "3/3", cpu: 42, mem: 67 },
  { env: "STAGING", service: "auth-service", version: "v1.9.3", status: "deploying", uptime: "99.95%", pods: "2/3", cpu: 78, mem: 54 },
  { env: "PRODUCTION", service: "api-gateway", version: "v3.1.0", status: "healthy", uptime: "99.99%", pods: "5/5", cpu: 31, mem: 45 },
  { env: "STAGING", service: "payment-service", version: "v1.2.1", status: "failed", uptime: "98.20%", pods: "0/2", cpu: 0, mem: 0 },
];

const LOG_LINES = [
  { time: "10:42:31", level: "INFO", msg: "Pipeline p2 started — auth-service:main" },
  { time: "10:42:32", level: "INFO", msg: "Stage [checkout] — Cloning repository..." },
  { time: "10:42:35", level: "INFO", msg: "Stage [checkout] — PASSED (3s)" },
  { time: "10:42:36", level: "INFO", msg: "Stage [install] — npm ci running..." },
  { time: "10:42:58", level: "INFO", msg: "Stage [install] — 847 packages installed (22s)" },
  { time: "10:43:01", level: "WARN", msg: "Stage [test] — Running 142 test suites..." },
  { time: "10:43:44", level: "INFO", msg: "Stage [test] — 142/142 passed, coverage 88%" },
  { time: "10:43:45", level: "INFO", msg: "Stage [build] — Docker build starting..." },
  { time: "10:43:52", level: "ERROR", msg: "Stage [build] — Layer cache miss, rebuilding..." },
  { time: "10:44:10", level: "INFO", msg: "Stage [build] — Image pushed to ECR: auth-svc:b7e1a4f" },
];

const STATUS_META = {
  success:  { color: "#00FF87", label: "SUCCESS",  icon: "✓" },
  running:  { color: "#00D4FF", label: "RUNNING",  icon: "▶" },
  failed:   { color: "#FF3B5C", label: "FAILED",   icon: "✗" },
  queued:   { color: "#FFB800", label: "QUEUED",   icon: "◷" },
  healthy:  { color: "#00FF87", label: "HEALTHY",  icon: "●" },
  deploying:{ color: "#00D4FF", label: "DEPLOYING",icon: "↑" },
};

function rnd(a,b){return Math.floor(Math.random()*(b-a+1))+a;}

/* ═══════════════════════════════════════════════════
   CSS
═══════════════════════════════════════════════════ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;600;700&family=Barlow+Condensed:wght@400;600;700;800&display=swap');

:root {
  --bg: #080B0F;
  --bg2: #0D1117;
  --bg3: #161B22;
  --green: #00FF87;
  --cyan: #00D4FF;
  --red: #FF3B5C;
  --gold: #FFB800;
  --purple: #BF5AF2;
  --border: rgba(0,255,135,0.12);
  --border2: rgba(255,255,255,0.06);
  --text: #CDD9E5;
  --dim: rgba(205,217,229,0.4);
  --mono: 'IBM Plex Mono', monospace;
  --display: 'Barlow Condensed', sans-serif;
}

*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
body{background:var(--bg);color:var(--text);font-family:var(--mono);min-height:100vh;overflow-x:hidden;}

/* BG */
.bg-layer{position:fixed;inset:0;z-index:0;pointer-events:none;}
.bg-grid{
  position:absolute;inset:0;
  background-image:linear-gradient(rgba(0,255,135,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,255,135,0.03) 1px,transparent 1px);
  background-size:32px 32px;
}
.bg-glow{position:absolute;inset:0;background:radial-gradient(ellipse 50% 40% at 20% 10%,rgba(0,255,135,0.04) 0%,transparent 70%),radial-gradient(ellipse 40% 50% at 80% 80%,rgba(0,212,255,0.04) 0%,transparent 70%);}
.scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,0.06) 2px,rgba(0,0,0,0.06) 3px);}

/* LAYOUT */
.app{position:relative;z-index:10;max-width:1400px;margin:0 auto;padding:0 20px 60px;}

/* TOPBAR */
.topbar{
  border-bottom:1px solid var(--border);
  padding:16px 0;
  display:flex;align-items:center;justify-content:space-between;
  margin-bottom:24px;
  position:relative;
}
.topbar::after{content:'';position:absolute;bottom:-1px;left:0;width:180px;height:1px;background:linear-gradient(90deg,var(--green),transparent);box-shadow:0 0 10px var(--green);}
.logo{display:flex;align-items:center;gap:12px;}
.logo-icon{width:36px;height:36px;background:var(--green);display:flex;align-items:center;justify-content:center;font-family:var(--display);font-weight:800;font-size:1rem;color:#000;border-radius:3px;}
.logo-text{font-family:var(--display);font-weight:800;font-size:1.4rem;letter-spacing:0.05em;color:#fff;}
.logo-text span{color:var(--green);}
.logo-sub{font-size:0.55rem;color:var(--dim);letter-spacing:0.2em;text-transform:uppercase;margin-top:1px;}
.topbar-right{display:flex;align-items:center;gap:16px;}
.sys-status{display:flex;align-items:center;gap:6px;font-size:0.6rem;letter-spacing:0.12em;color:var(--green);}
.sys-dot{width:6px;height:6px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green);animation:blink 2s ease infinite;}
@keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}
.clock-display{font-family:var(--mono);font-size:0.75rem;color:var(--cyan);text-shadow:0 0 12px var(--cyan);letter-spacing:0.1em;}

/* STATS BAR */
.stats-bar{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:20px;}
.stat-box{
  background:var(--bg2);border:1px solid var(--border2);border-radius:3px;
  padding:14px 16px;position:relative;overflow:hidden;
  transition:border-color .2s;
}
.stat-box:hover{border-color:rgba(0,255,135,0.25);}
.stat-box::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:var(--c,var(--green));opacity:0.5;}
.stat-tag{font-size:0.5rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--dim);margin-bottom:8px;}
.stat-num{font-family:var(--display);font-weight:800;font-size:2rem;line-height:1;color:var(--c,var(--green));}
.stat-sub{font-size:0.58rem;color:var(--dim);margin-top:4px;}

/* GRID */
.g2{display:grid;grid-template-columns:1.4fr 1fr;gap:16px;margin-bottom:16px;}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-bottom:16px;}
.full{margin-bottom:16px;}

/* CARD */
.card{background:var(--bg2);border:1px solid var(--border2);border-radius:3px;padding:16px;position:relative;overflow:hidden;}
.card::after{content:'';position:absolute;top:0;right:0;width:32px;height:32px;border-top:1px solid rgba(0,255,135,0.15);border-right:1px solid rgba(0,255,135,0.15);}
.card-hd{font-size:0.58rem;letter-spacing:0.18em;text-transform:uppercase;color:var(--green);opacity:.7;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;}
.card-badge{background:rgba(0,255,135,0.08);border:1px solid rgba(0,255,135,0.2);padding:2px 8px;border-radius:2px;font-size:0.5rem;}

/* PIPELINE ROWS */
.pipeline-list{display:flex;flex-direction:column;gap:8px;}
.pipeline-row{
  background:var(--bg3);border:1px solid var(--border2);border-left:3px solid var(--sc,#444);
  border-radius:2px;padding:12px 14px;
  transition:all .2s;cursor:pointer;
}
.pipeline-row:hover{border-color:rgba(0,255,135,0.2);border-left-color:var(--sc);transform:translateX(3px);}
.pr-top{display:flex;align-items:center;gap:10px;margin-bottom:8px;}
.pr-name{font-family:var(--display);font-weight:700;font-size:1rem;letter-spacing:0.03em;color:#fff;}
.pr-branch{font-size:0.6rem;color:var(--dim);background:rgba(255,255,255,0.05);padding:2px 7px;border-radius:2px;}
.pr-status{display:flex;align-items:center;gap:5px;font-size:0.6rem;font-weight:600;letter-spacing:0.1em;margin-left:auto;}
.pr-commit{font-size:0.62rem;color:var(--dim);margin-bottom:6px;}
.pr-msg{font-size:0.72rem;color:var(--text);margin-bottom:10px;}
.stages{display:flex;align-items:center;gap:4px;}
.stage{
  flex:1;height:4px;border-radius:1px;background:rgba(255,255,255,0.06);
  position:relative;overflow:hidden;
}
.stage.done{background:var(--sc,#444);}
.stage.active{background:rgba(255,255,255,0.1);}
.stage.active::after{content:'';position:absolute;inset:0;background:var(--sc);animation:stagePulse 1s ease infinite;}
@keyframes stagePulse{0%,100%{opacity:0.4}50%{opacity:1}}
.stage-labels{display:flex;gap:4px;margin-top:5px;}
.stage-label{flex:1;font-size:0.48rem;color:var(--dim);text-align:center;text-transform:uppercase;letter-spacing:0.05em;}
.pr-meta{display:flex;gap:12px;margin-top:6px;}
.pr-meta-item{font-size:0.58rem;color:var(--dim);}

/* DEPLOY TABLE */
.deploy-table{width:100%;border-collapse:collapse;}
.deploy-table th{font-size:0.52rem;letter-spacing:0.15em;text-transform:uppercase;color:var(--dim);padding:8px 12px;text-align:left;border-bottom:1px solid var(--border2);}
.deploy-table td{padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.03);font-size:0.72rem;}
.deploy-table tr:hover td{background:rgba(255,255,255,0.02);}
.env-badge{font-size:0.52rem;font-weight:700;padding:2px 8px;border-radius:2px;letter-spacing:0.1em;}
.env-prod{background:rgba(0,255,135,0.1);color:var(--green);border:1px solid rgba(0,255,135,0.25);}
.env-stag{background:rgba(0,212,255,0.1);color:var(--cyan);border:1px solid rgba(0,212,255,0.25);}
.mini-bar{height:4px;background:rgba(255,255,255,0.06);border-radius:2px;overflow:hidden;margin-top:4px;width:80px;}
.mini-fill{height:100%;border-radius:2px;transition:width .8s ease;}

/* LOG TERMINAL */
.terminal{
  background:#000;border:1px solid rgba(0,255,135,0.2);border-radius:3px;
  padding:14px;font-family:var(--mono);font-size:0.68rem;line-height:1.7;
  max-height:260px;overflow-y:auto;
}
.terminal::-webkit-scrollbar{width:3px;}
.terminal::-webkit-scrollbar-thumb{background:rgba(0,255,135,0.3);}
.log-line{display:flex;gap:10px;}
.log-time{color:rgba(0,255,135,0.4);flex-shrink:0;}
.log-level{flex-shrink:0;font-weight:600;min-width:36px;}
.log-level.INFO{color:var(--cyan);}
.log-level.WARN{color:var(--gold);}
.log-level.ERROR{color:var(--red);}
.log-msg{color:var(--text);}
.cursor{display:inline-block;width:8px;height:14px;background:var(--green);animation:cur .8s step-end infinite;vertical-align:middle;margin-left:4px;}
@keyframes cur{0%,100%{opacity:1}50%{opacity:0}}

/* AI INSIGHTS */
.ai-panel{
  background:linear-gradient(135deg,rgba(0,255,135,0.03),rgba(13,17,23,0.98),rgba(0,212,255,0.03));
  border:1px solid rgba(0,255,135,0.2);border-radius:3px;padding:20px;margin-bottom:16px;
  position:relative;
}
.ai-panel::before{content:'// AI PIPELINE ANALYST';position:absolute;top:-1px;left:20px;background:var(--bg);padding:0 10px;font-size:0.52rem;letter-spacing:.18em;color:var(--green);}
.ai-row{display:flex;gap:10px;margin-top:8px;}
.ai-input{flex:1;background:rgba(0,0,0,0.5);border:1px solid rgba(0,255,135,0.15);border-radius:2px;padding:10px 14px;color:var(--text);font-family:var(--mono);font-size:0.75rem;outline:none;transition:all .3s;}
.ai-input::placeholder{color:rgba(205,217,229,0.2);}
.ai-input:focus{border-color:var(--green);box-shadow:0 0 16px rgba(0,255,135,0.1);}
.ai-btn{background:var(--green);color:#000;border:none;padding:10px 20px;border-radius:2px;font-family:var(--mono);font-size:0.62rem;font-weight:700;letter-spacing:.1em;cursor:pointer;white-space:nowrap;transition:all .2s;}
.ai-btn:hover{background:#00e67a;box-shadow:0 0 20px rgba(0,255,135,0.4);}
.ai-btn:disabled{opacity:.4;cursor:not-allowed;}
.ai-response{margin-top:12px;padding:12px 14px;background:rgba(0,0,0,0.4);border-left:2px solid var(--green);border-radius:0 2px 2px 0;animation:fadeUp .25s ease;}
@keyframes fadeUp{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
.ai-resp-hd{font-size:0.5rem;letter-spacing:.18em;color:var(--green);margin-bottom:6px;text-transform:uppercase;}
.ai-resp-text{font-size:0.75rem;line-height:1.65;color:var(--dim);}
.tdots{display:flex;gap:4px;}
.tdots span{width:6px;height:6px;border-radius:50%;background:var(--green);animation:td 1.2s ease infinite;}
.tdots span:nth-child(2){animation-delay:.2s}.tdots span:nth-child(3){animation-delay:.4s}
@keyframes td{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-6px);opacity:1}}

/* METRICS */
.metric-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;}
.metric-item{background:var(--bg3);border:1px solid var(--border2);border-radius:2px;padding:12px;}
.metric-label{font-size:0.55rem;color:var(--dim);letter-spacing:.12em;text-transform:uppercase;margin-bottom:6px;}
.metric-val{font-family:var(--display);font-weight:700;font-size:1.6rem;line-height:1;}
.metric-bar{height:3px;background:rgba(255,255,255,0.06);border-radius:2px;overflow:hidden;margin-top:8px;}
.metric-fill{height:100%;border-radius:2px;transition:width 1s ease;}

/* HUD */
.hud{position:fixed;bottom:0;left:0;right:0;z-index:100;background:rgba(8,11,15,0.97);backdrop-filter:blur(10px);border-top:1px solid var(--border);padding:7px 24px;display:flex;align-items:center;gap:20px;}
.hud-item{display:flex;align-items:center;gap:5px;font-size:0.55rem;letter-spacing:.1em;}
.hud-dot{width:5px;height:5px;border-radius:50%;}
.hspacer{flex:1;}
.hbrand{font-family:var(--display);font-size:0.65rem;color:rgba(0,255,135,0.35);letter-spacing:.15em;}

@media(max-width:900px){.g2,.g3{grid-template-columns:1fr}.stats-bar{grid-template-columns:repeat(2,1fr)}}
`;

/* ═══════════════════════════════════════════════════
   COMPONENT
═══════════════════════════════════════════════════ */
export default function CICDDashboard() {
  const [clock, setClock] = useState("");
  const [pipelines, setPipelines] = useState(PIPELINES);
  const [logs, setLogs] = useState(LOG_LINES);
  const [aiQuery, setAiQuery] = useState("");
  const [aiResp, setAiResp] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [successCount, setSuccessCount] = useState(142);
  const [failCount, setFailCount] = useState(7);
  const [deployCount, setDeployCount] = useState(38);
  const terminalRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"})), 1000);
    return () => clearInterval(t);
  }, []);

  // Simulate live log stream
  useEffect(() => {
    const logMessages = [
      { level: "INFO", msg: "Kubernetes pod health check — all pods nominal" },
      { level: "INFO", msg: "ECR image scan complete — 0 critical vulnerabilities" },
      { level: "WARN", msg: "CPU usage on prod-node-3 at 78% — monitoring..." },
      { level: "INFO", msg: "Pipeline p6 data-pipeline:main — deploy PASSED" },
      { level: "INFO", msg: "Jenkins agent jenkins-agent-04 connected" },
      { level: "INFO", msg: "AWS CloudWatch alarm — latency within threshold" },
      { level: "WARN", msg: "Docker layer cache miss on auth-service build" },
      { level: "INFO", msg: "Terraform plan complete — 3 resources to update" },
    ];
    const id = setInterval(() => {
      const msg = logMessages[rnd(0, logMessages.length - 1)];
      const now = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
      setLogs(prev => [...prev.slice(-20), { time: now, level: msg.level, msg: msg.msg }]);
      setSuccessCount(p => p + (Math.random() > 0.7 ? 1 : 0));
      if (terminalRef.current) terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }, 2500);
    return () => clearInterval(id);
  }, []);

  const askAI = useCallback(async (e) => {
    e?.stopPropagation?.();
    if (!aiQuery.trim() || aiLoading) return;
    setAiLoading(true); setAiResp(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "You are a senior DevOps engineer and CI/CD expert. Answer questions about Jenkins pipelines, Docker, Kubernetes, AWS deployments, and CI/CD best practices. Be concise, technical, and practical.",
          messages: [{ role: "user", content: aiQuery }],
        }),
      });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text || "Unable to respond.";
      setAiResp(text);
    } catch { setAiResp("AI analyst unavailable. Check connection."); }
    finally { setAiLoading(false); }
  }, [aiQuery, aiLoading]);

  const successPipelines = pipelines.filter(p => p.status === "success").length;
  const failedPipelines = pipelines.filter(p => p.status === "failed").length;
  const runningPipelines = pipelines.filter(p => p.status === "running").length;

  const stats = [
    { label: "Total Builds", val: successCount, sub: "all time", c: "#00FF87" },
    { label: "Success Rate", val: "95.2%", sub: "last 30 days", c: "#00FF87" },
    { label: "Failed Builds", val: failCount, sub: "this week", c: "#FF3B5C" },
    { label: "Deployments", val: deployCount, sub: "this month", c: "#00D4FF" },
    { label: "Avg Build Time", val: "3m 12s", sub: "across services", c: "#FFB800" },
  ];

  return (
    <>
      <style>{CSS}</style>
      <div className="bg-layer"><div className="bg-grid"/><div className="bg-glow"/><div className="scan"/></div>

      <div className="app">
        {/* TOPBAR */}
        <header className="topbar">
          <div className="logo">
            <div className="logo-icon">CI</div>
            <div>
              <div className="logo-text">PIPE<span>LINE</span>OPS</div>
              <div className="logo-sub">CI/CD Intelligence Platform</div>
            </div>
          </div>
          <div className="topbar-right">
            <div className="sys-status"><div className="sys-dot"/>ALL SYSTEMS OPERATIONAL</div>
            <div className="clock-display">{clock}</div>
          </div>
        </header>

        {/* STATS */}
        <div className="stats-bar">
          {stats.map((s,i) => (
            <div key={i} className="stat-box" style={{"--c":s.c}}>
              <div className="stat-tag">{s.label}</div>
              <div className="stat-num">{s.val}</div>
              <div className="stat-sub">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* AI ANALYST */}
        <div className="ai-panel">
          <div style={{fontSize:"0.6rem",color:"var(--dim)",letterSpacing:".12em",textTransform:"uppercase",marginTop:8,marginBottom:10}}>
            ▸ ASK THE AI DEVOPS ANALYST — PIPELINES, FAILURES, KUBERNETES, JENKINS
          </div>
          <div className="ai-row">
            <input className="ai-input"
              placeholder="e.g. Why did my Docker build fail? How do I reduce Jenkins build time? What causes pod crashes?"
              value={aiQuery} onChange={e => setAiQuery(e.target.value)}
              onKeyDown={e => e.key==="Enter" && askAI(e)}
              onClick={e => e.stopPropagation()}
            />
            <button className="ai-btn" onClick={askAI} disabled={aiLoading||!aiQuery.trim()}>
              {aiLoading ? "ANALYZING..." : "ANALYZE →"}
            </button>
          </div>
          {(aiLoading||aiResp) && (
            <div className="ai-response">
              <div className="ai-resp-hd">// CLAUDE AI · DEVOPS ANALYSIS</div>
              {aiLoading ? <div className="tdots"><span/><span/><span/></div>
                : <div className="ai-resp-text">{aiResp}</div>}
            </div>
          )}
        </div>

        {/* PIPELINES + METRICS */}
        <div className="g2">
          <div className="card">
            <div className="card-hd">
              Live Pipeline Status
              <span className="card-badge">{runningPipelines} RUNNING</span>
            </div>
            <div className="pipeline-list">
              {pipelines.map(p => {
                const m = STATUS_META[p.status];
                return (
                  <div key={p.id} className="pipeline-row" style={{"--sc":m.color}}>
                    <div className="pr-top">
                      <div className="pr-name">{p.name}</div>
                      <div className="pr-branch">{p.branch}</div>
                      <div className="pr-status" style={{color:m.color}}>{m.icon} {m.label}</div>
                    </div>
                    <div className="pr-commit">commit: {p.commit} — {p.triggered}</div>
                    <div className="pr-msg">{p.message}</div>
                    <div className="stages">
                      {p.stages.map((s,i) => (
                        <div key={i} className={`stage ${i<p.currentStage?"done":i===p.currentStage&&p.status==="running"?"active":""}`} style={{"--sc":m.color}}/>
                      ))}
                    </div>
                    <div className="stage-labels">
                      {p.stages.map((s,i) => <div key={i} className="stage-label">{s}</div>)}
                    </div>
                    <div className="pr-meta">
                      <div className="pr-meta-item">⏱ {p.duration}</div>
                      <div className="pr-meta-item">▣ coverage {p.coverage}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div className="card">
              <div className="card-hd">Build Metrics</div>
              <div className="metric-grid">
                {[
                  {label:"Success Rate",val:"95.2%",fill:95,c:"#00FF87"},
                  {label:"Test Coverage",val:"89.4%",fill:89,c:"#00D4FF"},
                  {label:"Deploy Freq",val:"8/day",fill:80,c:"#FFB800"},
                  {label:"MTTR",val:"4m 12s",fill:60,c:"#BF5AF2"},
                ].map((m,i) => (
                  <div key={i} className="metric-item">
                    <div className="metric-label">{m.label}</div>
                    <div className="metric-val" style={{color:m.c}}>{m.val}</div>
                    <div className="metric-bar"><div className="metric-fill" style={{width:`${m.fill}%`,background:m.c,boxShadow:`0 0 6px ${m.c}`}}/></div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-hd">Pipeline Summary</div>
              {[
                {label:"Successful",val:successPipelines,c:"#00FF87"},
                {label:"Running",val:runningPipelines,c:"#00D4FF"},
                {label:"Failed",val:failedPipelines,c:"#FF3B5C"},
                {label:"Queued",val:pipelines.filter(p=>p.status==="queued").length,c:"#FFB800"},
              ].map((s,i) => (
                <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"7px 0",borderBottom:"1px solid rgba(255,255,255,0.04)"}}>
                  <span style={{fontSize:"0.72rem",color:"var(--dim)"}}>{s.label}</span>
                  <span style={{fontFamily:"var(--display)",fontWeight:700,fontSize:"1.2rem",color:s.c}}>{s.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DEPLOYMENTS */}
        <div className="card full">
          <div className="card-hd">Kubernetes Deployments <span className="card-badge">AWS EKS</span></div>
          <table className="deploy-table">
            <thead>
              <tr>
                <th>ENV</th><th>SERVICE</th><th>VERSION</th><th>STATUS</th>
                <th>UPTIME</th><th>PODS</th><th>CPU</th><th>MEMORY</th>
              </tr>
            </thead>
            <tbody>
              {DEPLOYMENTS.map((d,i) => {
                const m = STATUS_META[d.status] || {color:"#666",label:d.status,icon:"?"};
                return (
                  <tr key={i}>
                    <td><span className={`env-badge ${d.env==="PRODUCTION"?"env-prod":"env-stag"}`}>{d.env}</span></td>
                    <td style={{fontWeight:600,color:"#fff"}}>{d.service}</td>
                    <td style={{color:"var(--dim)"}}>{d.version}</td>
                    <td><span style={{color:m.color,fontWeight:600,fontSize:"0.68rem"}}>{m.icon} {m.label}</span></td>
                    <td style={{color:"var(--dim)"}}>{d.uptime}</td>
                    <td style={{fontFamily:"var(--mono)",fontSize:"0.68rem",color:d.pods.startsWith("0")?"var(--red)":"var(--green)"}}>{d.pods}</td>
                    <td>
                      <div style={{fontSize:"0.65rem",color:"var(--dim)"}}>{d.cpu}%</div>
                      <div className="mini-bar"><div className="mini-fill" style={{width:`${d.cpu}%`,background:d.cpu>70?"var(--red)":"var(--green)"}}/></div>
                    </td>
                    <td>
                      <div style={{fontSize:"0.65rem",color:"var(--dim)"}}>{d.mem}%</div>
                      <div className="mini-bar"><div className="mini-fill" style={{width:`${d.mem}%`,background:d.mem>80?"var(--red)":"var(--cyan)"}}/></div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* TERMINAL LOGS */}
        <div className="card full">
          <div className="card-hd">Live System Logs <span className="card-badge">STREAMING</span></div>
          <div className="terminal" ref={terminalRef}>
            {logs.map((l,i) => (
              <div key={i} className="log-line">
                <span className="log-time">{l.time}</span>
                <span className={`log-level ${l.level}`}>{l.level}</span>
                <span className="log-msg">{l.msg}</span>
              </div>
            ))}
            <div className="log-line">
              <span className="log-time">{clock}</span>
              <span className="log-level INFO">INFO</span>
              <span className="log-msg">Awaiting next event<span className="cursor"/></span>
            </div>
          </div>
        </div>
      </div>

      {/* HUD */}
      <div className="hud">
        {[["#00FF87","JENKINS · ONLINE"],["#00D4FF","KUBERNETES · HEALTHY"],["#FFB800","AWS EKS · ACTIVE"],["#BF5AF2","DOCKER · RUNNING"],["#FF3B5C","MONITORING · ON"]].map(([c,l])=>(
          <div key={l} className="hud-item"><div className="hud-dot" style={{background:c,boxShadow:`0 0 5px ${c}`}}/><span style={{color:c}}>{l}</span></div>
        ))}
        <div className="hspacer"/>
        <div className="hbrand">PIPELINEOPS · CI/CD INTELLIGENCE PLATFORM</div>
      </div>
    </>
  );
}
