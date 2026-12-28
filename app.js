const KEY="hykaya_v10",THEME_KEY="hykaya_theme",PIN="2026",DEFAULT_WA="201020020343";
const SVG="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#141419"/><text x="300" y="210" text-anchor="middle" fill="#fff" font-size="34" font-family="Tahoma">hykaya store</text></svg>');
let db={whatsapp:DEFAULT_WA,hero:[],categories:[],catImages:{},products:[]},cart=[],cat="",mode="all",taps=0,heroIdx=0,heroTimer=null,editingProdId=null;
const cardImgIdx={};

function applyTheme(t){
  const light=t==="light";
  document.body.classList.toggle("light",light);
  const btn=document.getElementById("themeBtn");
  if(btn)btn.textContent=light?"🌙":"☀️";
  try{localStorage.setItem(THEME_KEY,light?"light":"dark");}catch{}
}
function toggleTheme(){
  const next=document.body.classList.contains("light")?"dark":"light";
  applyTheme(next);
  toast(next==="light"?"الوضع النهاري":"الوضع الليلي");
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
function toast(m){const t=document.getElementById("toast");t.textContent=m;t.style.display="block";clearTimeout(window._t);window._t=setTimeout(()=>t.style.display="none",1600)}
function openSheet(id){
  if(id==="cartSheet")renderCart();
  if(id==="adminSheet"){
    const waEl=document.getElementById("waInput");
    if(waEl)waEl.value=db.whatsapp||DEFAULT_WA;
    renderCatOptions();renderHeroAdmin();renderCatAdmin();renderAdminList();
  }
  document.getElementById(id).classList.add("open");
}
function closeSheet(id){
  document.getElementById(id).classList.remove("open");
  if(id==="catsSheet"&&!cat)setNav(mode==="best"?2:0);
}
function bgClose(e,id){if(e.target.id===id)closeSheet(id)}
function brandTap(){taps++;if(taps>=5){taps=0;if(prompt("الرقم السري")===PIN)openSheet("adminSheet")}}
function fixImg(el){if(el.dataset.f)return;el.dataset.f=1;el.src=SVG}

function getCatImg(name){
  const map=db.catImages||{};
  if(map[name])return map[name];
  const p=(db.products||[]).find(x=>x.category===name && parseImages(x.images).length);
  return p?getProdThumb(p):SVG;
}
function getAllCategories(){
  const fromDB=Array.isArray(db.categories)?db.categories:[];
  const fromMap=Object.keys(db.catImages||{});
  const fromProds=(db.products||[]).map(p=>p.category).filter(Boolean);
  return [...new Set([...fromDB,...fromMap,...fromProds])];
}
function renderCatOptions(){
  const dl=document.getElementById("catOptions");
  if(!dl)return;
  dl.innerHTML=getAllCategories().map(c=>`<option value="${c.replace(/"/g,"&quot;")}"></option>`).join("");
}
function renderCatBar(){
  const bar=document.getElementById("catBar");
  if(!bar)return;
  const cats=getAllCategories();
  const chips=[{label:"الكل",val:""},...cats.map(c=>({label:c,val:c}))];
  bar.innerHTML=chips.map(ch=>`
    <button class="cat-chip ${cat===ch.val&&mode!=="best"?"active":""}" onclick="mode='all';setCat('${ch.val.replace(/'/g,"\\'")}');setNav(ch.val?1:0)">${ch.label}</button>
  `).join("");
}

async function init(){
  try{applyTheme(localStorage.getItem(THEME_KEY)||"dark");}catch{applyTheme("dark");}
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"null");
    if(saved&&Array.isArray(saved.products)&&saved.products.length)db=saved;
  }catch{}
  db.whatsapp=normalizeWA(db.whatsapp);
  if(!Array.isArray(db.categories))db.categories=getAllCategories();
  if(!db.catImages||typeof db.catImages!=="object")db.catImages={};
  document.getElementById("waLink").href="https://wa.me/"+db.whatsapp;
  setNav(0);
  renderCatBar();renderHero();render();renderCatOptions();renderHeroAdmin();renderCatAdmin();renderAdminList();
}
function saveDB(){
  db.whatsapp=normalizeWA(db.whatsapp);
  db.categories=getAllCategories();
  localStorage.setItem(KEY,JSON.stringify(db));
  document.getElementById("waLink").href="https://wa.me/"+db.whatsapp;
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
function openCats(){
  const cats=getAllCategories();
  document.getElementById("catsBody").innerHTML='<h3>الأقسام</h3>'+cats.map(c=>`
    <div class="cat-row" onclick="mode='all';setCat('${c.replace(/'/g,"\\'")}');closeSheet('catsSheet')">
      <img class="cat-thumb" src="${getCatImg(c)}" onerror="fixImg(this)">
      <b style="flex:1">${c}</b>
      <span style="color:var(--muted)">عرض</span>
    </div>
  `).join("");
  openSheet("catsSheet");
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
  const img=(document.getElementById("hImg")?.value||"").trim()||"images/golon-rx-bt89sq.jpg";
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
  const img=(prompt("مسار الصورة:",h.img||"images/golon-rx-bt89sq.jpg")||"").trim();
  db.hero[i]={title,sub,cat:c,img:img||SVG};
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

function slideCard(e,id,delta){
  e.stopPropagation();
  const p=(db.products||[]).find(x=>x.id===id);if(!p)return;
  const imgs=parseImages(p.images);
  if(imgs.length<=1)return;
  const cur=cardImgIdx[id]||0;
  const next=((cur+delta)%imgs.length+imgs.length)%imgs.length;
  cardImgIdx[id]=next;
  const slider=document.querySelector(`.card-slider[data-id="${id}"]`);
  if(!slider){render();return;}
  const slides=[...slider.querySelectorAll(".card-img")];
  slides.forEach((el,k)=>{
    el.classList.remove("prev-exit");
    if(k===cur&&cur!==next)el.classList.add("prev-exit");
    el.classList.toggle("active",k===next);
  });
  slider.querySelectorAll(".card-dot").forEach((d,k)=>d.classList.toggle("active",k===next));
}
function render(){
  const q=(document.getElementById("q").value||"").trim().toLowerCase();
  const list=(db.products||[]).filter(p=>
    (!cat||p.category===cat) &&
    (mode!=="best" || p.best || Number(p.sales||0)>0) &&
    (!q||(p.title+" "+p.category+" "+(p.desc||"")).toLowerCase().includes(q))
  );
  document.getElementById("grid").innerHTML=list.map(p=>{
    const imgs=parseImages(p.images);
    const listImgs=imgs.length?imgs:[SVG];
    const idx=(cardImgIdx[p.id]||0)%listImgs.length;
    const multi=listImgs.length>1;
    return `<article class="card">
      <div class="card-slider" data-id="${p.id}">
        ${listImgs.map((src,k)=>`<img class="card-img ${k===idx?"active":""}" src="${src}" onerror="fixImg(this)" onclick="openDetail(${p.id})">`).join("")}
        ${multi?`
          <button class="card-nav prev" onclick="slideCard(event,${p.id},-1)">‹</button>
          <button class="card-nav next" onclick="slideCard(event,${p.id},1)">›</button>
          <div class="card-dots">${listImgs.map((_,k)=>`<span class="card-dot ${k===idx?"active":""}"></span>`).join("")}</div>
        `:""}
      </div>
      <div class="card-b">
        <small>${p.category}</small>
        <b>${p.title}</b>
        <div class="price">${Number(p.price).toLocaleString("ar-EG")} ج.م</div>
        <div class="foot"><button class="pri" onclick="addCart(${p.id})">أضف</button><button onclick="openDetail(${p.id})">المواصفات</button></div>
      </div>
    </article>`;
  }).join("")||"<p>لا توجد منتجات</p>";
}
function openDetail(id){
  const p=(db.products||[]).find(x=>x.id===id);if(!p)return;
  const imgs=parseImages(p.images);
  const gallery=(imgs.length?imgs:[SVG]).map(src=>`<img src="${src}" onerror="fixImg(this)" style="flex:0 0 88%;height:220px;object-fit:cover;border-radius:12px;scroll-snap-align:center">`).join("");
  const specEntries=Object.entries(p.specs||{}).filter(([,v])=>String(v||"").trim());
  const rows=specEntries.length
    ? specEntries.map(([k,v])=>`<div class="row"><span>${k}</span><b>${v}</b></div>`).join("")
    : `<div class="row"><span>القسم</span><b>${p.category||"عام"}</b></div><div class="row"><span>السعر</span><b>${Number(p.price||0).toLocaleString("ar-EG")} ج.م</b></div>`;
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
  document.getElementById("cartCount").textContent=totalQty;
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
  const lines=cart.map(i=>{const p=db.products.find(x=>x.id===i.id);return p?`- ${p.title} × ${i.qty}`:""});
  const msg=["طلب - hykaya store","الاسم: "+cName.value,"العنوان: "+cAddr.value,"الهاتف: "+cPhone.value,...lines].join("\n");
  open("https://wa.me/"+wa+"?text="+encodeURIComponent(msg),"_blank");
}

function addCategory(){
  const nameEl=document.getElementById("newCatName");
  const imgEl=document.getElementById("newCatImg");
  const name=(nameEl?.value||"").trim();
  const img=(imgEl?.value||"").trim();
  if(!name)return toast("اكتب اسم المصنف");
  db.categories=getAllCategories();
  if(!db.categories.includes(name))db.categories.unshift(name);
  db.catImages=db.catImages||{};
  if(img)db.catImages[name]=img;
  nameEl.value="";imgEl.value="";
  saveDB();
  toast("تم حفظ المصنف");
}
function renameCategory(oldName){
  const next=(prompt("الاسم الجديد للمصنف:",oldName)||"").trim();
  if(!next)return;
  const curImg=(db.catImages||{})[oldName]||"";
  const nextImg=(prompt("مسار صورة المصنف (مثل images/radio.jpg):",curImg)||"").trim();
  db.catImages=db.catImages||{};
  if(next!==oldName){
    db.categories=getAllCategories().map(c=>c===oldName?next:c);
    db.categories=[...new Set(db.categories)];
    delete db.catImages[oldName];
    (db.products||[]).forEach(p=>{if(p.category===oldName)p.category=next});
    (db.hero||[]).forEach(h=>{if(h.cat===oldName)h.cat=next});
    if(cat===oldName)cat=next;
  }
  if(nextImg)db.catImages[next]=nextImg;
  saveDB();
  toast("تم تحديث المصنف");
}
function deleteCategory(name){
  const fallback="عام";
  (db.products||[]).forEach(p=>{if(p.category===name)p.category=fallback});
  (db.hero||[]).forEach(h=>{if(h.cat===name)h.cat=""});
  db.categories=getAllCategories().filter(c=>c!==name);
  if(db.catImages)delete db.catImages[name];
  if(cat===name)cat="";
  saveDB();
  toast("تم حذف المصنف");
}
function renderCatAdmin(){
  const box=document.getElementById("catAdminList");
  if(!box)return;
  const cats=getAllCategories();
  box.innerHTML=cats.map(c=>`
    <div class="cat-row">
      <img class="cat-thumb" src="${getCatImg(c)}" onerror="fixImg(this)">
      <div style="flex:1;min-width:0"><b>${c}</b><br><small style="color:var(--muted);word-break:break-all">${(db.catImages||{})[c]||"تلقائي من المنتجات"}</small></div>
      <button onclick="renameCategory('${c.replace(/'/g,"\\'")}')" style="padding:5px 9px;border-radius:8px">تعديل</button>
      <button onclick="deleteCategory('${c.replace(/'/g,"\\'")}')" style="background:#991b1b;color:#fff;border:none;padding:5px 9px;border-radius:8px">حذف</button>
    </div>
  `).join("")||"<p>لا توجد مصنفات</p>";
}

function addProd(keepOpen=false){
  const title=pTitle.value.trim(),price=Number(pPrice.value);
  if(!title||!price)return toast("أكمل الاسم والسعر");
  const specs={};
  pSpecs.value.split("\n").forEach(l=>{const[k,...r]=l.split(":");if(k&&r.length)specs[k.trim()]=r.join(":").trim()});
  const imgs=parseImages(pImg.value);
  const category=pCat.value.trim()||"عام";
  const best=Boolean(document.getElementById("pBest")?.checked);
  db.products.unshift({id:Date.now()+Math.floor(Math.random()*99),title,price,category,best,images:imgs.length?imgs:["images/golon-rx-bt89sq.jpg"],specs,desc:""});
  pTitle.value="";pPrice.value="";pImg.value="";pSpecs.value="";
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
  document.getElementById("eCat").value=p.category||"";
  document.getElementById("eImgs").value=parseImages(p.images).join("\n");
  document.getElementById("eBest").checked=Boolean(p.best);
  openSheet("editProdSheet");
}
function saveProdEdit(){
  const p=(db.products||[]).find(x=>x.id===editingProdId);
  if(!p)return;
  const title=document.getElementById("eTitle").value.trim();
  const price=Number(document.getElementById("ePrice").value);
  const category=document.getElementById("eCat").value.trim()||"عام";
  const imgs=parseImages(document.getElementById("eImgs").value);
  if(!title||!price)return toast("أكمل الاسم والسعر");
  p.title=title;
  p.price=price;
  p.category=category;
  p.images=imgs.length?imgs:p.images||[SVG];
  p.best=Boolean(document.getElementById("eBest").checked);
  cardImgIdx[p.id]=0;
  saveDB();
  closeSheet("editProdSheet");
  toast("تم تعديل المنتج");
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
  document.getElementById("editSpecsText").value=Object.entries(p.specs||{}).map(([k,v])=>`${k}: ${v}`).join("\n");
  document.getElementById("editSpecsDesc").value=p.desc||"";
  openSheet("specsSheet");
}
function saveProdSpecs(){
  const p=(db.products||[]).find(x=>x.id===editingProdId);
  if(!p)return;
  const specs={};
  document.getElementById("editSpecsText").value.split("\n").forEach(l=>{
    const[k,...r]=l.split(":");
    if(k&&r.length)specs[k.trim()]=r.join(":").trim();
  });
  p.specs=specs;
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
    const imgs=parseImages(imgParts.join("|"));
    if(!title||!Number(price))return;
    db.products.unshift({id:Date.now()+i,title,price:Number(price),category:catName||pCat.value||"عام",best:false,images:imgs.length?imgs:["images/golon-rx-bt89sq.jpg"],specs:{},desc:""});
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
function renderAdminList(){
  const list=Array.isArray(db.products)?db.products:[];
  const cnt=document.getElementById("adminCount");
  const box=document.getElementById("adminList");
  if(cnt)cnt.textContent=list.length;
  if(!box)return;
  box.innerHTML=list.map(p=>`<div class="row" style="gap:8px;align-items:center"><img class="cat-thumb" src="${getProdThumb(p)}" onerror="fixImg(this)"><div style="flex:1;min-width:0"><b>${p.title}</b><br><small style="color:var(--muted)">${p.category} — ${Number(p.price).toLocaleString("ar-EG")} ج.م</small></div><button onclick="openEditProd(${p.id})" style="padding:6px 9px;border-radius:8px">تعديل</button><button onclick="toggleBest(${p.id})" style="padding:6px 8px;border-radius:8px;background:${p.best?'#b91c1c':'#23232d'};color:#fff;border:none">${p.best?'★ مميز':'☆ مميز'}</button><button onclick="editProdSpecs(${p.id})" style="padding:6px 9px;border-radius:8px">مواصفات</button><button onclick="deleteProd(${p.id})" style="background:#991b1b;color:#fff;border:none;padding:6px 10px;border-radius:8px">حذف</button></div>`).join("")||"<p>لا توجد منتجات</p>";
}
async function resetSession(){
  localStorage.removeItem(KEY);
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  heroIdx=0;
  saveDB();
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
init();
