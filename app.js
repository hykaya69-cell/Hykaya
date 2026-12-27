const KEY="hykaya_v10",PIN="2026";
const SVG="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#18181c"/><text x="300" y="210" text-anchor="middle" fill="#fff" font-size="34" font-family="Tahoma">hykaya store</text></svg>');
let db={whatsapp:"201000000000",hero:[],products:[]},cart=[],cat="",taps=0;

function toast(m){const t=document.getElementById("toast");t.textContent=m;t.style.display="block";clearTimeout(window._t);window._t=setTimeout(()=>t.style.display="none",1600)}
function openSheet(id){if(id==="cartSheet")renderCart();document.getElementById(id).classList.add("open")}
function closeSheet(id){document.getElementById(id).classList.remove("open")}
function bgClose(e,id){if(e.target.id===id)closeSheet(id)}
function brandTap(){taps++;if(taps>=5){taps=0;if(prompt("الرقم السري")===PIN)openSheet("adminSheet")}}
function fixImg(el){if(el.dataset.f)return;el.dataset.f=1;el.src=SVG}

async function init(){
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  const saved=JSON.parse(localStorage.getItem(KEY)||"null");
  if(saved?.products?.length)db=saved;
  document.getElementById("waLink").href="https://wa.me/"+db.whatsapp;
  renderHero();render();
}
function setCat(c){cat=c;render()}
function openCats(){
  const cats=[...new Set(db.products.map(p=>p.category))];
  document.getElementById("catsBody").innerHTML='<h3>المصنفات</h3>'+cats.map(c=>`<div class="row" onclick="setCat('${c}');closeSheet('catsSheet')"><b>${c}</b><span>عرض</span></div>`).join("");
  openSheet("catsSheet");
}
function renderHero(){
  document.getElementById("hero").innerHTML=(db.hero||[]).map(h=>`<div class="slide" onclick="setCat('${h.cat||""}')"><img src="${h.img||SVG}" onerror="fixImg(this)"><div><b>${h.title}</b><small>${h.sub||""}</small></div></div>`).join("");
}
function render(){
  const q=(document.getElementById("q").value||"").trim().toLowerCase();
  const list=(db.products||[]).filter(p=>(!cat||p.category===cat)&&(!q||(p.title+" "+p.category+" "+(p.desc||"")).toLowerCase().includes(q)));
  document.getElementById("grid").innerHTML=list.map(p=>`<article class="card"><img src="${(p.images&&p.images[0])||SVG}" onerror="fixImg(this)"><div class="card-b"><small>${p.category}</small><b>${p.title}</b><div class="price">${Number(p.price).toLocaleString("ar-EG")} ج.م</div><div class="foot"><button class="pri" onclick="addCart(${p.id})">أضف</button><button onclick="openDetail(${p.id})">المواصفات</button></div></div></article>`).join("")||"<p>لا توجد منتجات</p>";
}
function openDetail(id){
  const p=db.products.find(x=>x.id===id);if(!p)return;
  const rows=Object.entries(p.specs||{}).map(([k,v])=>`<div class="row"><span>${k}</span><b>${v}</b></div>`).join("");
  document.getElementById("detailBody").innerHTML=`<h3>${p.title}</h3><img src="${(p.images&&p.images[0])||SVG}" onerror="fixImg(this)" style="width:100%;height:220px;object-fit:cover;border-radius:12px"><p>${p.desc||""}</p>${rows}<button class="pri" style="width:100%;margin-top:10px" onclick="addCart(${p.id});closeSheet('detailSheet')">أضف للسلة</button>`;
  openSheet("detailSheet");
}
function addCart(id){const i=cart.find(x=>x.id===id);if(i)i.qty++;else cart.push({id,qty:1});document.getElementById("cartCount").textContent=cart.reduce((s,x)=>s+x.qty,0);toast("تمت الإضافة")}
function renderCart(){
  document.getElementById("cartBody").innerHTML=cart.map(i=>{const p=db.products.find(x=>x.id===i.id);return p?`<div class="row"><b>${p.title} × ${i.qty}</b><span>${p.price*i.qty} ج.م</span></div>`:""}).join("")||"السلة فارغة";
}
function sendWA(){
  if(!cart.length)return toast("السلة فارغة");
  const lines=cart.map(i=>{const p=db.products.find(x=>x.id===i.id);return p?`- ${p.title} × ${i.qty}`:""});
  const msg=["طلب - hykaya store","الاسم: "+cName.value,"العنوان: "+cAddr.value,"الهاتف: "+cPhone.value,...lines].join("\n");
  open("https://wa.me/"+db.whatsapp+"?text="+encodeURIComponent(msg),"_blank");
}
function addProd(silent){
  const title=pTitle.value.trim(),price=Number(pPrice.value);if(!title||!price){toast("أكمل الاسم والسعر");return false}
  const specs={};pSpecs.value.split("\n").forEach(l=>{const[k,...r]=l.split(":");if(k&&r.length)specs[k.trim()]=r.join(":").trim()});
  db.products.unshift({id:Date.now(),title,price,category:pCat.value||"عام",images:[pImg.value.trim()||"images/golon-rx-bt89sq.jpg"],specs,desc:""});
  localStorage.setItem(KEY,JSON.stringify(db));render();if(!silent){closeSheet("adminSheet");toast("تمت الإضافة")}return true;
}
function downloadJSON(){
  const b=new Blob([JSON.stringify(db,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="products.json";a.click();
}
async function ghPut(path,contentB64,message){
  const tok=(sessionStorage.getItem("gh_tok")||prompt("الصق GitHub Token")||"").trim();
  if(!tok){toast("مفيش توكن");return false}
  sessionStorage.setItem("gh_tok",tok);
  const url=`https://api.github.com/repos/hykaya69-cell/Hykaya/contents/${path}`;
  const hdr={Authorization:`Bearer ${tok}`,"Content-Type":"application/json"};
  let sha;
  try{const g=await fetch(url,{headers:hdr});if(g.ok)sha=(await g.json()).sha}catch{}
  const r=await fetch(url,{method:"PUT",headers:hdr,body:JSON.stringify({message,content:contentB64,...(sha?{sha}:{})})});
  return r.ok;
}
async function publishStore(){
  const txt=JSON.stringify(db,null,2);
  const bytes=new TextEncoder().encode(txt);
  let bin="";bytes.forEach(b=>bin+=String.fromCharCode(b));
  const ok=await ghPut("products.json",btoa(bin),"update products.json from admin");
  toast(ok?"اتنشر للجميع":"فشل النشر — راجع التوكن");
}
async function uploadImgAndPublish(){
  const f=document.getElementById("pFile")?.files?.[0];
  if(f){
    const path="images/"+f.name.replace(/\s+/g,"-").toLowerCase();
    const b64=await new Promise((res,rej)=>{
      const r=new FileReader();
      r.onload=()=>res(String(r.result).split(",")[1]||"");
      r.onerror=rej;
      r.readAsDataURL(f);
    });
    const imgOk=await ghPut(path,b64,"upload "+path);
    if(!imgOk)return toast("فشل رفع الصورة");
    document.getElementById("pImg").value=path;
  }
  if(pTitle.value.trim()&&Number(pPrice.value)&&!addProd(true))return;
  await publishStore();
  closeSheet("adminSheet");
}
init();
