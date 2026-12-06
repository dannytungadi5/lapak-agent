(function(){
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function fb(text,done){const a=document.createElement("textarea");a.value=text;document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(e){}a.remove();done()}
function cp(btn,text){const done=()=>{const o=btn.textContent;btn.textContent="Copied";setTimeout(()=>btn.textContent=o,1200)};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,()=>fb(text,done));else fb(text,done)}
function fmt(ts){return new Date(ts).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}
window.renderPurchase=function(el,p){
 const pack=p.pack,tx=p.tx;
 let h=`<div class="sum"><h2>${esc(pack.business&&pack.business.businessName?"Pack for "+pack.business.businessName:"Your 7-day pack")}</h2>`+
  `<table><tr><td>Paid</td><td>${esc(fmt(p.paidAt))}</td></tr><tr><td>Amount</td><td>0.99 USDT</td></tr>`+
  `<tr><td>Valid until</td><td>${esc(fmt(p.expiresAt))} (7 days)</td></tr>`+
  (tx?`<tr><td>Transaction</td><td><a href="https://celoscan.io/tx/${esc(tx)}" target="_blank" rel="noopener"><code>${esc(tx)}</code></a></td></tr>`:"")+
  `<tr><td>Written by</td><td>${esc(pack.engine==="llm"?"AI":pack.engine==="mixed"?"AI + templates":"templates")}</td></tr></table></div>`;
 h+=`<button class="cp" id="cpall" style="width:100%">Copy all 7 days</button>`;
 h+=pack.days.map((d,i)=>`<div class="day"><div class="hd"><span class="n">Day ${esc(d.day)}</span><span class="t">${esc(d.theme)}</span></div><p>${esc(d.caption)}</p><div class="tags">${esc(d.hashtags.join(" "))}</div><div class="meta">Best time: ${esc(d.bestTime)}</div><button class="cp" data-i="${i}" data-k="c">Copy caption</button><button class="cp" data-i="${i}" data-k="a">Copy caption + hashtags</button></div>`).join("");
 const w=document.createElement("div");w.innerHTML=h;
 w.querySelectorAll(".cp[data-i]").forEach(b=>b.onclick=()=>{const d=pack.days[+b.dataset.i];cp(b,b.dataset.k==="c"?d.caption:d.caption+"\n\n"+d.hashtags.join(" "))});
 const allText=pk=>pk.days.map(d=>"Day "+d.day+" ("+d.theme+")\n"+d.caption+"\n"+d.hashtags.join(" ")+"\nBest time: "+d.bestTime).join("\n\n");
 const ca=w.querySelector("#cpall");if(ca)ca.onclick=()=>cp(ca,allText(pack));
 el.appendChild(w);
};
window.PV_CSS=`body{font:16px/1.45 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:16px;background:#fffaf0;color:#111}
h1{font-size:22px}.card{background:#fff;border:2px solid #111;border-radius:12px;padding:12px;margin:12px 0}
button{font:inherit;font-weight:700;border:2px solid #111;border-radius:10px;background:#ffd84d;padding:12px 16px;width:100%;margin:6px 0}button:disabled{opacity:.4}
code,pre{font-size:12px;word-break:break-all;white-space:pre-wrap}.bad{color:#b00020;font-weight:700}.ok{color:#0a6b2c;font-weight:700}td{padding:2px 8px 2px 0;vertical-align:top;font-size:13px}
.sum{background:#e8f8ec;border:2px solid #111;border-radius:12px;padding:12px;margin:12px 0}.sum h2{margin:0 0 6px;font-size:18px}
.day{background:#fff;border:2px solid #111;border-radius:12px;padding:12px;margin:10px 0}.day .hd{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.day .n{font-weight:800;font-size:15px}.day .t{font-size:12px;background:#ffd84d;border:1.5px solid #111;border-radius:99px;padding:2px 8px}
.day p{margin:8px 0;font-size:15px}.tags{font-size:13px;color:#444;word-break:break-word}.meta{font-size:12px;color:#555;margin-top:6px}
#msg{overflow-wrap:anywhere}.cp{width:auto;padding:6px 12px;font-size:13px;margin:6px 6px 0 0;background:#fff}a{color:#0b57d0}.note{font-size:12px;color:#555}`;
})();
