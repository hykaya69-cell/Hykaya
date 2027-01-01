const KEY="hykaya_v12",THEME_KEY="hykaya_theme",PIN="2026",DEFAULT_WA="201020020343",CAT_SEP=" / ";
const SVG="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#141419"/><text x="300" y="210" text-anchor="middle" fill="#fff" font-size="34" font-family="Tahoma">hykaya store</text></svg>');
let db={whatsapp:DEFAULT_WA,hero:[],categories:[],catTree:[],catImages:{},products:[]},cart=[],cat="",mode="all",taps=0,heroIdx=0,heroTimer=null,editingProdId=null,catDraftTree=[],assigningCatKey="",selectedAssignIds=new Set();
let addImgsDraft=[],editImgsDraft=[],selectedSplitRoot="";
const cardImgIdx={};
const cardSwipeState={};

function withImagesPrefix(raw){
  const s=String(raw||"").trim().replace(/^\/+/,"");
  if(!s)return "";
  if(/^https?:\/\//i.test(s)||s.startsWith("data:"))return s;
  return s.startsWith("images/")?s:"images/"+s;
}
function stripImagesPrefix(raw){
  return String(raw||"").trim().replace(/^images\//i,"");
}
function toAbsoluteImgUrl(raw){
  const s=withImagesPrefix(raw);
  if(!s||s.startsWith("data:"))return "";
  try{return new URL(s,location.href).href;}catch{return s;}
}
function renderImgChips(modeType){
  const isEdit=modeType==="edit";
  const arr=isEdit?editImgsDraft:addImgsDraft;
  const box=document.getElementById(isEdit?"eImgChips":"pImgChips");
  if(!box)return;
  box.innerHTML=arr.map((src,i)=>`
    <span class="img-chip">
      <span>${stripImagesPrefix(src)}</span>
      <button type="button" onclick="removeImgChip('${modeType}',${i})" title="حذف">×</button>
    </span>
  `).join("");
}
function addImgChip(modeType){
  const isEdit=modeType==="edit";
  const inp=document.getElementById(isEdit?"eImgInput":"pImgInput");
  if(!inp)return;
  const parts=inp.value.split(/[\n,|]+/).map(withImagesPrefix).filter(Boolean);
  if(!parts.length)return toast("اكتب اسم الصورة");
  const target=isEdit?editImgsDraft:addImgsDraft;
  parts.forEach(p=>{if(!target.includes(p))target.push(p);});
  inp.value="";
  renderImgChips(modeType);
}
function removeImgChip(modeType,idx){
  const target=modeType==="edit"?editImgsDraft:addImgsDraft;
  target.splice(idx,1);
  renderImgChips(modeType);
}

function switchAdminTab(tab){
  document.querySelectorAll("#adminTabs .admin-tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
  document.querySelectorAll("#adminSheet .admin-panel").forEach(p=>p.classList.toggle("active",p.dataset.panel===tab));
}

function syncCardBg(){
  const isLight=document.body.classList.contains("light");
  document.querySelectorAll(".card-slider").forEach(slider=>{
    slider.classList.toggle("theme-light",isLight);
    slider.classList.toggle("theme-dark",!isLight);
  });
}

function applyTheme(t){
  const isLight=t!=="dark";
  document.body.classList.toggle("light",isLight);
  const btn=document.getElementById("themeBtn");
  if(btn)btn.textContent=isLight?"🌙":"☀️";
  localStorage.setItem(THEME_KEY,isLight?"light":"dark");
  syncCardBg();
}
function toggleTheme(){
  const cur=document.body.classList.contains("light")?"light":"dark";
  applyTheme(cur==="light"?"dark":"light");
}
function setNav(i){
  const nav=document.querySelector(".nav");
  if(nav)nav.style.setProperty("--nav-i",i);
  document.querySelectorAll(".nav-btn[data-idx]").forEach(b=>b.classList.toggle("active",Number(b.dataset.idx)===i));
}
function normalizeWA(v){
  const d=String(v||"").replace(/\D+/g,"");
  if(!d)return DEFAULT_WA;
  if(d.startsWith("01")&&d.length===11)return "2"+d;
  return d;
}
function parseImages(raw){
  if(Array.isArray(raw))return raw.map(x=>String(x||"").trim()).filter(Boolean);
  return String(raw||"").split(/[\n,|]+/).map(x=>x.trim()).filter(Boolean);
}
function getProdThumb(p){
  const imgs=parseImages(p?.images);
  return imgs[0]||SVG;
}
function parseCatPath(raw){
  if(Array.isArray(raw))return raw.map(x=>String(x||"").trim()).filter(Boolean);
  return String(raw||"").split("/").map(x=>x.trim()).filter(Boolean);
}
function formatCatPath(pathArr){
  return (pathArr||[]).join(CAT_SEP);
}
function getProdPath(p){
  const arr=parseCatPath(p?.categoryPath);
  if(arr.length)return arr;
  return parseCatPath(p?.category);
}
function isPathUnder(prodPath,selectedPath){
  if(!selectedPath.length)return true;
  if(prodPath.length<selectedPath.length)return false;
  return selectedPath.every((seg,i)=>prodPath[i]===seg);
}
function toast(m){const t=document.getElementById("toast");if(!t)return;t.textContent=m;t.style.display="block";clearTimeout(window._t);window._t=setTimeout(()=>t.style.display="none",1600)}

function addSpecRow(containerId,key="",val=""){
  const box=document.getElementById(containerId);
  if(!box)return;
  const row=document.createElement("div");
  row.className="spec-row";
  row.innerHTML=`
    <input class="spec-k" placeholder="المواصفة (مثلاً: البطارية)" value="${String(key).replace(/"/g,"&quot;")}">
    <span class="spec-sep">:</span>
    <input class="spec-v" placeholder="القيمة (مثلاً: 3600mAh)" value="${String(val).replace(/"/g,"&quot;")}">
    <button type="button" style="padding:6px 9px;background:#991b1b;color:#fff;border:none;border-radius:8px" onclick="this.parentElement.remove()">×</button>
  `;
  box.appendChild(row);
}
function setSpecRows(containerId,specsObj={}){
  const box=document.getElementById(containerId);
  if(!box)return;
  box.innerHTML="";
  const entries=Object.entries(specsObj||{});
  if(entries.length)entries.forEach(([k,v])=>addSpecRow(containerId,k,v));
  else addSpecRow(containerId,"","");
}
function readSpecRows(containerId){
  const box=document.getElementById(containerId);
  const specs={};
  if(!box)return specs;
  box.querySelectorAll(".spec-row").forEach(row=>{
    const k=(row.querySelector(".spec-k")?.value||"").trim();
    const v=(row.querySelector(".spec-v")?.value||"").trim();
    if(k&&v)specs[k]=v;
  });
  return specs;
}
function openSheet(id){
  if(id==="cartSheet")renderCart();
  if(id==="adminSheet"){
    switchAdminTab("products");
    const waEl=document.getElementById("waInput");
    if(waEl)waEl.value=db.whatsapp||DEFAULT_WA;
    if(!document.getElementById("pSpecsRows")?.children.length)setSpecRows("pSpecsRows",{});
    renderImgChips("add");
    initCatDraft();
    renderCatOptions();renderHeroAdmin();renderCatAdmin();renderAdminList();
  }
  const el=document.getElementById(id);
  if(el)el.classList.add("open");
}
function closeSheet(id){
  const el=document.getElementById(id);
  if(el)el.classList.remove("open");
  if(id==="catsSheet"&&!cat)setNav(mode==="best"?2:0);
}
function bgClose(e,id){if(e.target.id===id)closeSheet(id)}
function brandTap(){taps++;if(taps>=5){taps=0;if(prompt("الرقم السري")===PIN)openSheet("adminSheet")}}
function fixImg(el){if(el.dataset.f)return;el.dataset.f=1;el.src=SVG}

function sanitizeTree(nodes){
  return (Array.isArray(nodes)?nodes:[])
    .map(n=>({
      name:String(n?.name||"").trim(),
      locked:Boolean(n?.locked),
      collapsed:Boolean(n?.collapsed),
      children:sanitizeTree(n?.children)
    }))
    .filter(n=>n.name);
}
function getCatTree(){
  db.catTree=sanitizeTree(db.catTree);
  db.catImages=db.catImages&&typeof db.catImages==="object"?db.catImages:{};
  return db.catTree;
}
function syncTreeFromProducts(){
  const tree=getCatTree();
  const seedPaths=[
    ...(Array.isArray(db.categories)?db.categories:[]),
    ...Object.keys(db.catImages||{}),
    ...(db.products||[]).map(p=>formatCatPath(getProdPath(p))),
    ...(db.hero||[]).map(h=>h?.cat||"")
  ].map(parseCatPath).filter(a=>a.length);

  const ensureNode=(nodes,pathArr)=>{
    if(!pathArr.length)return;
    const[head,...rest]=pathArr;
    let node=nodes.find(n=>n.name===head);
    if(!node){node={name:head,locked:false,collapsed:false,children:[]};nodes.push(node)}
    node.children=Array.isArray(node.children)?node.children:[];
    if(rest.length)ensureNode(node.children,rest);
  };
  seedPaths.forEach(p=>ensureNode(tree,p));
  db.catTree=sanitizeTree(tree);
  saveDB();
  initCatDraft();
  toast("تمت مزامنة الأقسام من المنتجات");
}
function getNodesAtPath(pathKey=""){
  const tree=getCatTree();
  const path=parseCatPath(pathKey);
  let cur=tree;
  for(const seg of path){
    const found=(cur||[]).find(n=>n.name===seg);
    cur=found?(found.children||[]):[];
  }
  return cur||[];
}
function flattenCatPaths(nodes=db.catTree,prefix=[]){
  const out=[];
  for(const n of nodes){
    const next=[...prefix,n.name];
    out.push({path:next,key:formatCatPath(next),name:n.name,depth:prefix.length,locked:Boolean(n.locked)});
    if(n.children?.length)out.push(...flattenCatPaths(n.children,next));
  }
  return out;
}
function getCatImgByKey(key){
  const map=db.catImages||{};
  if(map[key])return map[key];
  const last=parseCatPath(key).slice(-1)[0];
  if(last&&map[last])return map[last];
  const sel=parseCatPath(key);
  const p=(db.products||[]).find(x=>isPathUnder(getProdPath(x),sel)&&parseImages(x.images).length);
  return p?getProdThumb(p):SVG;
}
function renderCatOptions(){
  const dl=document.getElementById("catOptions");
  const flat=flattenCatPaths(getCatTree());
  if(dl){
    dl.innerHTML=flat.map(item=>`<option value="${item.key.replace(/"/g,"&quot;")}"></option>`).join("");
  }
}
function renderCatBar(){
  const bar=document.getElementById("catBar");
  if(!bar)return;
  const selPath=parseCatPath(cat);
  const chips=[];

  if(!selPath.length){
    chips.push({label:"الكل",val:"",active:mode!=="best"});
    (getCatTree()||[]).forEach(n=>{
      chips.push({label:n.name,val:n.name,active:false});
    });
  }else{
    const parentKey=selPath.slice(0,-1).join(CAT_SEP);
    chips.push({label:"← رجوع",val:parentKey,active:false});
    chips.push({label:"الكل ("+selPath[selPath.length-1]+")",val:cat,active:mode!=="best"});
    const children=getNodesAtPath(cat);
    children.forEach(n=>{
      const childKey=formatCatPath([...selPath,n.name]);
      chips.push({label:n.name,val:childKey,active:false});
    });
  }

  bar.innerHTML=chips.map(ch=>`
    <button class="cat-chip ${ch.active?"active":""}" onclick="mode='all';setCat('${ch.val.replace(/'/g,"\\'")}');setNav(cat?1:0)">${ch.label}</button>
  `).join("");
}

async function init(){
  applyTheme(localStorage.getItem(THEME_KEY)||"light");
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"null");
    if(saved&&Array.isArray(saved.products)&&saved.products.length)db=saved;
  }catch{}
  db.whatsapp=normalizeWA(db.whatsapp);
  getCatTree();
  db.categories=flattenCatPaths(db.catTree).map(x=>x.key);
  const waLink=document.getElementById("waLink");
  if(waLink)waLink.href="https://wa.me/"+db.whatsapp;
  setNav(0);
  setSpecRows("pSpecsRows",{});
  renderImgChips("add");
  renderCatBar();renderHero();render();renderCatOptions();renderHeroAdmin();renderCatAdmin();renderAdminList();
}
function saveDB(){
  db.whatsapp=normalizeWA(db.whatsapp);
  getCatTree();
  db.categories=flattenCatPaths(db.catTree).map(x=>x.key);
  localStorage.setItem(KEY,JSON.stringify(db));
  const waLink=document.getElementById("waLink");
  if(waLink)waLink.href="https://wa.me/"+db.whatsapp;
  renderCatBar();renderHero();render();renderCatOptions();renderHeroAdmin();renderCatAdmin();renderAdminList();
}
function saveWA(){
  const inp=document.getElementById("waInput");
  const clean=normalizeWA(inp?.value||"");
  if(clean.length<11)return toast("اكتب رقم صحيح");
  db.whatsapp=clean;
  if(inp)inp.value=clean;
  saveDB();
  toast("تم حفظ الرقم");
}
function setMode(m){
  mode=m;
  if(m==="all")cat="";
  renderCatBar();
  const grid=document.getElementById("grid");
  if(grid){
    grid.classList.add("switching");
    setTimeout(()=>{render();grid.classList.remove("switching");},120);
  }else{
    render();
  }
}
function setCat(c){
  cat=c;
  renderCatBar();
  const grid=document.getElementById("grid");
  if(grid){
    grid.classList.add("switching");
    setTimeout(()=>{render();grid.classList.remove("switching");},120);
  }else{
    render();
  }
}

/* قائمة المصنفات بتقسيمة العمودين */
function openCats(selectedKey=""){
  const tree=getCatTree();
  if(!tree.length){
    document.getElementById("catsBody").innerHTML=`<p style="padding:16px;color:var(--muted)">لا توجد أقسام حالياً</p>`;
    openSheet("catsSheet");
    return;
  }
  const initialRoot=parseCatPath(selectedKey||cat)[0];
  if(initialRoot&&tree.some(n=>n.name===initialRoot))selectedSplitRoot=initialRoot;
  else if(!selectedSplitRoot||!tree.some(n=>n.name===selectedSplitRoot))selectedSplitRoot=tree[0].name;
  renderCatsSplit();
  openSheet("catsSheet");
}
function selectSplitCat(rootName){
  selectedSplitRoot=rootName;
  renderCatsSplit();
}
function renderCatsSplit(){
  const body=document.getElementById("catsBody");
  if(!body)return;
  const tree=getCatTree();
  const activeNode=tree.find(n=>n.name===selectedSplitRoot)||tree[0];
  if(!activeNode)return;

  const activePath=[activeNode.name];
  const count=(db.products||[]).filter(p=>isPathUnder(getProdPath(p),activePath)).length;
  const bannerImg=getCatImgByKey(activeNode.name);
  const subChips=(activeNode.children||[]).map(ch=>{
    const fullKey=formatCatPath([activeNode.name,ch.name]);
    const safeKey=fullKey.replace(/'/g,"\\'");
    return `<button type="button" class="cats-sub-chip" onclick="mode='all';setCat('${safeKey}');closeSheet('catsSheet');setNav(1)">${ch.name}</button>`;
  }).join("");

  const sidebarHTML=tree.map(n=>{
    const safe=n.name.replace(/'/g,"\\'");
    return `<button type="button" class="cats-side-item ${n.name===activeNode.name?"active":""}" onclick="selectSplitCat('${safe}')">${n.name}</button>`;
  }).join("");

  const safeActive=activeNode.name.replace(/'/g,"\\'");
  body.innerHTML=`
    <aside class="cats-sidebar">${sidebarHTML}</aside>
    <section class="cats-main">
      <div class="cats-banner">
        <img class="cats-banner-bg" src="${bannerImg}" onerror="fixImg(this)">
        <div class="cats-banner-info">
          <b>${activeNode.name}</b>
          <span>${count} منتج متاح</span>
        </div>
        <button type="button" class="cats-banner-btn" onclick="mode='all';setCat('${safeActive}');closeSheet('catsSheet');setNav(1)">عرض الكل</button>
      </div>
      ${subChips
        ? `<div class="cats-sub-head"><span>أنواع داخل ${activeNode.name}</span><span style="color:var(--muted)">⌄</span></div>
           <div class="cats-sub-chips">${subChips}</div>`
        : `<p style="color:var(--muted);margin:0;font-size:13px">لا توجد أقسام فرعية داخل ${activeNode.name}</p>`}
    </section>
  `;
}

function goHero(i){
  const slides=db.hero||[];
  if(!slides.length)return;
  heroIdx=((i%slides.length)+slides.length)%slides.length;
  document.querySelectorAll("#hero .slide").forEach((el,k)=>el.classList.toggle("active",k===heroIdx));
  document.querySelectorAll("#heroDots .hero-dot").forEach((el,k)=>el.classList.toggle("active",k===heroIdx));
}
function renderHero(){
  const wrap=document.querySelector(".hero-wrap");
  const box=document.getElementById("hero");
  const dots=document.getElementById("heroDots");
  const slides=Array.isArray(db.hero)?db.hero.filter(h=>h&&(h.title||h.sub||h.img)):[];
  clearInterval(heroTimer);
  if(!slides.length){
    if(wrap)wrap.classList.add("empty");
    if(box)box.innerHTML="";
    if(dots)dots.innerHTML="";
    return;
  }
  if(wrap)wrap.classList.remove("empty");
  if(heroIdx>=slides.length)heroIdx=0;
  box.innerHTML=slides.map((h,i)=>`
    <div class="slide ${i===heroIdx?"active":""}" onclick="mode='all';setCat('${(h.cat||"").replace(/'/g,"\\'")}')">
      <img src="${h.img||SVG}" onerror="fixImg(this)">
      <div><b>${h.title||""}</b><small>${h.sub||""}</small></div>
    </div>
  `).join("");
  if(dots){
    dots.innerHTML=slides.length>1?slides.map((_,i)=>`<button class="hero-dot ${i===heroIdx?"active":""}" onclick="goHero(${i})"></button>`).join(""):"" ;
  }
  if(slides.length>1){
    heroTimer=setInterval(()=>goHero(heroIdx+1),3600);
  }
}
function addHeroSlide(){
  const title=(document.getElementById("hTitle")?.value||"").trim();
  const sub=(document.getElementById("hSub")?.value||"").trim();
  const c=(document.getElementById("hCat")?.value||"").trim();
  const rawImg=(document.getElementById("hImg")?.value||"").trim();
  const img=withImagesPrefix(rawImg)||"images/golon-rx-bt89sq.png";
  if(!title)return toast("اكتب عنوان الحصرية");
  db.hero=Array.isArray(db.hero)?db.hero:[];
  db.hero.push({title,sub,cat:c,img});
  document.getElementById("hTitle").value="";
  document.getElementById("hSub").value="";
  document.getElementById("hImg").value="";
  heroIdx=db.hero.length-1;
  saveDB();
  toast("تمت إضافة الحصرية");
}
function editHeroSlide(i){
  const h=db.hero[i];if(!h)return;
  const title=(prompt("عنوان الحصرية:",h.title||"")||"").trim();
  if(!title)return;
  const sub=(prompt("الوصف المختصر:",h.sub||"")||"").trim();
  const c=(prompt("المصنف المرتبط:",h.cat||"")||"").trim();
  const rawImg=(prompt("اسم صورة البانر (داخل images/):",stripImagesPrefix(h.img||"golon-rx-bt89sq.png"))||"").trim();
  const img=withImagesPrefix(rawImg)||SVG;
  db.hero[i]={title,sub,cat:c,img};
  saveDB();
  toast("تم تعديل الحصرية");
}
function moveHeroSlide(i,dir){
  const j=i+dir;
  if(j<0||j>=db.hero.length)return;
  const tmp=db.hero[i];db.hero[i]=db.hero[j];db.hero[j]=tmp;
  heroIdx=j;
  saveDB();
}
function deleteHeroSlide(i){
  db.hero.splice(i,1);
  if(heroIdx>=db.hero.length)heroIdx=0;
  saveDB();
  toast("تم حذف الحصرية");
}
function renderHeroAdmin(){
  const box=document.getElementById("heroAdminList");
  if(!box)return;
  const slides=db.hero||[];
  box.innerHTML=slides.map((h,i)=>`
    <div class="cat-row">
      <img class="cat-thumb" src="${h.img||SVG}" onerror="fixImg(this)">
      <div style="flex:1;min-width:0"><b>${h.title}</b><br><small style="color:var(--muted)">${h.cat||"بدون مصنف"}</small></div>
      <button onclick="moveHeroSlide(${i},-1)" style="padding:5px 7px">↑</button>
      <button onclick="moveHeroSlide(${i},1)" style="padding:5px 7px">↓</button>
      <button onclick="editHeroSlide(${i})" style="padding:5px 8px">تعديل</button>
      <button onclick="deleteHeroSlide(${i})" style="background:#991b1b;color:#fff;border:none;padding:5px 8px;border-radius:8px">حذف</button>
    </div>
  `).join("")||"<p>لا توجد حصريات</p>";
}

function slideCardTo(id,delta){
  const p=(db.products||[]).find(x=>x.id===id);if(!p)return;
  const imgs=parseImages(p.images);
  const len=imgs.length;
  if(len<=1)return;
  const cur=((cardImgIdx[id]||0)%len+len)%len;
  const step=delta>=0?1:-1;
  const next=(cur+step+len)%len;
  cardImgIdx[id]=next;
  const slider=document.querySelector(`.card-slider[data-id="${id}"]`);
  if(!slider){render();return;}
  slider.dataset.slideIdx=String(next);
  const slides=[...slider.querySelectorAll(".card-img")];
  slides.forEach((el,k)=>{
    el.classList.remove("prev-exit");
    if(k===cur&&cur!==next)el.classList.add("prev-exit");
    const active=k===next;
    el.classList.toggle("active",active);
    if(active&&el.dataset.src&&el.src!==el.dataset.src){
      el.src=el.dataset.src;
    }
    el.style.transform="scale(1.08)";
  });
  slider.querySelectorAll(".card-dot").forEach((d,k)=>d.classList.toggle("active",k===next));
  syncCardBg();
}
function bindCardSwipes(){
  document.querySelectorAll(".card-slider").forEach(slider=>{
    const id=Number(slider.dataset.id);
    if(!id)return;
    slider.onpointerdown=e=>{
      if(e.pointerType==="mouse"&&e.button!==0)return;
      if(cardSwipeState[id]?.locked)return;
      cardSwipeState[id]={startX:e.clientX,startY:e.clientY,moved:false,swiped:false,pointerId:e.pointerId,locked:false};
      try{slider.setPointerCapture(e.pointerId)}catch{}
    };
    slider.onpointermove=e=>{
      const st=cardSwipeState[id];
      if(!st||st.pointerId!==e.pointerId||st.locked)return;
      const dx=e.clientX-st.startX,dy=e.clientY-st.startY;
      if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.2){
        st.moved=true;
        const activeImg=slider.querySelector(".card-img.active");
        if(activeImg){
          const shift=Math.max(-22,Math.min(22,dx*0.22));
          activeImg.style.transform=`translateX(${shift}px) scale(1.08)`;
        }
      }
    };
    const finishSwipe=e=>{
      const st=cardSwipeState[id];
      if(!st||st.pointerId!==e.pointerId)return;
      st.locked=true;
      const activeImg=slider.querySelector(".card-img.active");
      if(activeImg)activeImg.style.transform="scale(1.08)";
      const dx=(e.clientX??st.startX)-st.startX,dy=(e.clientY??st.startY)-st.startY;
      try{
        if(slider.hasPointerCapture&&slider.hasPointerCapture(e.pointerId)){
          slider.releasePointerCapture(e.pointerId);
        }
      }catch{}
      const shouldSlide=e.type==="pointerup"&&!st.swiped&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.2;
      const shouldOpen=e.type==="pointerup"&&!st.moved;
      delete cardSwipeState[id];
      if(shouldSlide){
        slideCardTo(id,dx<0?1:-1);
      }else if(shouldOpen){
        openDetail(id);
      }
    };
    slider.onpointerup=finishSwipe;
    slider.onpointercancel=finishSwipe;
  });
}
function render(){
  const q=(document.getElementById("q")?.value||"").trim().toLowerCase();
  const selPath=parseCatPath(cat);
  const isLight=document.body.classList.contains("light");
  const list=(db.products||[]).filter(p=>
    isPathUnder(getProdPath(p),selPath) &&
    (mode!=="best" || p.best || Number(p.sales||0)>0) &&
    (!q||(p.title+" "+formatCatPath(getProdPath(p))+" "+(p.desc||"")).toLowerCase().includes(q))
  );
  const grid=document.getElementById("grid");
  if(!grid)return;
  grid.innerHTML=list.map((p,pIdx)=>{
    const imgs=parseImages(p.images);
    const listImgs=imgs.length?imgs:[SVG];
    const idx=(cardImgIdx[p.id]||0)%listImgs.length;
    const multi=listImgs.length>1;
    const prio=pIdx<4?'fetchpriority="high"':'loading="lazy"';
    return `<article class="card">
      <div class="card-slider ${isLight?"theme-light":"theme-dark"}" data-id="${p.id}" data-slide-idx="${idx}">
        ${listImgs.map((src,k)=>{
          const isAct=k===idx;
          return `<img class="card-img ${isAct?"active":""}" src="${isAct?src:SVG}" data-src="${src}" ${prio} decoding="async" onerror="fixImg(this)">`;
        }).join("")}
        ${multi?`<div class="card-dots">${listImgs.map((_,k)=>`<span class="card-dot ${k===idx?"active":""}"></span>`).join("")}</div>`:""}
      </div>
      <div class="card-b">
        <b>${p.title}</b>
        <div class="price">${Number(p.price).toLocaleString("ar-EG")} ج.م</div>
        <div class="foot"><button class="pri" onclick="addCart(${p.id})">أضف</button><button onclick="openDetail(${p.id})">المواصفات</button></div>
      </div>
    </article>`;
  }).join("")||"<p>لا توجد منتجات</p>";
  bindCardSwipes();
  syncCardBg();
}
function openDetail(id){
  const p=(db.products||[]).find(x=>x.id===id);if(!p)return;
  const imgs=parseImages(p.images);
  const gallery=(imgs.length?imgs:[SVG]).map(src=>`<img src="${src}" onerror="fixImg(this)" style="flex:0 0 92%;height:255px;object-fit:contain;transform:scale(1.06);background:transparent;border-radius:12px;scroll-snap-align:center">`).join("");
  const specEntries=Object.entries(p.specs||{}).filter(([,v])=>String(v||"").trim());
  const rows=specEntries.length
    ? specEntries.map(([k,v])=>`<div class="row"><span>${k}</span><b>${v}</b></div>`).join("")
    : `<div class="row"><span>السعر</span><b>${Number(p.price||0).toLocaleString("ar-EG")} ج.م</b></div>`;
  const desc=String(p.desc||"").trim();
  document.getElementById("detailBody").innerHTML=`
    <h3>${p.title}</h3>
    <div style="display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px">${gallery}</div>
    ${desc?`<p style="color:var(--muted);line-height:1.6">${desc}</p>`:""}
    <div style="margin-top:8px">${rows}</div>
    <button class="pri" style="width:100%;margin-top:12px" onclick="addCart(${p.id});closeSheet('detailSheet')">أضف للسلة</button>
  `;
  openSheet("detailSheet");
}
function syncCartUI(){
  const totalQty=cart.reduce((s,x)=>s+x.qty,0);
  const el=document.getElementById("cartCount");
  if(el)el.textContent=totalQty;
}
function addCart(id){
  const i=cart.find(x=>x.id===id);
  if(i)i.qty++;
  else cart.push({id,qty:1});
  syncCartUI();
  toast("تمت الإضافة");
}
function changeQty(id,delta){
  const idx=cart.findIndex(x=>x.id===id);
  if(idx===-1)return;
  cart[idx].qty+=delta;
  if(cart[idx].qty<=0)cart.splice(idx,1);
  syncCartUI();
  renderCart();
}
function renderCart(){
  const box=document.getElementById("cartBody");
  if(!box)return;
  if(!cart.length){
    box.innerHTML='<p style="color:var(--muted)">السلة فارغة</p>';
    return;
  }
  let total=0;
  const rows=cart.map(i=>{
    const p=(db.products||[]).find(x=>x.id===i.id);
    if(!p)return "";
    const sub=Number(p.price)*i.qty;
    total+=sub;
    return `
      <div class="row" style="gap:10px">
        <img class="cat-thumb" src="${getProdThumb(p)}" onerror="fixImg(this)">
        <div style="flex:1;min-width:0">
          <b>${p.title}</b><br>
          <small style="color:var(--muted)">${sub.toLocaleString("ar-EG")} ج.م</small>
        </div>
        <div class="qty-box">
          <button class="qty-btn" onclick="changeQty(${p.id},-1)">-</button>
          <span class="qty-num">${i.qty}</span>
          <button class="qty-btn pri" onclick="changeQty(${p.id},1)">+</button>
        </div>
      </div>
    `;
  }).join("");
  box.innerHTML=rows+`<div class="cart-total"><span>الإجمالي</span><span>${total.toLocaleString("ar-EG")} ج.م</span></div>`;
}
function sendWA(){
  if(!cart.length)return toast("السلة فارغة");
  const wa=normalizeWA(db.whatsapp);
  const lines=cart.map(i=>{
    const p=db.products.find(x=>x.id===i.id);
    if(!p)return "";
    const imgUrl=toAbsoluteImgUrl(getProdThumb(p));
    return imgUrl?`- ${p.title} × ${i.qty}\n  صورة: ${imgUrl}`:`- ${p.title} × ${i.qty}`;
  }).filter(Boolean);
  const msg=["طلب - hykaya store","الاسم: "+cName.value,"العنوان: "+cAddr.value,"الهاتف: "+cPhone.value,...lines].join("\n");
  open("https://wa.me/"+wa+"?text="+encodeURIComponent(msg),"_blank");
}

function cloneCatTree(nodes){
  return (Array.isArray(nodes)?nodes:[]).map(n=>({
    name:String(n?.name||""),
    img:String(n?.img||""),
    showImg:Boolean(n?.img),
    locked:Boolean(n?.locked),
    collapsed:Boolean(n?.collapsed),
    children:cloneCatTree(n?.children)
  }));
}
function syncDraftImagesFromDB(nodes,prefix=[]){
  const map=db.catImages||{};
  (nodes||[]).forEach(n=>{
    const path=[...prefix,String(n.name||"").trim()].filter(Boolean);
    const key=formatCatPath(path);
    if(!n.img&&map[key]){n.img=map[key];n.showImg=true;}
    syncDraftImagesFromDB(n.children,path);
  });
}
function initCatDraft(){
  const tree=cloneCatTree(getCatTree());
  syncDraftImagesFromDB(tree);
  catDraftTree=tree.length?tree:[{name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]}];
  renderCatBuilder();
}
function addBuilderRoot(){
  catDraftTree.push({name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]});
  renderCatBuilder();
}
function getBuilderNode(pathIdx){
  let arr=catDraftTree,node=null;
  for(const i of pathIdx){node=arr[i];if(!node)return null;arr=node.children;}
  return {node,arr,idx:pathIdx[pathIdx.length-1]};
}
function addBuilderChild(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const hit=getBuilderNode(pathIdx);
  if(!hit)return;
  hit.node.collapsed=false;
  hit.node.children=hit.node.children||[];
  hit.node.children.push({name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]});
  renderCatBuilder();
}
function addBuilderSibling(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const parentIdx=pathIdx.slice(0,-1);
  const idx=pathIdx[pathIdx.length-1];
  const arr=parentIdx.length?getBuilderNode(parentIdx)?.node?.children:catDraftTree;
  if(!arr)return;
  arr.splice(idx+1,0,{name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]});
  renderCatBuilder();
}
function toggleBuilderLock(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const hit=getBuilderNode(pathIdx);
  if(!hit)return;
  if(!hit.node.locked&&!String(hit.node.name||"").trim())return toast("اكتب اسم الفرع الأول");
  hit.node.locked=!hit.node.locked;
  renderCatBuilder();
  toast(hit.node.locked?"تم قفل وتثبيت الفرع":"تم فك قفل الفرع");
}
function toggleBuilderCollapse(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const hit=getBuilderNode(pathIdx);
  if(!hit)return;
  hit.node.collapsed=!hit.node.collapsed;
  renderCatBuilder();
}
function moveBuilderNodeToParent(pathStr,targetParentPathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const parentIdx=pathIdx.slice(0,-1);
  const idx=pathIdx[pathIdx.length-1];
  const srcArr=parentIdx.length?getBuilderNode(parentIdx)?.node?.children:catDraftTree;
  if(!srcArr||!srcArr[idx])return;
  const [moved]=srcArr.splice(idx,1);

  if(!targetParentPathStr){
    catDraftTree.push(moved);
  }else{
    const targetIdx=targetParentPathStr.split(",").map(Number);
    const targetHit=getBuilderNode(targetIdx);
    if(!targetHit){srcArr.splice(idx,0,moved);return;}
    targetHit.node.children=targetHit.node.children||[];
    targetHit.node.collapsed=false;
    targetHit.node.children.push(moved);
  }
  if(!catDraftTree.length)catDraftTree=[{name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]}];
  renderCatBuilder();
  toast("تم نقل الفرع");
}
function collectBuilderOptions(nodes,prefix=[],excludePathStr="",out=[{label:"رئيسي (بدون أب)",value:""}]){
  (nodes||[]).forEach((n,i)=>{
    const path=[...prefix,i];
    const pStr=path.join(",");
    if(pStr===excludePathStr||pStr.startsWith(excludePathStr+","))return;
    const fullLabel=`${"↳ ".repeat(prefix.length)}${n.name||"قسم"}`;
    out.push({label:fullLabel,value:pStr});
    collectBuilderOptions(n.children||[],path,excludePathStr,out);
  });
  return out;
}
function toggleBuilderImg(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const hit=getBuilderNode(pathIdx);
  if(!hit)return;
  hit.node.showImg=!hit.node.showImg;
  renderCatBuilder();
}
function removeBuilderNode(pathStr){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const parentIdx=pathIdx.slice(0,-1);
  const idx=pathIdx[pathIdx.length-1];
  const arr=parentIdx.length?getBuilderNode(parentIdx)?.node?.children:catDraftTree;
  if(!arr)return;
  arr.splice(idx,1);
  if(!catDraftTree.length)catDraftTree=[{name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]}];
  renderCatBuilder();
}
function updateBuilderField(pathStr,field,val){
  const pathIdx=pathStr?pathStr.split(",").map(Number):[];
  const hit=getBuilderNode(pathIdx);
  if(hit)hit.node[field]=val;
}
function renderBuilderNodes(nodes,prefix=[]){
  return (nodes||[]).map((n,i)=>{
    const path=[...prefix,i];
    const pStr=path.join(",");
    const safeName=String(n.name||"").replace(/"/g,"&quot;");
    const safeImg=String(n.img||"").replace(/"/g,"&quot;");
    const lockCls=n.locked?"locked":"";
    const moveOpts=collectBuilderOptions(catDraftTree,[],pStr)
      .map(o=>`<option value="${o.value}">${o.label}</option>`).join("");
    return `
      <div class="cb-node ${lockCls}">
        <div class="cb-head">
          <button type="button" class="cb-move" onclick="toggleBuilderCollapse('${pStr}')">${n.collapsed?"▸":"▾"}</button>
          <input value="${safeName}" ${n.locked?"disabled":""} placeholder="${prefix.length?"قسم فرعي":"قسم رئيسي"}" oninput="updateBuilderField('${pStr}','name',this.value)">
          <button type="button" class="cb-btn" style="background:#991b1b;color:#fff;border:none" onclick="removeBuilderNode('${pStr}')">×</button>
        </div>
        <div class="cb-actions">
          <button type="button" class="cb-btn sub" onclick="addBuilderChild('${pStr}')">+ فرعي</button>
          <button type="button" class="cb-btn sib" onclick="addBuilderSibling('${pStr}')">+ داخل الفرعي</button>
          <button type="button" class="cb-btn lock ${n.locked?"on":""}" onclick="toggleBuilderLock('${pStr}')">${n.locked?"🔒 مقفول":"💾 حفظ وقفل"}</button>
          <button type="button" class="cb-btn" onclick="toggleBuilderImg('${pStr}')" title="صورة القسم">🖼</button>
          <select class="cb-move" onchange="if(this.value!==undefined){moveBuilderNodeToParent('${pStr}',this.value);this.selectedIndex=0;}">
            <option value="">نقل إلى...</option>
            ${moveOpts}
          </select>
        </div>
        ${n.showImg?`<input value="${safeImg}" placeholder="صورة القسم (اختياري)" style="padding:6px 9px;font-size:12px" oninput="updateBuilderField('${pStr}','img',this.value)">`:""}
        <div class="cb-children ${n.collapsed?"collapsed":""}">${renderBuilderNodes(n.children||[],path)}</div>
      </div>
    `;
  }).join("");
}
function renderCatBuilder(){
  const box=document.getElementById("catBuilder");
  if(!box)return;
  box.innerHTML=renderBuilderNodes(catDraftTree)||"";
}
function cleanDraftTree(nodes,prefix=[],imgOut={}){
  const out=[];
  for(const n of (nodes||[])){
    const name=String(n?.name||"").trim();
    const children=cleanDraftTree(n?.children||[],prefix.concat(name||[]),imgOut);
    if(!name){
      out.push(...children);
      continue;
    }
    const path=[...prefix,name];
    const key=formatCatPath(path);
    const img=String(n?.img||"").trim();
    if(img)imgOut[key]=img;
    const locked=Boolean(n?.locked);
    const collapsed=Boolean(n?.collapsed);
    const existing=out.find(x=>x.name===name);
    if(existing){
      existing.locked=existing.locked||locked;
      existing.children=[...(existing.children||[]),...children];
    }else{
      out.push({name,locked,collapsed,children});
    }
  }
  return out;
}
function saveBuilderTree(){
  const imgMap={};
  const cleaned=cleanDraftTree(catDraftTree,[],imgMap);
  db.catTree=cleaned;
  db.catImages=imgMap;
  saveDB();
  initCatDraft();
  toast("تم حفظ شجرة الأقسام (الإدارة لسه مفتوحة)");
}
function addQuickSubcategory(parentKey){
  if(document.getElementById("adminSheet")&&!document.getElementById("adminSheet").classList.contains("open")){
    openSheet("adminSheet");
  }
  switchAdminTab("cats");
  const parentPath=parseCatPath(parentKey);
  const attach=(nodes,depth=0)=>{
    if(depth===parentPath.length-1){
      const target=(nodes||[]).find(n=>n.name===parentPath[depth]);
      if(target){target.collapsed=false;target.children=target.children||[];target.children.push({name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]});return true;}
    }
    for(const n of (nodes||[])){
      if(n.name===parentPath[depth]&&attach(n.children||[],depth+1))return true;
    }
    return false;
  };
  if(!attach(catDraftTree))catDraftTree.push({name:parentPath.slice(-1)[0]||"",img:"",showImg:false,locked:false,collapsed:false,children:[{name:"",img:"",showImg:false,locked:false,collapsed:false,children:[]}]});
  renderCatBuilder();
  document.getElementById("catBuilder")?.scrollIntoView({behavior:"smooth",block:"center"});
}
function findNodeByPath(nodes,pathArr){
  let curNodes=nodes;
  for(let i=0;i<pathArr.length;i++){
    const seg=pathArr[i];
    const idx=(curNodes||[]).findIndex(n=>n.name===seg);
    if(idx===-1)return null;
    const node=curNodes[idx];
    if(i===pathArr.length-1)return {node,parentArr:curNodes,index:idx};
    curNodes=node.children=Array.isArray(node.children)?node.children:[];
  }
  return null;
}
function editCategoryNode(oldKey){
  const oldPath=parseCatPath(oldKey);
  const found=findNodeByPath(getCatTree(),oldPath);
  if(!found)return;
  const newName=(prompt("اسم القسم:",found.node.name)||"").trim();
  if(!newName)return;
  const newParentRaw=prompt("مسار القسم الأب (اتركه فارغاً لرئيسي، مثال: بلايستيشن / كفرات أذرعه بلايستيشن):",oldPath.slice(0,-1).join(" / "));
  if(newParentRaw===null)return;
  const newParentPath=parseCatPath(newParentRaw);
  const curImg=(db.catImages||{})[oldKey]||"";
  const newImg=(prompt("مسار صورة القسم (اختياري):",curImg)||"").trim();

  found.parentArr.splice(found.index,1);
  const targetPath=[...newParentPath,newName];
  const newKey=formatCatPath(targetPath);

  const tree=getCatTree();
  let cur=tree;
  for(let i=0;i<targetPath.length-1;i++){
    let pNode=cur.find(x=>x.name===targetPath[i]);
    if(!pNode){pNode={name:targetPath[i],locked:false,collapsed:false,children:[]};cur.push(pNode)}
    pNode.children=Array.isArray(pNode.children)?pNode.children:[];
    cur=pNode.children;
  }
  const existing=cur.find(x=>x.name===newName);
  if(existing)existing.children=[...(existing.children||[]),...(found.node.children||[])];
  else cur.push({name:newName,locked:Boolean(found.node.locked),collapsed:Boolean(found.node.collapsed),children:found.node.children||[]});

  db.catImages=db.catImages||{};
  delete db.catImages[oldKey];
  if(newImg)db.catImages[newKey]=newImg;

  const replacePrefix=arr=>{
    if(arr.length>=oldPath.length&&oldPath.every((s,i)=>arr[i]===s))return [...targetPath,...arr.slice(oldPath.length)];
    return arr;
  };
  (db.products||[]).forEach(p=>{
    const nextPath=replacePrefix(getProdPath(p));
    p.categoryPath=nextPath;
    p.category=formatCatPath(nextPath);
  });
  (db.hero||[]).forEach(h=>{
    const nextPath=replacePrefix(parseCatPath(h.cat));
    if(nextPath.length)h.cat=formatCatPath(nextPath);
  });
  if(cat){
    const nextCat=replacePrefix(parseCatPath(cat));
    cat=formatCatPath(nextCat);
  }
  saveDB();
  initCatDraft();
  toast("تم تعديل القسم");
}
function deleteCategoryNode(key){
  const pathArr=parseCatPath(key);
  const found=findNodeByPath(getCatTree(),pathArr);
  if(!found)return;
  found.parentArr.splice(found.index,1);

  const fallback=["عام"];
  (db.products||[]).forEach(p=>{
    if(isPathUnder(getProdPath(p),pathArr)){p.categoryPath=fallback;p.category="عام"}
  });
  (db.hero||[]).forEach(h=>{
    if(isPathUnder(parseCatPath(h.cat),pathArr))h.cat="";
  });
  if(db.catImages){
    Object.keys(db.catImages).forEach(k=>{
      if(k===key||k.startsWith(key+CAT_SEP))delete db.catImages[k];
    });
  }
  if(cat&&(cat===key||cat.startsWith(key+CAT_SEP)))cat="";
  saveDB();
  initCatDraft();
  toast("تم حذف القسم");
}
function renderCatAdmin(){
  const box=document.getElementById("catAdminList");
  if(!box)return;
  const flat=flattenCatPaths(getCatTree());
  box.innerHTML=flat.map(item=>{
    const safeAttr=String(item.key).replace(/"/g,"&quot;");
    return `
      <div class="cat-row" data-cat-key="${safeAttr}" style="padding-right:${item.depth*14}px;flex-wrap:wrap">
        <img class="cat-thumb" src="${getCatImgByKey(item.key)}" onerror="fixImg(this)">
        <div style="flex:1;min-width:140px">
          <b>${item.depth?"↳ ":""}${item.name} ${item.locked?"🔒":""}</b><br>
          <small style="color:var(--muted);word-break:break-all">${item.key}</small>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button type="button" class="pri js-assign-btn" style="padding:5px 8px;border-radius:8px;font-size:12px">+ منتجات</button>
          <button type="button" class="js-sub-btn" style="padding:5px 8px;border-radius:8px;font-size:12px">+ فرعي</button>
          <button type="button" class="js-edit-btn" style="padding:5px 8px;border-radius:8px;font-size:12px">تعديل</button>
          <button type="button" class="js-del-btn" style="background:#991b1b;color:#fff;border:none;padding:5px 8px;border-radius:8px;font-size:12px">حذف</button>
        </div>
      </div>
    `;
  }).join("")||"<p>لا توجد أقسام</p>";

  box.querySelectorAll(".cat-row").forEach(row=>{
    const k=row.getAttribute("data-cat-key")||"";
    row.querySelector(".js-assign-btn")?.addEventListener("click",()=>openAssignProducts(k));
    row.querySelector(".js-sub-btn")?.addEventListener("click",()=>addQuickSubcategory(k));
    row.querySelector(".js-edit-btn")?.addEventListener("click",()=>editCategoryNode(k));
    row.querySelector(".js-del-btn")?.addEventListener("click",()=>deleteCategoryNode(k));
  });
}

function openAssignProducts(catKey){
  assigningCatKey=catKey;
  const targetPath=parseCatPath(catKey);
  selectedAssignIds=new Set(
    (db.products||[])
      .filter(p=>isPathUnder(getProdPath(p),targetPath)&&getProdPath(p).join(CAT_SEP)===catKey)
      .map(p=>p.id)
  );
  const titleEl=document.getElementById("assignCatTitle");
  if(titleEl)titleEl.textContent="إضافة منتجات إلى: "+catKey;
  const searchEl=document.getElementById("assignSearch");
  if(searchEl)searchEl.value="";
  renderAssignProdList();
  openSheet("assignProdSheet");
}
function toggleAssignProd(id){
  if(selectedAssignIds.has(id))selectedAssignIds.delete(id);
  else selectedAssignIds.add(id);
  renderAssignProdList();
}
function renderAssignProdList(){
  const box=document.getElementById("assignProdList");
  if(!box)return;
  const q=(document.getElementById("assignSearch")?.value||"").trim().toLowerCase();
  const list=(db.products||[]).filter(p=>
    !q||String(p.title||"").toLowerCase().includes(q)||formatCatPath(getProdPath(p)).toLowerCase().includes(q)
  );
  box.innerHTML=list.map(p=>{
    const checked=selectedAssignIds.has(p.id);
    const curCat=formatCatPath(getProdPath(p))||"عام";
    return `
      <div class="row" style="gap:10px;cursor:pointer" onclick="toggleAssignProd(${p.id})">
        <input type="checkbox" ${checked?"checked":""} style="width:auto;pointer-events:none">
        <img class="cat-thumb" src="${getProdThumb(p)}" onerror="fixImg(this)">
        <div style="flex:1;min-width:0">
          <b>${p.title}</b><br>
          <small style="color:var(--muted)">${curCat} — ${Number(p.price).toLocaleString("ar-EG")} ج.م</small>
        </div>
        <span style="font-size:12px;font-weight:700;color:${checked?"#4ade80":"var(--muted)"}">${checked?"مضاف":"إضافة"}</span>
      </div>
    `;
  }).join("")||"<p style='color:var(--muted)'>لا توجد منتجات</p>";
}
function saveAssignProducts(){
  if(!assigningCatKey)return;
  const targetPath=parseCatPath(assigningCatKey);
  (db.products||[]).forEach(p=>{
    if(selectedAssignIds.has(p.id)){
      p.categoryPath=[...targetPath];
      p.category=formatCatPath(targetPath);
    }
  });
  saveDB();
  closeSheet("assignProdSheet");
  toast("تم ربط المنتجات بالمصنف");
}

function addProd(keepOpen=true){
  const title=pTitle.value.trim(),price=Number(pPrice.value);
  if(!title||!price)return toast("أكمل الاسم والسعر");
  const pending=(document.getElementById("pImgInput")?.value||"").split(/[\n,|]+/).map(withImagesPrefix).filter(Boolean);
  const imgs=[...addImgsDraft,...pending].filter((v,i,a)=>a.indexOf(v)===i);
  const specs=readSpecRows("pSpecsRows");
  const desc=(document.getElementById("pDesc")?.value||"").trim();
  const catPath=parseCatPath(pCat.value.trim()||"عام");
  const best=Boolean(document.getElementById("pBest")?.checked);
  db.products.unshift({id:Date.now()+Math.floor(Math.random()*99),title,price,category:formatCatPath(catPath),categoryPath:catPath,best,images:imgs.length?imgs:["images/golon-rx-bt89sq.png"],specs,desc});
  pTitle.value="";pPrice.value="";
  if(document.getElementById("pImgInput"))document.getElementById("pImgInput").value="";
  if(document.getElementById("pDesc"))document.getElementById("pDesc").value="";
  addImgsDraft=[];
  renderImgChips("add");
  setSpecRows("pSpecsRows",{});
  if(document.getElementById("pBest"))document.getElementById("pBest").checked=false;
  saveDB();
  if(!keepOpen)closeSheet("adminSheet");
  toast("اتحفظ ("+db.products.length+" منتجات)");
}
function openEditProd(id){
  const p=(db.products||[]).find(x=>x.id===id);
  if(!p)return;
  editingProdId=id;
  document.getElementById("eTitle").value=p.title||"";
  document.getElementById("ePrice").value=p.price||"";
  document.getElementById("eCat").value=formatCatPath(getProdPath(p))||"";
  editImgsDraft=parseImages(p.images).map(withImagesPrefix);
  if(document.getElementById("eImgInput"))document.getElementById("eImgInput").value="";
  renderImgChips("edit");
  setSpecRows("eSpecsRows",p.specs||{});
  const descEl=document.getElementById("eSpecsDesc");
  if(descEl)descEl.value=p.desc||"";
  document.getElementById("eBest").checked=Boolean(p.best);
  openSheet("editProdSheet");
}
function saveProdEdit(){
  const p=(db.products||[]).find(x=>x.id===editingProdId);
  if(!p)return;
  const title=document.getElementById("eTitle").value.trim();
  const price=Number(document.getElementById("ePrice").value);
  const catPath=parseCatPath(document.getElementById("eCat").value.trim()||"عام");
  const pending=(document.getElementById("eImgInput")?.value||"").split(/[\n,|]+/).map(withImagesPrefix).filter(Boolean);
  const imgs=[...editImgsDraft,...pending].filter((v,i,a)=>a.indexOf(v)===i);
  if(!title||!price)return toast("أكمل الاسم والسعر");
  p.title=title;
  p.price=price;
  p.categoryPath=catPath;
  p.category=formatCatPath(catPath);
  p.images=imgs.length?imgs:p.images||[SVG];
  p.specs=readSpecRows("eSpecsRows");
  const descEl=document.getElementById("eSpecsDesc");
  if(descEl)p.desc=descEl.value.trim();
  p.best=Boolean(document.getElementById("eBest").checked);
  cardImgIdx[p.id]=0;
  saveDB();
  closeSheet("editProdSheet");
  toast("تم تعديل المنتج والمواصفات");
}
function toggleBest(id){
  const p=(db.products||[]).find(x=>x.id===id);
  if(!p)return;
  p.best=!p.best;
  saveDB();
  toast(p.best?"أُضيف للأكثر مبيعاً":"أُزيل من الأكثر مبيعاً");
}
function editProdSpecs(id){
  const p=(db.products||[]).find(x=>x.id===id);
  if(!p)return;
  editingProdId=id;
  document.getElementById("specsTitle").textContent="مواصفات: "+p.title;
  setSpecRows("editSpecsRows",p.specs||{});
  document.getElementById("editSpecsDesc").value=p.desc||"";
  openSheet("specsSheet");
}
function saveProdSpecs(){
  const p=(db.products||[]).find(x=>x.id===editingProdId);
  if(!p)return;
  p.specs=readSpecRows("editSpecsRows");
  p.desc=document.getElementById("editSpecsDesc").value.trim();
  saveDB();
  closeSheet("specsSheet");
  toast("تم حفظ المواصفات");
}
function addBulk(){
  const box=document.getElementById("pBulk");
  if(!box)return;
  const lines=box.value.split("\n").map(s=>s.trim()).filter(Boolean);
  if(!lines.length)return toast("اكتب سطور الأول");
  let added=0;
  lines.forEach((line,i)=>{
    const[title,price,catName,...imgParts]=line.split("|").map(x=>(x||"").trim());
    const imgs=parseImages(imgParts.join("|")).map(withImagesPrefix);
    const catPath=parseCatPath(catName||pCat.value||"عام");
    if(!title||!Number(price))return;
    db.products.unshift({id:Date.now()+i,title,price:Number(price),category:formatCatPath(catPath),categoryPath:catPath,best:false,images:imgs.length?imgs:["images/golon-rx-bt89sq.png"],specs:{},desc:""});
    added++;
  });
  if(!added)return toast("صيغة السطور غير صحيحة");
  box.value="";
  saveDB();
  toast("تمت إضافة "+added+" منتج");
}
function deleteProd(id){
  db.products=db.products.filter(p=>p.id!==id);
  cart=cart.filter(c=>c.id!==id);
  delete cardImgIdx[id];
  syncCartUI();
  saveDB();
  toast("اتحذف");
}
function moveProd(id,dir){
  const list=db.products||[];
  const i=list.findIndex(x=>x.id===id);
  if(i===-1)return;
  const j=i+dir;
  if(j<0||j>=list.length)return;
  const tmp=list[i];list[i]=list[j];list[j]=tmp;
  saveDB();
  toast(dir<0?"تم رفع المنتج لأعلى":"تم إنزال المنتج لأسفل");
}
function moveProdToIndex(id,targetPos){
  const list=db.products||[];
  const from=list.findIndex(x=>x.id===id);
  if(from===-1)return;
  const n=Number(targetPos);
  if(!Number.isFinite(n))return;
  const to=Math.max(0,Math.min(list.length-1,Math.round(n)-1));
  if(from===to)return;
  const [item]=list.splice(from,1);
  list.splice(to,0,item);
  saveDB();
  toast("تم نقل المنتج للمرتبة "+(to+1));
}
function renderAdminList(){
  const list=Array.isArray(db.products)?db.products:[];
  const cnt=document.getElementById("adminCount");
  const box=document.getElementById("adminList");
  if(cnt)cnt.textContent=list.length;
  if(!box)return;
  box.innerHTML=list.map((p,i)=>`
    <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">
      <div style="display:flex;flex-direction:column;gap:3px">
        <button type="button" onclick="moveProd(${p.id},-1)" ${i===0?"disabled":""} style="padding:3px 7px;border-radius:7px;font-size:11px">↑</button>
        <button type="button" onclick="moveProd(${p.id},1)" ${i===list.length-1?"disabled":""} style="padding:3px 7px;border-radius:7px;font-size:11px">↓</button>
      </div>
      <input type="number" min="1" max="${list.length}" value="${i+1}" title="ترتيب المنتج" onchange="moveProdToIndex(${p.id},this.value)" style="width:54px;padding:6px;text-align:center;border-radius:8px;font-size:12px">
      <img class="cat-thumb" src="${getProdThumb(p)}" onerror="fixImg(this)">
      <div style="flex:1;min-width:130px"><b>${p.title}</b><br><small style="color:var(--muted)">${formatCatPath(getProdPath(p))||"عام"} — ${Number(p.price).toLocaleString("ar-EG")} ج.م</small></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button onclick="openEditProd(${p.id})" style="padding:6px 9px;border-radius:8px">تعديل</button>
        <button onclick="toggleBest(${p.id})" style="padding:6px 8px;border-radius:8px;background:${p.best?'#b91c1c':'#23232d'};color:#fff;border:none">${p.best?'★ مميز':'☆ مميز'}</button>
        <button onclick="editProdSpecs(${p.id})" style="padding:6px 9px;border-radius:8px">مواصفات</button>
        <button onclick="deleteProd(${p.id})" style="background:#991b1b;color:#fff;border:none;padding:6px 10px;border-radius:8px">حذف</button>
      </div>
    </div>
  `).join("")||"<p>لا توجد منتجات</p>";
}
async function resetSession(){
  localStorage.removeItem(KEY);
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  heroIdx=0;
  saveDB();
  initCatDraft();
  toast("تم التصفير");
}
function downloadJSON(){
  const saved=JSON.parse(localStorage.getItem(KEY)||"null");
  const data=saved?.products?saved:db;
  data.whatsapp=normalizeWA(data.whatsapp);
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="products.json";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  toast("تم تحميل "+(data.products||[]).length+" منتج");
}
function downloadProjectFile(){
  const saved=JSON.parse(localStorage.getItem(KEY)||"null");
  const data=saved&&Array.isArray(saved.products)?saved:db;
  data.whatsapp=normalizeWA(data.whatsapp);
  getCatTree();
  const projectBundle={
    project:"hykaya-store",
    domain:"hykayastore.com",
    exportedAt:new Date().toISOString(),
    db:{
      whatsapp:data.whatsapp,
      hero:data.hero||[],
      categories:flattenCatPaths(data.catTree||[]).map(x=>x.key),
      catTree:data.catTree||[],
      catImages:data.catImages||{},
      products:data.products||[]
    }
  };
  const blob=new Blob([JSON.stringify(projectBundle,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="hykaya-store-project.json";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  toast("تم تحميل ملف المشروع");
}
init();
