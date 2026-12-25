import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, ArrowUpRight, CheckCircle2, ChevronRight, Clock3, Code2, Download, ExternalLink, FileCheck2, Gauge, Globe2, LayoutDashboard, Link2, Menu, Play, Search, Sparkles, Zap } from "lucide-react";
import logoImg from "./assets/logo.png";
import "./style.css";

const API = (typeof window !== "undefined" && window.sanjuDesktop?.apiUrl) || import.meta.env.VITE_API_URL || "http://localhost:4000";
const tools = [
  { id:"website", name:"Website health", desc:"Check availability, status, title and response time.", icon:Globe2, category:"Website" },
  { id:"seo", name:"SEO audit", desc:"Review page title, description, headings, canonical and image alt text.", icon:Search, category:"Website" },
  { id:"links", name:"Broken links", desc:"Check up to 15 same-origin links on a page.", icon:Link2, category:"Website" },
  { id:"api", name:"API tester", desc:"Send HTTP requests and inspect the response.", icon:Code2, category:"API" }
];
const starterHistory = () => { try { return JSON.parse(localStorage.getItem("st-history") || "[]"); } catch { return []; } };

function App() {
  const [active, setActive] = useState("overview");
  const [url, setUrl] = useState("https://example.com");
  const [method, setMethod] = useState("GET");
  const [body, setBody] = useState('{\n  "hello": "world"\n}');
  const [headers, setHeaders] = useState('{\n  "Accept": "application/json"\n}');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(starterHistory);
  const [query, setQuery] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => localStorage.setItem("st-history", JSON.stringify(history.slice(0,30))), [history]);
  const selectedTool = tools.find(t => t.id === active);
  const counts = useMemo(() => ({ total:history.length, passed:history.filter(x=>x.ok).length, failed:history.filter(x=>!x.ok).length }), [history]);

  async function runTest(id = active) {
    setBusy(true); setError(""); setResult(null);
    try {
      let endpoint = id, payload = { url };
      if (id === "api") {
        let parsedHeaders;
        try { parsedHeaders = JSON.parse(headers || "{}"); } catch { throw new Error("Headers must be valid JSON."); }
        payload = { url, method, headers:parsedHeaders, body };
      }
      const response = await fetch(`${API}/api/tests/${endpoint}`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
      setResult({ ...data, type:id, ok: id === "links" ? data.results.every(x=>x.ok) : data.ok !== false, ranAt:new Date().toISOString() });
      setHistory(old => [{ id:crypto.randomUUID(), tool:id, target:url, ok:id === "links" ? data.results.every(x=>x.ok) : data.ok !== false, time:new Date().toISOString(), responseTimeMs:data.responseTimeMs ?? null }, ...old].slice(0,30));
    } catch (e) { setError(e.message || "Something went wrong."); }
    finally { setBusy(false); }
  }
  function exportReport() {
    const report = { product:"Sanju Testers", generatedAt:new Date().toISOString(), result, history };
    const blob = new Blob([JSON.stringify(report,null,2)], {type:"application/json"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sanju-testers-report.json"; a.click(); URL.revokeObjectURL(a.href);
  }
  const nav = [
    { label:"Workspace", items:[["overview","Overview",LayoutDashboard],["website","Website health",Globe2],["api","API tester",Code2],["links","Broken links",Link2]] },
    { label:"Quality", items:[["seo","SEO audit",Search],["history","Test history",Clock3]] }
  ];
  const go = id => { setActive(id); setResult(null); setError(""); setMobileNav(false); };
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="brand"><div className="brand-mark"><img src={logoImg} alt="Sanju Testers logo"/></div><div><b>sanju testers</b><small>TESTING WORKSPACE</small></div></div>
      <div className="workspace"><span className="workspace-dot"/> Personal workspace <ChevronRight size={14}/></div>
      {nav.map(group=><div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(([id,label,Icon])=><button key={id} className={`nav-item ${active===id?"active":""}`} onClick={()=>go(id)}><Icon size={17}/><span>{label}</span>{active===id&&<span className="active-dot"/>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Zap size={16}/></div><b>Testing, simplified.</b><p>Run checks, understand results, ship with confidence.</p></div><div className="profile"><div className="avatar">ST</div><div><b>Local user</b><small>Personal plan</small></div><span className="online-dot"/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(!mobileNav)}><Menu size={19}/></button><div className="breadcrumbs">Workspace <ChevronRight size={14}/><b>{active==="overview"?"Overview":active==="history"?"Test history":selectedTool?.name}</b></div><div className="top-actions"><div className="api-status"><span/> API ready</div><button className="icon-button" title="Search tools" onClick={()=>go("overview")}><Search size={18}/></button><div className="avatar small">ST</div></div></header>
      <div className="content">
        {active==="overview" && <><div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> YOUR QUALITY COMMAND CENTER</div><h1>Good testing. <span>Better shipping.</span></h1><p className="subhead">A clear view of your website and API quality, all in one workspace.</p></div><div className="date-pill"><Activity size={15}/> Live workspace</div></div>
          <div className="hero-card"><div className="hero-copy"><div className="hero-tag">SANJU TESTERS / OVERVIEW</div><h2>Find issues before<br/>your users do.</h2><p>Run practical checks on websites and APIs. Get useful results without the noise.</p><button className="primary-btn" onClick={()=>go("website")}>Run your first test <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core"><Gauge size={42}/></div><div className="float-chip chip-a"><CheckCircle2 size={15}/> Checks ready</div><div className="float-chip chip-b"><Activity size={15}/> Live results</div></div></div>
          <div className="section-heading"><div><h3>Workspace snapshot</h3><p>Your recent testing activity</p></div><button className="text-btn" onClick={()=>go("history")}>View history <ArrowUpRight size={14}/></button></div>
          <div className="stats-grid"><Stat icon={FileCheck2} label="Tests run" value={counts.total} note="Saved in this browser"/><Stat icon={CheckCircle2} label="Passed" value={counts.passed} note="Successful checks" green/><Stat icon={Activity} label="Needs attention" value={counts.failed} note="Failed or incomplete" orange/><Stat icon={Clock3} label="Available tools" value="4" note="Ready to use"/></div>
          <div className="section-heading"><div><h3>Testing tools</h3><p>Choose a tool to get started</p></div><span className="muted-label">4 AVAILABLE</span></div>
          <div className="tool-grid">{tools.map(t=><ToolCard key={t.id} tool={t} onClick={()=>go(t.id)}/>)}</div>
          <div className="notice"><CheckCircle2 size={18}/><div><b>Test responsibly</b><p>Only test systems you own or have explicit permission to assess. Private and local network targets are blocked by this starter service.</p></div></div>
        </>}
        {selectedTool && <><div className="page-title"><div className="tool-icon large"><selectedTool.icon size={23}/></div><div><div className="eyebrow">{selectedTool.category.toUpperCase()} TESTING</div><h1>{selectedTool.name}</h1><p className="subhead">{selectedTool.desc}</p></div></div>
          <div className="test-layout"><section className="panel test-panel"><div className="panel-head"><div><h3>Configure test</h3><p>Enter a target and run the check.</p></div><span className="ready-label"><span/> READY</span></div>
            <label>Target URL</label><div className="url-field"><Globe2 size={17}/><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://your-website.com"/></div>
            {active==="api" && <><label>HTTP method</label><select value={method} onChange={e=>setMethod(e.target.value)}>{["GET","POST","PUT","PATCH","DELETE"].map(m=><option key={m}>{m}</option>)}</select><label>Request headers (JSON)</label><textarea className="code-input" rows="4" value={headers} onChange={e=>setHeaders(e.target.value)}/>{["POST","PUT","PATCH"].includes(method)&&<><label>Request body</label><textarea className="code-input" rows="5" value={body} onChange={e=>setBody(e.target.value)}/></>}</>}
            <div className="run-row"><button className="primary-btn" disabled={busy||!url.trim()} onClick={()=>runTest()}>{busy?<span className="spinner"/>:<Play size={16}/>} {busy?"Running test...":"Run test"}</button><span className="muted-label">TIMEOUT: 12 SECONDS</span></div>
            <div className="safety-note"><CheckCircle2 size={15}/> Use only with targets you are authorized to test.</div>
          </section><section className="panel result-panel"><div className="panel-head"><div><h3>Test results</h3><p>Output appears here after execution.</p></div>{result&&<button className="icon-button" onClick={exportReport} title="Export report"><Download size={17}/></button>}</div>
            {error?<div className="error-state"><div className="error-symbol">!</div><b>Test could not complete</b><p>{error}</p></div>:result?<ResultView result={result}/>:<div className="empty-state"><div className="empty-graphic"><Activity size={28}/></div><b>Waiting for your test</b><p>Configure your target and select <strong>Run test</strong> to see the results.</p></div>}
          </section></div>
        </>}
        {active==="history" && <><div className="page-title"><div className="tool-icon large"><Clock3 size={23}/></div><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Test history</h1><p className="subhead">Recent runs saved in this browser.</p></div></div><section className="panel history-panel"><div className="panel-head"><div><h3>Recent executions</h3><p>{history.length} saved test runs</p></div><button className="secondary-btn" onClick={()=>{setHistory([]);setResult(null)}}>Clear history</button></div>{history.length===0?<div className="empty-state"><div className="empty-graphic"><Clock3 size={27}/></div><b>No tests yet</b><p>Your completed tests will appear here.</p></div>:<div className="history-list">{history.map(item=><div className="history-row" key={item.id}><div className={`history-status ${item.ok?"good":"bad"}`}>{item.ok?<CheckCircle2 size={17}/>:<Activity size={17}/>}</div><div className="history-info"><b>{tools.find(t=>t.id===item.tool)?.name||item.tool}</b><small>{item.target}</small></div><span className={`status-pill ${item.ok?"passed":"failed"}`}>{item.ok?"Passed":"Review"}</span><span className="history-time">{new Date(item.time).toLocaleString()}</span></div>)}</div>}</section></>}
        <footer>© 2026 Sanju Testers <span>Built for curious quality minds.</span></footer>
      </div>
    </main>
  </div>;
}
function Stat({icon:Icon,label,value,note,green,orange}) { return <div className="stat-card"><div className={`stat-icon ${green?"green":orange?"orange":""}`}><Icon size={18}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>; }
function ToolCard({tool,onClick}) { const Icon=tool.icon; return <button className="tool-card" onClick={onClick}><div className="tool-card-top"><div className="tool-icon"><Icon size={20}/></div><ArrowUpRight size={17} className="tool-arrow"/></div><b>{tool.name}</b><p>{tool.desc}</p><span>{tool.category} tool <ChevronRight size={13}/></span></button>; }
function ResultView({result:r}) {
  if(r.type==="seo") return <><div className="result-summary compact"><div className={`score-ring ${r.score>=70?"":"warn"}`}>{r.score}<small>/100</small></div><div><h3>SEO checklist</h3><p>{r.checks.filter(c=>c.pass).length} of {r.checks.length} checks passed</p></div></div><div className="check-list">{r.checks.map(c=><div className="check-row" key={c.id}><span className={c.pass?"check-ok":"check-missing"}>{c.pass?"✓":"!"}</span><div><b>{c.label}</b><small>{c.detail}</small></div><span className="check-state">{c.pass?"Pass":"Review"}</span></div>)}</div><p className="result-footnote">This is a basic on-page SEO review, not a ranking prediction.</p></>;
  if(r.type==="headers") return <><div className="result-summary"><div className="score-ring">{r.score}<small>/100</small></div><div><span className="status-pill">{r.score>=50?"Review configuration":"Needs attention"}</span><h3>Header coverage</h3><p>{r.checks.filter(c=>c.present).length} of {r.checks.length} headers detected</p></div></div><div className="check-list">{r.checks.map(c=><div className="check-row" key={c.header}><span className={c.present?"check-ok":"check-missing"}>{c.present?"✓":"–"}</span><div><b>{c.label}</b><small>{c.header}</small></div><span className="check-state">{c.present?"Present":"Missing"}</span></div>)}</div><p className="result-footnote">{r.note}</p></>;
  if(r.type==="links") return <><div className="result-summary compact"><div className="score-ring">{r.results.filter(x=>x.ok).length}<small>/{r.checked}</small></div><div><h3>Same-origin links</h3><p>{r.totalFound} links found · {r.checked} checked</p></div></div><div className="check-list">{r.results.map((x,i)=><div className="check-row" key={i}><span className={x.ok?"check-ok":"check-missing"}>{x.ok?"✓":"!"}</span><div className="link-result"><b>{x.url}</b><small>{x.error||`HTTP ${x.status}`}</small></div><span className="check-state">{x.status||"Error"}</span></div>)}</div><p className="result-footnote">{r.note}</p></>;
  if(r.type==="api") return <><div className="result-summary compact"><div className={`score-ring ${r.ok?"":"warn"}`}>{r.status}<small>HTTP</small></div><div><span className={`status-pill ${r.ok?"passed":"failed"}`}>{r.ok?"Successful response":"Non-2xx response"}</span><h3>{r.method} request</h3><p>{r.responseTimeMs} ms · {r.contentType}</p></div></div><label>Response body</label><pre className="response-code">{r.response||"(empty response)"}{r.truncated?"\n… response truncated":""}</pre></>;
  return <><div className="result-summary compact"><div className={`score-ring ${r.ok?"":"warn"}`}>{r.status}<small>HTTP</small></div><div><span className={`status-pill ${r.ok?"passed":"failed"}`}>{r.ok?"Website reachable":"HTTP error"}</span><h3>{r.statusText}</h3><p>{r.responseTimeMs} ms response time</p></div></div><div className="metric-grid"><Metric label="Page title" value={r.title}/><Metric label="Content type" value={r.contentType}/><Metric label="Page size" value={`${(r.pageSizeBytes/1024).toFixed(1)} KB`}/><Metric label="Response time" value={`${r.responseTimeMs} ms`}/></div><p className="result-footnote">Checked {new Date(r.checkedAt).toLocaleString()}</p></>;
}
function Metric({label,value}) { return <div className="metric"><small>{label}</small><b>{value}</b></div>; }

createRoot(document.getElementById("root")).render(<App/>);
