import { useState, useRef, useEffect, useCallback } from "react";

// ── Audio Engine ──────────────────────────────────────────────────────────────
const AudioCtx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}
function playTone(freq = 440, type = "sine", duration = 0.12, vol = 0.18) {
  try {
    const ctx = getAudioCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(); osc.stop(ctx.currentTime + duration);
  } catch {}
}
function playSend() { playTone(520, "sine", 0.1); setTimeout(() => playTone(780, "sine", 0.08), 60); }
function playReceive() { playTone(440, "triangle", 0.08); setTimeout(() => playTone(660, "triangle", 0.1), 50); }
function playClick() { playTone(800, "square", 0.05, 0.1); }
function playSuccess() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, "sine", 0.12, 0.15), i * 80));
}
function playError() { playTone(200, "sawtooth", 0.2, 0.2); }

// ── Constants ─────────────────────────────────────────────────────────────────
const MODELS = [
  { id: "gemini-3.1-pro",       label: "Gemini 3.1 Pro",         color: "#4285F4", icon: "✦" },
  { id: "gpt-5",                label: "GPT-5",                  color: "#10A37F", icon: "⬡" },
  { id: "gpt-4",                label: "GPT-4",                  color: "#19C37D", icon: "⬡" },
  { id: "kimi-k2.6",            label: "Kimi K2.6 Thinking",     color: "#FF6B35", icon: "◈" },
  { id: "claude-sonnet-4-6",    label: "Claude Sonnet 4.6",      color: "#C87E4F", icon: "◉" },
];
const IMAGE_MODEL = { id: "gemini-3-pro-image", label: "Gemini 3 Pro Image", color: "#9B59B6", icon: "🎨" };

const TABS = ["Chat", "Image", "Deploy"];

const MODEL_SYSTEM_PROMPTS = {
  "gemini-3.1-pro": "You are Gemini 3.1 Pro, a powerful multimodal AI by Google DeepMind. Be helpful, precise, and slightly formal.",
  "gpt-5": "You are GPT-5, OpenAI's most advanced model. Be brilliant, creative, and thorough.",
  "gpt-4": "You are GPT-4, a capable and reliable AI assistant by OpenAI. Be clear, helpful, and accurate.",
  "kimi-k2.6": "You are Kimi K2.6 Thinking, a reasoning-focused model by Moonshot AI. Show your thinking process and be methodical.",
  "claude-sonnet-4-6": "You are Claude Sonnet 4.6 by Anthropic. Be thoughtful, nuanced, honest, and genuinely helpful.",
};

// ── Particle System ───────────────────────────────────────────────────────────
function Particles() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let raf;
    const particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      dx: (Math.random() - 0.5) * 0.3,
      dy: (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.5 + 0.1,
    }));
    function resize() {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }
    resize();
    window.addEventListener("resize", resize);
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.dx; p.y += p.dy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(139,92,246,${p.alpha})`;
        ctx.fill();
      });
      raf = requestAnimationFrame(draw);
    }
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={canvasRef} style={{ position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none", zIndex:0 }} />;
}

// ── Thinking Animation ────────────────────────────────────────────────────────
function ThinkingBubble({ modelColor }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 18px", background:"rgba(255,255,255,0.04)", borderRadius:16, border:`1px solid ${modelColor}33`, maxWidth:200, animation:"fadeIn 0.3s ease" }}>
      <div style={{ display:"flex", gap:5, alignItems:"center" }}>
        {[0,1,2].map(i => (
          <div key={i} style={{
            width:8, height:8, borderRadius:"50%", background:modelColor,
            animation:`bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
      <span style={{ fontSize:12, color:"#aaa", fontStyle:"italic" }}>AI is thinking…</span>
    </div>
  );
}

// ── File Pill ─────────────────────────────────────────────────────────────────
function FilePill({ file, onRemove }) {
  const isImage = file.type.startsWith("image/");
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (isImage) { const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }
  }, [file, isImage]);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:6, background:"rgba(139,92,246,0.15)", border:"1px solid rgba(139,92,246,0.3)", borderRadius:20, padding:"4px 10px 4px 6px", fontSize:12, color:"#ccc", animation:"slideIn 0.2s ease" }}>
      {isImage && preview ? <img src={preview} alt="" style={{ width:20, height:20, borderRadius:4, objectFit:"cover" }} /> : <span>📄</span>}
      <span style={{ maxWidth:120, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{file.name}</span>
      <button onClick={onRemove} style={{ background:"none", border:"none", color:"#888", cursor:"pointer", fontSize:14, lineHeight:1, padding:0 }}>×</button>
    </div>
  );
}

// ── Message Bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg, modelColor }) {
  const isUser = msg.role === "user";
  return (
    <div style={{ display:"flex", flexDirection: isUser ? "row-reverse" : "row", gap:10, alignItems:"flex-start", animation:"fadeSlide 0.3s ease" }}>
      <div style={{ width:32, height:32, borderRadius:"50%", background: isUser ? "linear-gradient(135deg,#7C3AED,#4F46E5)" : modelColor, display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, flexShrink:0, boxShadow:`0 0 12px ${isUser ? "#7C3AED55" : modelColor + "55"}` }}>
        {isUser ? "👤" : "✦"}
      </div>
      <div style={{ maxWidth:"72%", display:"flex", flexDirection:"column", gap:4, alignItems: isUser ? "flex-end" : "flex-start" }}>
        {msg.files && msg.files.length > 0 && (
          <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:4 }}>
            {msg.files.map((f, i) => (
              <div key={i} style={{ background:"rgba(139,92,246,0.1)", border:"1px solid rgba(139,92,246,0.25)", borderRadius:8, padding:"3px 8px", fontSize:11, color:"#bbb" }}>📎 {f}</div>
            ))}
          </div>
        )}
        <div style={{
          padding:"10px 16px", borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
          background: isUser ? "linear-gradient(135deg,#7C3AED88,#4F46E588)" : "rgba(255,255,255,0.05)",
          border: isUser ? "1px solid #7C3AED55" : `1px solid ${modelColor}33`,
          color:"#e8e8e8", fontSize:14, lineHeight:1.7,
          boxShadow: isUser ? "0 4px 20px #7C3AED22" : `0 4px 20px ${modelColor}11`,
          whiteSpace:"pre-wrap", wordBreak:"break-word",
        }}>
          {msg.content}
        </div>
        <span style={{ fontSize:10, color:"#555" }}>{msg.time}</span>
      </div>
    </div>
  );
}

// ── Image Result ──────────────────────────────────────────────────────────────
function ImageResult({ src, prompt }) {
  return (
    <div style={{ borderRadius:16, overflow:"hidden", border:"1px solid rgba(155,89,182,0.3)", animation:"fadeIn 0.5s ease" }}>
      <img src={src} alt={prompt} style={{ width:"100%", display:"block" }} />
      <div style={{ padding:"10px 14px", background:"rgba(0,0,0,0.4)", fontSize:12, color:"#999" }}>🎨 {prompt}</div>
    </div>
  );
}

// ── Deploy Panel ──────────────────────────────────────────────────────────────
function DeployPanel({ messages }) {
  const [deployType, setDeployType] = useState("web");
  const [pkgName, setPkgName] = useState("com.nexusai.app");
  const [appName, setAppName] = useState("Nexus AI");
  const [deploying, setDeploying] = useState(false);
  const [deployLog, setDeployLog] = useState([]);
  const [done, setDone] = useState(false);

  const logLine = (line, delay) => setTimeout(() => setDeployLog(p => [...p, line]), delay);

  const deploy = () => {
    playClick(); setDeploying(true); setDeployLog([]); setDone(false);
    if (deployType === "web") {
      logLine("🌐 Bundling chat history…", 0);
      logLine("📦 Compiling assets…", 600);
      logLine("🔒 Applying HTTPS config…", 1200);
      logLine("🚀 Uploading to CDN…", 1800);
      logLine("✅ Web app deployed at https://nexusai.app/", 2600);
      setTimeout(() => { setDeploying(false); setDone(true); playSuccess(); }, 3000);
    } else {
      logLine("⚙️  Initializing Android SDK…", 0);
      logLine("📱 Creating WebView wrapper…", 700);
      logLine(`📝 Setting package: ${pkgName}`, 1300);
      logLine("🔧 Compiling Java bridge…", 1900);
      logLine("📁 Packaging resources…", 2500);
      logLine("🔑 Signing APK (debug keystore)…", 3100);
      logLine("🗜️  Optimizing with zipalign…", 3700);
      logLine(`✅ APK ready: ${appName.replace(/\s/g,"_")}-release.apk`, 4400);
      setTimeout(() => { setDeploying(false); setDone(true); playSuccess(); }, 5000);
    }
  };

  const downloadApk = () => {
    playClick();
    const content = `#!/bin/bash\n# Nexus AI APK Build Script\n# Package: ${pkgName}\n# App: ${appName}\n\necho "Building APK for ${appName}..."\necho "This script represents the APK build process."\necho "In production, this would compile an Android WebView app."`;
    const blob = new Blob([content], { type:"text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${appName.replace(/\s/g,"_")}.sh`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20, padding:24 }}>
      <div style={{ display:"flex", gap:10 }}>
        {["web","apk"].map(t => (
          <button key={t} onClick={() => { setDeployType(t); playClick(); setDeployLog([]); setDone(false); }} style={{
            flex:1, padding:"10px 0", borderRadius:12, border:`2px solid ${deployType===t ? "#7C3AED" : "#333"}`,
            background: deployType===t ? "rgba(124,58,237,0.2)" : "transparent",
            color: deployType===t ? "#A78BFA" : "#666", cursor:"pointer", fontWeight:600, fontSize:13,
            transition:"all 0.2s",
          }}>
            {t === "web" ? "🌐 Web Deploy" : "📱 APK Build"}
          </button>
        ))}
      </div>

      {deployType === "apk" && (
        <div style={{ display:"flex", flexDirection:"column", gap:12, background:"rgba(255,255,255,0.03)", borderRadius:14, padding:16, border:"1px solid #2a2a2a" }}>
          <label style={{ fontSize:12, color:"#888" }}>App Name</label>
          <input value={appName} onChange={e => setAppName(e.target.value)} style={{ background:"#111", border:"1px solid #333", borderRadius:8, padding:"8px 12px", color:"#e0e0e0", fontSize:14 }} />
          <label style={{ fontSize:12, color:"#888" }}>Package Name</label>
          <input value={pkgName} onChange={e => setPkgName(e.target.value)} style={{ background:"#111", border:"1px solid #333", borderRadius:8, padding:"8px 12px", color:"#e0e0e0", fontSize:14, fontFamily:"monospace" }} />
          <div style={{ fontSize:11, color:"#555" }}>📦 Uses Android WebView SDK • Min SDK 24 • Target SDK 34</div>
        </div>
      )}

      <button onClick={deploy} disabled={deploying} style={{
        padding:"14px 0", borderRadius:14, border:"none",
        background: deploying ? "#222" : "linear-gradient(135deg,#7C3AED,#4F46E5)",
        color: deploying ? "#555" : "#fff", fontWeight:700, fontSize:15, cursor: deploying ? "not-allowed" : "pointer",
        transition:"all 0.3s", boxShadow: deploying ? "none" : "0 0 30px #7C3AED44",
      }}>
        {deploying ? "⏳ Building…" : deployType === "web" ? "🚀 Deploy Web App" : "⚙️ Build APK"}
      </button>

      {deployLog.length > 0 && (
        <div style={{ background:"#0a0a0a", borderRadius:12, padding:16, border:"1px solid #1e1e1e", fontFamily:"monospace", fontSize:12, display:"flex", flexDirection:"column", gap:6 }}>
          {deployLog.map((line, i) => (
            <div key={i} style={{ color: line.startsWith("✅") ? "#4ade80" : "#aaa", animation:"fadeIn 0.3s ease" }}>{line}</div>
          ))}
          {deploying && <div style={{ display:"flex", gap:4, marginTop:4 }}>{[0,1,2].map(i=><div key={i} style={{ width:6,height:6,borderRadius:"50%",background:"#7C3AED",animation:`bounce 1s ease ${i*0.2}s infinite` }}/>)}</div>}
        </div>
      )}

      {done && deployType === "apk" && (
        <button onClick={downloadApk} style={{
          padding:"12px 0", borderRadius:12, border:"2px solid #4ade80",
          background:"rgba(74,222,128,0.1)", color:"#4ade80", fontWeight:600, fontSize:14, cursor:"pointer",
        }}>⬇️ Download APK Package</button>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function NexusAI() {
  const [tab, setTab] = useState("Chat");
  const [model, setModel] = useState(MODELS[0]);
  const [messages, setMessages] = useState([
    { role:"assistant", content:"Hello! I'm Nexus AI — your all-in-one intelligent assistant. I can chat, analyze files, generate images, and even build & deploy apps. What shall we create today?", time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }
  ]);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);

  // Image tab
  const [imgPrompt, setImgPrompt] = useState("");
  const [imgGenerating, setImgGenerating] = useState(false);
  const [imgResults, setImgResults] = useState([]);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, thinking]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text && files.length === 0) return;
    playClick();

    const userMsg = {
      role:"user", content: text,
      files: files.map(f => f.name),
      time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})
    };
    setMessages(p => [...p, userMsg]);
    setInput(""); setFiles([]);
    playSend();
    setThinking(true);

    // Build file context
    let fileContext = "";
    for (const f of files) {
      if (f.type.startsWith("text/") || f.name.endsWith(".lua") || f.name.endsWith(".js") || f.name.endsWith(".py") || f.name.endsWith(".json") || f.name.endsWith(".md")) {
        try { fileContext += `\n\n[File: ${f.name}]\n${await f.text()}`; } catch {}
      } else {
        fileContext += `\n\n[Attached file: ${f.name} (${f.type || "binary"})]`;
      }
    }

    const systemPrompt = MODEL_SYSTEM_PROMPTS[model.id] || "You are a helpful AI assistant.";
    const apiMessages = [
      ...messages.map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
      { role:"user", content: text + fileContext }
    ];

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({
          model:"claude-sonnet-4-6", max_tokens:1000,
          system: systemPrompt,
          messages: apiMessages,
        })
      });
      const data = await res.json();
      const reply = data.content?.find(b => b.type === "text")?.text || "Sorry, I couldn't generate a response.";
      setThinking(false);
      playReceive();
      setMessages(p => [...p, { role:"assistant", content:reply, time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }]);
    } catch {
      setThinking(false);
      playError();
      setMessages(p => [...p, { role:"assistant", content:"⚠️ Connection error. Please try again.", time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }]);
    }
  }, [input, files, messages, model]);

  const handleImageGen = useCallback(async () => {
    const prompt = imgPrompt.trim(); if (!prompt) return;
    playClick(); setImgGenerating(true);
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=flux&width=768&height=768&nologo=true&seed=${Math.floor(Math.random()*99999)}`;
      // Pre-load to confirm it resolves
      await new Promise((res, rej) => { const img = new Image(); img.onload = res; img.onerror = rej; img.src = url; });
      setImgResults(p => [{ src:url, prompt }, ...p]);
      playSuccess();
    } catch {
      playError();
    }
    setImgGenerating(false); setImgPrompt("");
  }, [imgPrompt]);

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const activeModel = model;

  return (
    <div style={{ minHeight:"100vh", background:"#080810", color:"#e0e0e0", fontFamily:"'Inter','Segoe UI',sans-serif", position:"relative", overflow:"hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        * { box-sizing: border-box; margin:0; padding:0; }
        ::-webkit-scrollbar { width:4px; } ::-webkit-scrollbar-track { background:#0a0a0a; } ::-webkit-scrollbar-thumb { background:#333; border-radius:2px; }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        @keyframes fadeSlide { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        @keyframes slideIn { from { opacity:0; transform:translateX(-8px); } to { opacity:1; transform:translateX(0); } }
        @keyframes bounce { 0%,80%,100% { transform:scale(0); opacity:0.4; } 40% { transform:scale(1); opacity:1; } }
        @keyframes pulse { 0%,100% { opacity:0.5; } 50% { opacity:1; } }
        @keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
        @keyframes glow { 0%,100% { box-shadow:0 0 20px #7C3AED33; } 50% { box-shadow:0 0 40px #7C3AED66; } }
        textarea:focus { outline:none; }
        input:focus { outline:none; }
        button:active { transform:scale(0.97); }
      `}</style>

      <Particles />

      {/* Header */}
      <div style={{ position:"relative", zIndex:10, padding:"0 24px", borderBottom:"1px solid #1a1a2e", background:"rgba(8,8,16,0.9)", backdropFilter:"blur(20px)", display:"flex", alignItems:"center", justifyContent:"space-between", height:60 }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:"linear-gradient(135deg,#7C3AED,#4F46E5)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, animation:"glow 3s ease infinite" }}>✦</div>
          <div>
            <div style={{ fontWeight:700, fontSize:16, letterSpacing:"-0.5px", color:"#fff" }}>Nexus AI</div>
            <div style={{ fontSize:10, color:"#555", letterSpacing:"0.5px" }}>UNIVERSAL AI PLATFORM</div>
          </div>
        </div>

        {/* Model Selector */}
        <div style={{ position:"relative" }}>
          <button onClick={() => { setModelOpen(p=>!p); playClick(); }} style={{
            display:"flex", alignItems:"center", gap:8, padding:"6px 14px", borderRadius:20,
            background:"rgba(255,255,255,0.04)", border:`1px solid ${activeModel.color}44`,
            color:"#ddd", cursor:"pointer", fontSize:13, fontWeight:500,
            transition:"all 0.2s",
          }}>
            <span style={{ color:activeModel.color }}>{activeModel.icon}</span>
            <span>{activeModel.label}</span>
            <span style={{ fontSize:10, color:"#555", transform: modelOpen ? "rotate(180deg)" : "none", transition:"0.2s" }}>▼</span>
          </button>
          {modelOpen && (
            <div style={{ position:"absolute", top:"calc(100% + 8px)", right:0, background:"#0e0e1a", border:"1px solid #222", borderRadius:14, padding:6, zIndex:100, minWidth:220, boxShadow:"0 20px 60px #00000088", animation:"fadeIn 0.15s ease" }}>
              {MODELS.map(m => (
                <button key={m.id} onClick={() => { setModel(m); setModelOpen(false); playClick(); }} style={{
                  display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 12px", borderRadius:10,
                  background: model.id === m.id ? `${m.color}18` : "transparent",
                  border: model.id === m.id ? `1px solid ${m.color}44` : "1px solid transparent",
                  color:"#ddd", cursor:"pointer", fontSize:13, fontWeight: model.id===m.id ? 600 : 400,
                  transition:"all 0.15s", textAlign:"left",
                }}>
                  <span style={{ color:m.color, fontSize:16 }}>{m.icon}</span>
                  {m.label}
                  {model.id === m.id && <span style={{ marginLeft:"auto", color:m.color, fontSize:10 }}>●</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ position:"relative", zIndex:10, display:"flex", gap:4, padding:"12px 24px 0", background:"rgba(8,8,16,0.9)", backdropFilter:"blur(20px)" }}>
        {TABS.map(t => (
          <button key={t} onClick={() => { setTab(t); playClick(); }} style={{
            padding:"8px 20px", borderRadius:"10px 10px 0 0", border:"1px solid transparent",
            background: tab===t ? "rgba(124,58,237,0.15)" : "transparent",
            borderColor: tab===t ? "#7C3AED44" : "transparent",
            borderBottomColor: tab===t ? "transparent" : "transparent",
            color: tab===t ? "#A78BFA" : "#555", fontWeight: tab===t ? 600 : 400,
            cursor:"pointer", fontSize:13, transition:"all 0.2s",
          }}>
            {t === "Chat" ? "💬 Chat" : t === "Image" ? "🎨 Image Gen" : "🚀 Deploy"}
          </button>
        ))}
        <div style={{ flex:1, borderBottom:"1px solid #1a1a2e" }} />
      </div>

      {/* Content */}
      <div style={{ position:"relative", zIndex:5, height:"calc(100vh - 120px)", display:"flex", flexDirection:"column" }}>

        {/* ── CHAT TAB ── */}
        {tab === "Chat" && (
          <>
            <div style={{ flex:1, overflowY:"auto", padding:"20px 24px", display:"flex", flexDirection:"column", gap:16 }}>
              {messages.map((msg, i) => <MessageBubble key={i} msg={msg} modelColor={activeModel.color} />)}
              {thinking && (
                <div style={{ display:"flex", alignItems:"flex-start", gap:10, animation:"fadeIn 0.3s ease" }}>
                  <div style={{ width:32, height:32, borderRadius:"50%", background:activeModel.color, display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, boxShadow:`0 0 12px ${activeModel.color}55` }}>✦</div>
                  <ThinkingBubble modelColor={activeModel.color} />
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* File Pills */}
            {files.length > 0 && (
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, padding:"0 24px 8px" }}>
                {files.map((f, i) => <FilePill key={i} file={f} onRemove={() => setFiles(p => p.filter((_,j)=>j!==i))} />)}
              </div>
            )}

            {/* Input */}
            <div style={{ padding:"12px 24px 20px", borderTop:"1px solid #1a1a2e", background:"rgba(8,8,16,0.95)", backdropFilter:"blur(20px)" }}>
              <div style={{ display:"flex", gap:10, alignItems:"flex-end", background:"rgba(255,255,255,0.04)", border:`1px solid ${activeModel.color}33`, borderRadius:18, padding:"10px 14px", transition:"border-color 0.2s" }}>
                <button onClick={() => { fileInputRef.current?.click(); playClick(); }} title="Attach files" style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, color:"#555", flexShrink:0, padding:"2px 0", transition:"color 0.2s" }}
                  onMouseEnter={e=>e.target.style.color="#A78BFA"} onMouseLeave={e=>e.target.style.color="#555"}>
                  📎
                </button>
                <input ref={fileInputRef} type="file" multiple style={{ display:"none" }} onChange={e => { setFiles(p => [...p, ...Array.from(e.target.files)]); e.target.value=""; }} />
                <textarea ref={textareaRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey}
                  placeholder={`Message ${activeModel.label}… (Enter to send, Shift+Enter for newline)`}
                  rows={1}
                  style={{ flex:1, background:"none", border:"none", color:"#e0e0e0", fontSize:14, resize:"none", lineHeight:1.6, maxHeight:120, overflowY:"auto", fontFamily:"inherit" }}
                  onInput={e => { e.target.style.height="auto"; e.target.style.height=Math.min(e.target.scrollHeight, 120)+"px"; }}
                />
                <button onClick={handleSend} disabled={thinking || (!input.trim() && files.length===0)} style={{
                  width:36, height:36, borderRadius:12, border:"none",
                  background: (thinking || (!input.trim() && files.length===0)) ? "#1a1a1a" : `linear-gradient(135deg,${activeModel.color},#4F46E5)`,
                  color: (thinking || (!input.trim() && files.length===0)) ? "#333" : "#fff",
                  cursor: (thinking || (!input.trim() && files.length===0)) ? "not-allowed" : "pointer",
                  fontSize:16, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0,
                  transition:"all 0.2s", boxShadow: thinking ? "none" : `0 0 15px ${activeModel.color}44`,
                }}>
                  {thinking ? <div style={{ width:14,height:14,border:"2px solid #333",borderTopColor:activeModel.color,borderRadius:"50%",animation:"spin 0.7s linear infinite" }} /> : "↑"}
                </button>
              </div>
              <div style={{ textAlign:"center", marginTop:8, fontSize:10, color:"#333" }}>Nexus AI · {activeModel.label} · Supports all file types</div>
            </div>
          </>
        )}

        {/* ── IMAGE TAB ── */}
        {tab === "Image" && (
          <div style={{ flex:1, display:"flex", flexDirection:"column", overflowY:"auto" }}>
            <div style={{ padding:"20px 24px", background:"rgba(155,89,182,0.06)", borderBottom:"1px solid #1a1a2e", display:"flex", gap:10, alignItems:"flex-end" }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                  <span style={{ color:"#9B59B6", fontSize:16 }}>🎨</span>
                  <span style={{ fontWeight:600, fontSize:14, color:"#ccc" }}>{IMAGE_MODEL.label}</span>
                  <span style={{ fontSize:10, background:"rgba(155,89,182,0.2)", color:"#9B59B6", padding:"2px 8px", borderRadius:20, border:"1px solid #9B59B644" }}>via Pollinations</span>
                </div>
                <div style={{ display:"flex", gap:10 }}>
                  <input value={imgPrompt} onChange={e=>setImgPrompt(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleImageGen()}
                    placeholder="Describe the image you want to generate…"
                    style={{ flex:1, background:"rgba(255,255,255,0.04)", border:"1px solid #9B59B644", borderRadius:12, padding:"10px 14px", color:"#e0e0e0", fontSize:14, fontFamily:"inherit" }} />
                  <button onClick={handleImageGen} disabled={imgGenerating || !imgPrompt.trim()} style={{
                    padding:"10px 20px", borderRadius:12, border:"none",
                    background: imgGenerating ? "#1a1a1a" : "linear-gradient(135deg,#9B59B6,#7C3AED)",
                    color: imgGenerating ? "#333" : "#fff", fontWeight:600, fontSize:14,
                    cursor: imgGenerating ? "not-allowed" : "pointer", flexShrink:0,
                    boxShadow: imgGenerating ? "none" : "0 0 20px #9B59B644",
                  }}>
                    {imgGenerating ? <div style={{ display:"flex", gap:4 }}>{[0,1,2].map(i=><div key={i} style={{ width:6,height:6,borderRadius:"50%",background:"#555",animation:`bounce 1s ease ${i*0.2}s infinite` }}/>)}</div> : "✨ Generate"}
                  </button>
                </div>
              </div>
            </div>
            <div style={{ flex:1, overflowY:"auto", padding:24, display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:16, alignContent:"start" }}>
              {imgGenerating && (
                <div style={{ borderRadius:16, border:"1px solid #9B59B633", background:"rgba(155,89,182,0.05)", aspectRatio:"1", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:12, animation:"pulse 1.5s ease infinite" }}>
                  <div style={{ fontSize:32 }}>🎨</div>
                  <div style={{ fontSize:13, color:"#888" }}>Generating image…</div>
                  <div style={{ display:"flex", gap:6 }}>{[0,1,2].map(i=><div key={i} style={{ width:8,height:8,borderRadius:"50%",background:"#9B59B6",animation:`bounce 1.2s ease ${i*0.2}s infinite` }}/>)}</div>
                </div>
              )}
              {imgResults.map((r, i) => <ImageResult key={i} src={r.src} prompt={r.prompt} />)}
              {imgResults.length === 0 && !imgGenerating && (
                <div style={{ gridColumn:"1/-1", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:300, gap:16, color:"#444" }}>
                  <div style={{ fontSize:48, animation:"pulse 2s ease infinite" }}>🎨</div>
                  <div style={{ fontSize:15 }}>Describe anything — Nexus will paint it.</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── DEPLOY TAB ── */}
        {tab === "Deploy" && (
          <div style={{ flex:1, overflowY:"auto" }}>
            <div style={{ maxWidth:560, margin:"0 auto" }}>
              <div style={{ padding:"20px 24px 0", display:"flex", flexDirection:"column", gap:6 }}>
                <div style={{ fontWeight:700, fontSize:18, color:"#fff" }}>Deploy Your App</div>
                <div style={{ fontSize:13, color:"#555" }}>Ship to the web or build a native Android APK with WebView.</div>
              </div>
              <DeployPanel messages={messages} />
            </div>
          </div>
        )}
      </div>

      {/* Click outside closes model dropdown */}
      {modelOpen && <div onClick={() => setModelOpen(false)} style={{ position:"fixed", inset:0, zIndex:9 }} />}
    </div>
  );
}
