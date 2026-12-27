const KEY="hykaya_v10",PIN="2026";
const SVG="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#18181c"/><text x="300" y="210" text-anchor="middle" fill="#fff" font-size="34" font-family="Tahoma">hykaya store</text></svg>');
let db={whatsapp:"201020020343",hero:[],categories:[],products:[]},cart=[],cat="",taps=0,heroTimer=null;

function toast(m){const t=document.getElementById("toast");t.textContent=m;t.style.display="block";clearTimeout(window._t);window._t=setTimeout(()=>t.style.display="none",1600)}
function openSheet(id){if(id==="cartSheet")renderCart();if(id==="adminSheet"){renderCatOptions();renderCatAdmin();renderAdminList()}document.getElementById(id).classList.add("open")}
function closeSheet(id){document.getElementById(id).classList.remove("open")}
function bgClose(e,id){if(e.target.id===id)closeSheet(id)}
function brandTap(){taps++;if(taps>=5){taps=0;if(prompt("الرقم السري")===PIN)openSheet("adminSheet")}}
function fixImg(el){if(el.dataset.f)return;el.dataset.f=1;el.src=SVG}

function getAllCategories(){
  const fromDB=Array.isArray(db.categories)?db.categories:[];
  const fromProds=(db.products||[]).map(p=>p.category).filter(Boolean);
  return [...new Set([...fromDB,...fromProds])];
}
function renderCatOptions(){
  const dl=document.getElementById("catOptions");
  if(!dl)return;
  dl.innerHTML=getAllCategories().map(c=>`<option value="${c.replace(/"/g,"&quot;")}"></option>`).join("");
}

async function init(){
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"null");
    if(saved&&Array.isArray(saved.products)&&saved.products.length)db=saved;
  }catch{}
  if(!Array.isArray(db.categories))db.categories=getAllCategories();
  document.getElementById("waLink").href="https://wa.me/"+db.whatsapp;
  renderHero();render();renderCatOptions();renderCatAdmin();renderAdminList();
}
function saveDB(){
  db.categories=getAllCategories();
  localStorage.setItem(KEY,JSON.stringify(db));
  render();renderCatOptions();renderCatAdmin();renderAdminList();
}
function setCat(c){cat=c;render()}
function openCats(){
  const cats=getAllCategories();
  document.getElementById("catsBody").innerHTML='<h3>المصنفات</h3>'+cats.map(c=>`<div class="row" onclick="setCat('${c.replace(/'/g,"\\'")}');closeSheet('catsSheet')"><b>${c}</b><span>عرض</span></div>`).join("");
  openSheet("catsSheet");
}
function renderHero(){
  const box=document.getElementById("hero");
  const slides=db.hero||[];
  box.innerHTML=slides.map(h=>`<div class="slide" onclick="setCat('${(h.cat||"").replace(/'/g,"\\'")}')"><img src="${h.img||SVG}" onerror="fixImg(this)"><div><b>${h.title}</b><small>${h.sub||""}</small></div></div>`).join("");
  clearInterval(heroTimer);
  if(slides.length>1){
    let idx=0;
    heroTimer=setInterval(()=>{
      if(box.matches(":hover"))return;
      idx=(idx+1)%slides.length;
      const el=box.children[idx];
      if(el)box.scrollTo({left:el.offsetLeft-12,behavior:"smooth"});
    },3800);
  }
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
function addCategory(){
  const inp=document.getElementById("newCatName");
  const name=(inp?.value||"").trim();
  if(!name)return toast("اكتب اسم المصنف");
  db.categories=getAllCategories();
  if(!db.categories.includes(name))db.categories.unshift(name);
  inp.value="";
  saveDB();
  toast("تمت إضافة المصنف");
}
function renameCategory(oldName){
  const next=(prompt("الاسم الجديد للمصنف:",oldName)||"").trim();
  if(!next||next===oldName)return;
  db.categories=getAllCategories().map(c=>c===oldName?next:c);
  db.categories=[...new Set(db.categories)];
  (db.products||[]).forEach(p=>{if(p.category===oldName)p.category=next});
  (db.hero||[]).forEach(h=>{if(h.cat===oldName)h.cat=next});
  if(cat===oldName)cat=next;
  saveDB();
  toast("تم تعديل المصنف");
}
function deleteCategory(name){
  const fallback="عام";
  (db.products||[]).forEach(p=>{if(p.category===name)p.category=fallback});
  (db.hero||[]).forEach(h=>{if(h.cat===name)h.cat=""});
  db.categories=getAllCategories().filter(c=>c!==name);
  if(cat===name)cat="";
  saveDB();
  toast("تم حذف المصنف");
}
function renderCatAdmin(){
  const box=document.getElementById("catAdminList");
  if(!box)return;
  const cats=getAllCategories();
  box.innerHTML=cats.map(c=>`<div class="row" style="gap:6px;align-items:center"><b style="flex:1">${c}</b><button onclick="renameCategory('${c.replace(/'/g,"\\'")}')" style="padding:5px 9px;border-radius:8px;border:1px solid #ccc">تعديل</button><button onclick="deleteCategory('${c.replace(/'/g,"\\'")}')" style="background:#991b1b;color:#fff;border:none;padding:5px 9px;border-radius:8px">حذف</button></div>`).join("")||"<p>لا توجد مصنفات</p>";
}
function addProd(keepOpen=false){
  const title=pTitle.value.trim(),price=Number(pPrice.value);
  if(!title||!price)return toast("أكمل الاسم والسعر");
  const specs={};
  pSpecs.value.split("\n").forEach(l=>{const[k,...r]=l.split(":");if(k&&r.length)specs[k.trim()]=r.join(":").trim()});
  const img=(pImg.value.trim()||"images/golon-rx-bt89sq.jpg");
  const category=pCat.value.trim()||"عام";
  db.products.unshift({id:Date.now()+Math.floor(Math.random()*99),title,price,category,images:[img],specs,desc:""});
  saveDB();
  pTitle.value="";pPrice.value="";pImg.value="";pSpecs.value="";
  if(!keepOpen)closeSheet("adminSheet");
  toast("اتحفظ ("+db.products.length+" منتجات)");
}
function addBulk(){
  const box=document.getElementById("pBulk");
  if(!box)return;
  const lines=box.value.split("\n").map(s=>s.trim()).filter(Boolean);
  if(!lines.length)return toast("اكتب سطور الأول");
  let added=0;
  lines.forEach((line,i)=>{
    const[title,price,catName,img]=line.split("|").map(x=>(x||"").trim());
    if(!title||!Number(price))return;
    db.products.unshift({id:Date.now()+i,title,price:Number(price),category:catName||pCat.value||"عام",images:[img||"images/golon-rx-bt89sq.jpg"],specs:{},desc:""});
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
  document.getElementById("cartCount").textContent=cart.reduce((s,x)=>s+x.qty,0);
  saveDB();
  toast("اتحذف");
}
function renderAdminList(){
  const list=Array.isArray(db.products)?db.products:[];
  const cnt=document.getElementById("adminCount");
  const box=document.getElementById("adminList");
  if(cnt)cnt.textContent=list.length;
  if(!box)return;
  box.innerHTML=list.map(p=>`<div class="row" style="gap:8px;align-items:center"><div style="flex:1"><b>${p.title}</b><br><small>${p.category} — ${Number(p.price).toLocaleString("ar-EG")} ج.م</small></div><button onclick="deleteProd(${p.id})" style="background:#991b1b;color:#fff;border:none;padding:6px 10px;border-radius:8px">حذف</button></div>`).join("")||"<p>لا توجد منتجات</p>";
}
async function resetSession(){
  localStorage.removeItem(KEY);
  try{const r=await fetch("./products.json?v="+Date.now(),{cache:"no-store"});if(r.ok)db=await r.json()}catch{}
  renderHero();saveDB();toast("تم التصفير");
}
function downloadJSON(){
  const saved=JSON.parse(localStorage.getItem(KEY)||"null");
  const data=saved?.products?.length?saved:db;
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="products.json";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  toast("تم تحميل "+data.products.length+" منتج");
}
init();
