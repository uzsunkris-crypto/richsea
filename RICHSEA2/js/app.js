/* =========================================
   RICHSEA — Global Interactivity & Chatbot
   ========================================= */

/* ====== CONFIG ====== */
const RICHSEA_CONTRACT = "0xb93d116A1CB1AEE03A64053542Ec966368652873";
const CG_RICHSEA = 'https://api.coingecko.com/api/v3/simple/token_price/bsc?contract_addresses=${RICHSEA_CONTRACT}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true&include_24hr_vol=true';
const CG_BNB     = 'https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd&include_24hr_change=true';

/* ====== Helpers ====== */
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
const el = (tag, cls) => { const n = document.createElement(tag); if(cls) n.className = cls; return n; };
const fmt = (n, d=2) => n==null ? "—" : Number(n).toLocaleString(undefined, {maximumFractionDigits:d});
async function fetchJson(url, timeout=10000){
  const ctrl = new AbortController();
  const id = setTimeout(()=>ctrl.abort(), timeout);
  try{
    const res = await fetch(url, { signal: ctrl.signal });
    if(!res.ok) throw new Error(res.statusText);
    return await res.json();
  } finally { clearTimeout(id); }
}

/* =========================================
   OCEAN: Bubbles on scroll + Turbulence Pulse
   ========================================= */
const ocean = $("#ocean");
let lastBubble = 0;

function spawnBubble(x, y){
  const b = el("span");
  b.style.position="fixed";
  b.style.left = (x|| (Math.random()*window.innerWidth)) + "px";
  b.style.top  = (y|| (window.innerHeight-20)) + "px";
  const size = 6 + Math.random()*10;
  b.style.width = b.style.height = size + "px";
  b.style.borderRadius="50%";
  b.style.background="rgba(186, 244, 255, .85)";
  b.style.boxShadow="0 0 8px rgba(186,244,255,.6)";
  b.style.pointerEvents="none";
  b.style.zIndex=1;
  b.style.animation = "bubbleUp 1.6s linear forwards";
  document.body.appendChild(b);
  setTimeout(()=>b.remove(), 1700);
}
// bubble keyframes (inject once)
(function ensureBubbleCSS(){
  if(document.getElementById("bubbleCSS")) return;
  const style = document.createElement("style");
  style.id="bubbleCSS";
  style.textContent = `
  @keyframes bubbleUp {
    from { transform: translateY(0); opacity:.95; }
    to   { transform: translateY(-160px); opacity:0; }
  }`;
  document.head.appendChild(style);
})();

function turbulencePulse(){
  if(!ocean) return;
  ocean.classList.add("pulse");
  clearTimeout(turbulencePulse._t);
  turbulencePulse._t = setTimeout(()=> ocean.classList.remove("pulse"), 420);
}

window.addEventListener("scroll", ()=>{
  const now = performance.now();
  if(now - lastBubble > 120){
    spawnBubble();
    lastBubble = now;
  }
  turbulencePulse();
});

/* =========================================
   TICKER + TOKEN WIDGET (CoinGecko)
   ========================================= */
async function loadTicker(){
  const ticker = $("#ticker");
  if(!ticker) return;
  try{
    const [rs, bnb] = await Promise.all([
      fetchJson(CG_RICHSEA).catch(()=>null),
      fetchJson(CG_BNB).catch(()=>null),
    ]);

    ticker.innerHTML = "";

    // RICHSEA
    if(rs && rs[RICHSEA_CONTRACT.toLowerCase()]){
      const t = rs[RICHSEA_CONTRACT.toLowerCase()];
      const price = t.usd, chg = t.usd_24h_change, mcap = t.usd_market_cap, vol = t.usd_24h_vol;
      ticker.append(
        tickerItem("$RICHSEA", price, chg),
        tickerItem("MCAP", mcap, null),
        tickerItem("VOL 24h", vol, null),
      );
      // Fill widget if present
      $("#rsPrice") && ($("#rsPrice").textContent = '$ ${fmt(price, 6)}');
      if($("#rsChange")){
        $("#rsChange").textContent = '${chg>=0?"+":""}${fmt(chg,2)}%';
        $("#rsChange").className = "stat-value " + (chg>=0 ? "t-up" : "t-down");
      }
      $("#rsMcap") && ($("#rsMcap").textContent = '$ ${fmt(mcap, 0)}');
      $("#rsVol")  && ($("#rsVol").textContent  = '$ ${fmt(vol, 0)}');
    } else {
      ticker.append(tickerItem("$RICHSEA", "N/A", null));
    }

    // BNB
    if(bnb && bnb.binancecoin){
      const p = bnb.binancecoin.usd;
      const c = bnb.binancecoin.usd_24h_change;
      ticker.append(tickerItem("BNB", N/A));
    }
  } catch(e){
    console.warn("Ticker failed:", e);
  } finally {
    // trailing spinner (hidden by default)
    const sp = el("div","spinner"); sp.style.display="none"; ticker.append(sp);
  }
}
function tickerItem(label, value, change){
  const item = el("div","ticker-item");
  const name = el("span"); name.textContent = label;
  const val = el("strong"); val.textContent = (typeof value === "number") ? '$${fmt(value)}' : value;
  item.append(name, val);
  if(typeof change === "number"){
    const ch = el("span");
    ch.textContent = '${change>=0?"+":""}${fmt(change,2)}%';
    ch.className = change>=0 ? "t-up" : "t-down";
    item.append(ch);
  }
  return item;
}
$("#refreshPrices")?.addEventListener("click", loadTicker);
$("#contractCopy")?.addEventListener("click", async (e)=>{
  try{
    await navigator.clipboard.writeText(e.target.textContent.trim());
    e.target.classList.add("copied");
    e.target.title = "Copied!";
    setTimeout(()=>{ e.target.classList.remove("copied"); e.target.title="Click to copy" }, 1200);
  }catch{}
});

/* =========================================
   NEWS Auto Slider (4 per row desktop, 2 per row mobile)
   ========================================= */
function autoSlideRail(trackSel, opts={}) {
  const track = $(trackSel);
  if(!track) return;
  const speed = opts.speed || 0.6; // px per frame
  let rafId, dir = 1;

  function step(){
    track.scrollLeft += speed * dir;
    // bounce at ends
    if(track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) dir = -1;
    else if(track.scrollLeft <= 2) dir = 1;
    rafId = requestAnimationFrame(step);
  }

  // pause on hover / focus
  track.addEventListener("mouseenter", ()=> cancelAnimationFrame(rafId));
  track.addEventListener("mouseleave", ()=> { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(step); });

  // start
  rafId = requestAnimationFrame(step);
}
document.addEventListener("DOMContentLoaded", ()=>{
  autoSlideRail(".news-track", { speed: 0.9 });
  autoSlideRail(".videos-track", { speed: 0.8 });
});

/* =========================================
   VIDEOS — Basic YouTube embed enhancer (optional)
   ========================================= */
function enhanceVideoCards(){
  $$(".video-card[data-yt]").forEach(card=>{
    const id = card.getAttribute("data-yt");
    card.innerHTML = `
      <div class="yt-wrap" style="position:relative;padding-top:56.25%;border-radius:12px;overflow:hidden">
        <iframe loading="lazy" src="https://www.youtube.com/embed/${id}" title="RichSea Video"
          style="position:absolute;inset:0;width:100%;height:100%;border:0" allowfullscreen></iframe>
      </div>
      <div class="small muted" style="margin-top:.4rem">${card.getAttribute("data-title")||""}</div>
    `;
  });
}
document.addEventListener("DOMContentLoaded", enhanceVideoCards);

/* =========================================
   TOKENOMICS — 3D-ish glowing pie (Canvas)
   ========================================= */
function drawTokenPie(){
  const canvas = $("#tokenPie");
  const wrap = $("#tokenPieWrap");
  if(!canvas || !wrap) return;

  const ctx = canvas.getContext("2d");
  const DPR = window.devicePixelRatio || 1;
  const W = Math.min(760, wrap.clientWidth - 20);
  const H = Math.round(W * 0.6);
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W+"px"; canvas.style.height = H+"px";
  ctx.scale(DPR, DPR);

  // example segments (must match your HTML legend & percentages)
  const segments = [
    { label:"Liquidity Pool", pct:40, color:"#00ccff" },
    { label:"Farming Rewards", pct:30, color:"#6af3ff" },
    { label:"Treasury & Growth", pct:20, color:"#7efff5" },
    { label:"Team (Vested)", pct:10, color:"#9ad5ff" },
  ];

  const cx = W/2, cy = H*0.55, r = Math.min(W, H*1.5)/3.3;
  const depth = 18; // “3D” thickness
  const startAngle = -Math.PI/2;

  // draw depth (darkened)
  segments.reduce((ang, s)=>{
    const a0 = ang;
    const a1 = ang + (Math.PI*2) * (s.pct/100);
    // side wall
    ctx.beginPath();
    ctx.moveTo(cx + r*Math.cos(a0), cy + r*Math.sin(a0));
    ctx.arc(cx, cy, r, a0, a1);
    ctx.lineTo(cx + r*Math.cos(a1), cy + depth + r*Math.sin(a1));
    ctx.arc(cx, cy+depth, r, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = shade(s.color, -25);
    ctx.fill();
    return a1;
  }, startAngle);

  // top surface
  ctx.save();
  ctx.shadowColor = "rgba(0,204,255,.35)";
  ctx.shadowBlur = 28;
  segments.reduce((ang, s)=>{
    const a0 = ang;
    const a1 = ang + (Math.PI*2) * (s.pct/100);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    const grad = ctx.createRadialGradient(cx-r*0.2, cy-r*0.2, r*0.1, cx, cy, r);
    grad.addColorStop(0, s.color);
    grad.addColorStop(1, shade(s.color, -10));
    ctx.fillStyle = grad;
    ctx.fill();
    return a1;
  }, startAngle);
  ctx.restore();

  // hover tooltip
  const tip = $("#pieTip") || (function(){
    const t = el("div","pie-tip"); t.id="pieTip"; wrap.appendChild(t); return t;
  })();

  canvas.onmousemove = (e)=>{
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left);
    const y = (e.clientY - rect.top);
    const px = x - cx, py = y - cy;
    const dist = Math.hypot(px, py);
    const ang = Math.atan2(py, px);
    let theta = ang;
    if(theta < startAngle) theta += Math.PI*2;
    if(dist <= r && dist >= 0){
      let acc = startAngle;
      for(const s of segments){
        const a1 = acc + (Math.PI*2)*(s.pct/100);
        if(theta >= acc && theta <= a1){
          tip.style.display="block";
          tip.style.left = e.clientX + "px";
          tip.style.top  = e.clientY + "px";
          tip.textContent = '${s.label} — ${s.pct}%';
          return;
        }
        acc = a1;
      }
    }
    tip.style.display="none";
  };
}
function shade(hex, amt){
  // simple hex shade
  let c = hex.replace('#','');
  if(c.length===3) c = c.split('').map(x=>x+x).join('');
  const num = parseInt(c, 16);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0x00FF) + amt;
  let b = (num & 0x0000FF) + amt;
  r = Math.max(Math.min(255,r),0); g = Math.max(Math.min(255,g),0); b = Math.max(Math.min(255,b),0);
  return "#" + (b | (g << 8) | (r << 16)).toString(16).padStart(6,'0');
}
window.addEventListener("resize", drawTokenPie);

/* =========================================
   CHATBOT — RichSea Assistant
   ========================================= */
const chatFab = $("#chatFab");
const chatPanel = $("#chatPanel");
const chatClose = $("#chatClose");
const chatBody = $("#chatBody");
const chatText = $("#chatText");
const chatSend = $("#chatSend");
const mouth = $("#botMouth") || $(".bot-mouth");

// voice state
let VOICE_PREF = localStorage.getItem("rs_voice") || "female";
let TTS_ON = true;

// welcome vs welcome back
function greetIfNeeded(){
  if(!chatBody) return;
  const seen = localStorage.getItem("rs_seen");
  const visits = Number(localStorage.getItem("rs_visits")||0) + 1;
  localStorage.setItem("rs_visits", String(visits));

  if(!seen){
    pushMsg("👋 Welcome to RICHSEA! I’m your assistant. Ask me anything about the project.");
    speak("Welcome to RichSea! I am your assistant. Ask me anything about the project.");
    localStorage.setItem("rs_seen","yes");
  } else {
    pushMsg("👋 Welcome back! Need the latest on RichSea?");
    speak("Welcome back! Need the latest on RichSea?");
  }
}

function pushMsg(text, isUser=false){
  if(!chatBody) return;
  const m = el("div","chat-msg" + (isUser?" user":""));
  m.textContent = text;
  chatBody.appendChild(m);
  chatBody.scrollTop = chatBody.scrollHeight;
}

/* ====== Q&A (RichSea-only) ====== */
const FAQ = [
  {q:/\b(what is|about|intro|richsea)\b/i, a:"RichSea is a SocialFi project on BSC that blends social engagement and DeFi to help the community build wealth through quests, contests, and staking."},
  {q:/\b(contract|address|ca)\b/i, a:'RichSea contract: ${RICHSEA_CONTRACT}'},
  {q:/\b(tokenomics|supply|distribution)\b/i, a:"Tokenomics: Liquidity 40%, Farming 30%, Treasury & Growth 20%, Team (vested) 10%. Circulating supply updates live on the site."},
  {q:/\b(buy|purchase)\b/i, a:"You can get $RICH via our Buy flow on the homepage. We’ll route you to a DEX with your slippage prefilled."},
  {q:/\b(news|update|roadmap)\b/i, a:"Check the News section for official announcements, listings, and dev updates."},
  {q:/\b(community|comment|engage)\b/i, a:"Head to Community to like 💙 and comment on official posts. Connect with other holders."},
  {q:/\b(dashboard|stake|farm|earn)\b/i, a:"Dashboard shows staking stats, yield estimates, and a clean experience to start earning."},
];

function botReply(text){
  // non-RichSea guardrail:
  const whitelist = /(richsea|\$?rich|bsc|tokenomics|contract|staking|contest|dashboard|news|community|buy|address|roadmap|supply|holders|liquidity|farming)/i;
  if(!whitelist.test(text)){
    return "I’m optimized for RichSea topics only. Try asking about tokenomics, contract, staking, contests, or news.";
  }
  const hit = FAQ.find(x=> x.q.test(text));
  return hit ? hit.a : "Here to help with RichSea specifics—try: “What’s the contract?”, “Show tokenomics”, or “How do I earn?”";
}

/* ====== UI bindings ====== */
chatFab?.addEventListener("click", ()=>{
  if(!chatPanel) return;
  chatPanel.hidden = !chatPanel.hidden;
  if(!chatPanel.hidden && chatBody && chatBody.childElementCount===0){
    greetIfNeeded();
  }
});

chatClose?.addEventListener("click", ()=> chatPanel.hidden=true);

chatSend?.addEventListener("click", ()=>{
  const t = chatText.value.trim();
  if(!t) return;
  pushMsg(t, true);
  chatText.value="";
  const reply = botReply(t);
  setTimeout(()=>{
    pushMsg(reply);
    speak(reply);
  }, 250);
});

chatText?.addEventListener("keydown", (e)=>{
  if(e.key==="Enter") chatSend?.click();
});

/* ====== Voice controls (male/female + toggle sound) ====== */
function initVoiceChips(){
  const femaleBtn = $("#voiceFemale");
  const maleBtn = $("#voiceMale");
  const soundBtn = $("#soundToggle");
  function setActive(){
    femaleBtn?.classList.toggle("active", VOICE_PREF==="female");
    maleBtn?.classList.toggle("active", VOICE_PREF==="male");
    soundBtn && (soundBtn.textContent = TTS_ON ? "🔊" : "🔇");
  }
  femaleBtn?.addEventListener("click", ()=>{ VOICE_PREF="female"; localStorage.setItem("rs_voice","female"); setActive(); });
  maleBtn?.addEventListener("click", ()=>{ VOICE_PREF="male"; localStorage.setItem("rs_voice","male"); setActive(); });
  soundBtn?.addEventListener("click", ()=>{ TTS_ON=!TTS_ON; setActive(); });
  setActive();
}

/* ====== Web Speech (TTS) with mouth sync ====== */
function speak(text){
  if(!TTS_ON || !("speechSynthesis" in window)) return;
  const utt = new SpeechSynthesisUtterance(text);
  utt.rate = 1; utt.pitch = VOICE_PREF==="female" ? 1.1 : 0.9; utt.volume = 1;

  // choose a voice that matches preference if available
  const voices = speechSynthesis.getVoices();
  const pick = voices.find(v=> VOICE_PREF==="female" ? /female|woman/i.test(v.name) : /male|man|daniel|alex/i.test(v.name)) || voices[0];
  if(pick) utt.voice = pick;

  // mouth animation
  if(mouth){
    utt.onstart = ()=> mouth.classList.add("talk");
    utt.onend = ()=> mouth.classList.remove("talk");
    utt.onpause = ()=> mouth.classList.remove("talk");
    utt.onresume = ()=> mouth.classList.add("talk");
  }
  speechSynthesis.speak(utt);
}
// ensure voices are loaded
if("speechSynthesis" in window){
  window.speechSynthesis.onvoiceschanged = ()=>{};
}

/* =========================================
   FIRST LOAD + INIT
   ========================================= */
document.addEventListener("DOMContentLoaded", ()=>{
  // Ocean init doesn’t need anything further (handled by listeners)
  loadTicker();
  setInterval(loadTicker, 30000);

  // Token Pie (draw only if present)
  drawTokenPie();

  // Voice chips
  initVoiceChips();

  // Optional: auto-open chat on very first visit
  if(!localStorage.getItem("rs_seen") && chatFab){
    setTimeout(()=> chatFab.click(), 800);
  }
});