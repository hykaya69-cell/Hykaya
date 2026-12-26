const ADMIN_PIN = "2026";
const TRASH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const KEY = "hykaya_store_hm_v9";

const FALLBACK_IMG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#141418"/><stop offset="100%" stop-color="#3f161b"/>' +
      "</linearGradient></defs>" +
      '<rect width="900" height="520" fill="url(#g)"/>' +
      '<rect x="26" y="26" width="848" height="468" rx="24" fill="none" stroke="#dc2626" stroke-width="3"/>' +
      '<text x="450" y="242" text-anchor="middle" fill="#ffffff" font-size="48" font-weight="900" font-family="Tahoma, sans-serif">hykaya store</text>' +
      '<text x="450" y="302" text-anchor="middle" fill="#fecaca" font-size="25" font-family="Tahoma, sans-serif">HM Audio and Gear</text>' +
    "</svg>"
  );

const CATEGORIES = [
  "شواحن وكابلات", "صبات كهرباء", "صبات شحن",
  "الراديوهات", "أدوات تصوير", "جيمينج",
  "بلايستيشن", "شنط", "باور بانك", "سماعات", "إكسسوارات"
];

const SUB_CATEGORIES = {
  "شواحن وكابلات": ["شواحن سريعة", "كابلات Type-C", "كابلات Lightning"],
  "صبات كهرباء": ["صبات غرف", "صبات بصوت جهير", "صبات تحكم كامل"],
  "صبات شحن": ["صبات محمولة", "صبات بلوتوث", "صبات رحلات"],
  "الراديوهات": ["راديو FM/AM", "راديو بشحن", "راديو كلاسيكي"],
  "أدوات تصوير": ["حوامل 360°", "ترايبود", "إضاءة تصوير"],
  "جيمينج": ["ماوس وكيبورد", "إكسسوارات RGB", "حوامل تحكم"],
  "بلايستيشن": ["أذرع تحكم", "قواعد شحن", "إكسسوارات PS4/PS5"],
  "شنط": ["شنط لابتوب", "شنط سفر", "منظمات إكسسوار"],
  "باور بانك": ["10000mAh", "20000mAh", "شحن سريع"],
  "سماعات": ["سماعات رأس", "سماعات بلوتوث", "سماعات ألعاب"],
  "إكسسوارات": ["قواعد موبايل", "محولات", "حافظات"]
};

const DEFAULT_HERO_SLIDES = [
  {
    id: 101,
    tag: "حصري HM",
    title: "راديو كلاسيكي GOLON RX-BT89SQ",
    sub: "FM / AM / SW1-2 مع USB وTF وبلوتوث TWS",
    cat: "الراديوهات",
    img: "images/golon-rx-bt89sq.jpg"
  }
];

const DEFAULT_CATEGORY_IMAGES = Object.fromEntries(
  CATEGORIES.map(c => [c, "images/golon-rx-bt89sq.jpg"])
);

const DEFAULT_PRODUCTS = [
  {
    id: 9,
    title: "راديو كلاسيكي GOLON RX-BT89SQ",
    price: 850,
    category: "الراديوهات",
    images: ["images/golon-rx-bt89sq.jpg"],
    features: [
      "التقاط واضح لموجات FM / AM / SW1-2",
      "تشغيل USB وبطاقة TF مع بلوتوث TWS",
      "أنتينا معدنية وحزام كتف"
    ],
    specs: { "الموديل": "RX-BT89SQ", "الموجات": "FM / AM / SW1-2", "المداخل": "USB / TF / BT" },
    desc: "راديو كلاسيكي متعدد الموجات بتصميم خشبي أنيق."
  }
];

const DEFAULT_DATA = {
  config: { whatsapp: "201000000000" },
  heroSlides: DEFAULT_HERO_SLIDES.map(s => ({ ...s })),
  categoryImages: { ...DEFAULT_CATEGORY_IMAGES },
  products: DEFAULT_PRODUCTS.map(p => ({ ...p })),
  trash: [],
  deletedIds: [],
  cart: [],
  hasLocalEdits: false
};

let catalogBase = null;
let activeCat = null;
let selectedSidebarCat = CATEGORIES[0];
let searchQuery = "";
let editingProductId = null;
let editingHeroId = null;
let pickedImages = [];
let pickedHeroImage = "";
let currentGallery = { images: [], idx: 0 };
let adminUnlocked = sessionStorage.getItem("hykaya_admin_ok") === "1";
let state = loadLocalState();
let _taps = 0;
let _tapTimer = null;

function resolveImg(src) {
  if (!src) return FALLBACK_IMG;
  if (/^(https?:|data:|blob:|\/)/i.test(src)) return src;
  const dir = window.location.pathname.endsWith("/")
    ? window.location.pathname
    : window.location.pathname.replace(/[^/]+$/, "");
  return `${window.location.origin}${dir}${src.replace(/^\.\//, "")}`;
}

function attachImageFallbacks(root = document) {
  root.querySelectorAll("img[data-src]").forEach(img => {
    const primary = img.getAttribute("data-src");
    const backup = img.getAttribute("data-backup") || FALLBACK_IMG;
    let triedBackup = false;
    img.addEventListener("error", () => {
      if (!triedBackup && backup && img.src !== backup) {
        triedBackup = true;
        img.src = backup;
      } else if (img.src !== FALLBACK_IMG) {
        img.src = FALLBACK_IMG;
      }
    }, { once: false });
    img.src = primary;
  });
}

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function purgeExpiredTrash() {
  const now = Date.now();
  state.trash = (state.trash || []).filter(item => (now - (item.deletedAt || now)) < TRASH_TTL_MS);
}

function normalizeProducts(list, deletedIds = []) {
  return (Array.isArray(list) ? list : [])
    .filter(p => !deletedIds.includes(p.id))
    .map(p => ({
      ...p,
      images: Array.isArray(p.images) && p.images.length ? p.images : [p.image || "images/golon-rx-bt89sq.jpg"]
    }));
}

function loadLocalState() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw) return cloneDefault();
    const deletedIds = Array.isArray(raw.deletedIds) ? raw.deletedIds : [];
    return {
      config: { ...DEFAULT_DATA.config, ...(raw.config || {}) },
      heroSlides: Array.isArray(raw.heroSlides) && raw.heroSlides.length ? raw.heroSlides : DEFAULT_HERO_SLIDES.map(s => ({ ...s })),
      categoryImages: { ...DEFAULT_CATEGORY_IMAGES, ...(raw.categoryImages || {}) },
      products: normalizeProducts(raw.products, deletedIds),
      trash: Array.isArray(raw.trash) ? raw.trash : [],
      deletedIds,
      cart: Array.isArray(raw.cart) ? raw.cart : [],
      hasLocalEdits: Boolean(raw.hasLocalEdits)
    };
  } catch {
    return cloneDefault();
  }
}

async function initStore() {
  purgeExpiredTrash();
  let jsonData = null;

  for (const url of ["./products.json", "products.json"]) {
    try {
      const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        jsonData = await res.json();
        break;
      }
    } catch {}
  }

  if (jsonData) {
    catalogBase = JSON.parse(JSON.stringify(jsonData));
    const localRaw = (() => {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
    })();
    const hasLocalEdits = Boolean(localRaw.hasLocalEdits);
    const jsonProducts = normalizeProducts(jsonData.products, state.deletedIds);

    if (!hasLocalEdits) {
      state.config = { ...DEFAULT_DATA.config, ...(jsonData.config || {}) };
      state.heroSlides = Array.isArray(jsonData.heroSlides) && jsonData.heroSlides.length
        ? jsonData.heroSlides
        : DEFAULT_HERO_SLIDES.map(s => ({ ...s }));
      state.categoryImages = { ...DEFAULT_CATEGORY_IMAGES, ...(jsonData.categoryImages || {}) };
      state.products = jsonProducts.length ? jsonProducts : DEFAULT_PRODUCTS;
    } else {
      const existingIds = new Set(state.products.map(p => p.id));
      const missing = jsonProducts.filter(p => !existingIds.has(p.id));
      if (missing.length) state.products = [...missing, ...state.products];
    }
  }

  saveState(Boolean(jsonData && state.hasLocalEdits));
  renderHeroSlider();
  renderHeroDots();
  renderCatSelects();
  updateFilterBar();
  renderProducts();
  updateCartBadge();
  syncWaFloat();
  if (new URLSearchParams(location.search).get("admin") === ADMIN_PIN) openAdminGate();
}

function saveState(markLocalEdits = true) {
  purgeExpiredTrash();
  localStorage.setItem(KEY, JSON.stringify({ ...state, hasLocalEdits: markLocalEdits }));
}

function saveStoreExplicit() {
  state.hasLocalEdits = true;
  saveState(true);
  toast("تم حفظ التعديلات محلياً");
}

function exportProductsJson() {
  if (!adminUnlocked) return;
  const payload = {
    config: state.config,
    heroSlides: state.heroSlides,
    categoryImages: state.categoryImages,
    products: state.products
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "products.json";
  a.click();
  URL.revokeObjectURL(url);
  toast("تم تحميل products.json");
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.display = "none";
  void el.offsetWidth;
  el.style.display = "block";
  clearTimeout(window._t);
  window._t = setTimeout(() => (el.style.display = "none"), 1800);
}

function openModal(id) {
  if (id === "cartModal") { renderCart(); renderCartSummary(); }
  if (id === "catsModal") { renderCatsSplit(); }
  document.getElementById(id).classList.add("open");
}
function closeModal(id) { document.getElementById(id).classList.remove("open"); }
function backdropClose(e, id) { if (e.target.id === id) closeModal(id); }

function brandTap() {
  _taps++;
  clearTimeout(_tapTimer);
  _tapTimer = setTimeout(() => (_taps = 0), 1200);
  if (_taps >= 5) { _taps = 0; openAdminGate(); }
}
function openAdminGate() {
  if (adminUnlocked) { refreshAdminUI(); openModal("adminModal"); return; }
  document.getElementById("pinInput").value = "";
  openModal("pinModal");
}
function verifyAdminPin() {
  if (document.getElementById("pinInput").value.trim() !== ADMIN_PIN) return toast("الرقم السري غير صحيح");
  adminUnlocked = true;
  sessionStorage.setItem("hykaya_admin_ok", "1");
  closeModal("pinModal");
  refreshAdminUI();
  openModal("adminModal");
  toast("تم فتح الإدارة");
}
function lockAdmin() {
  adminUnlocked = false;
  sessionStorage.removeItem("hykaya_admin_ok");
  cancelEditProduct();
  cancelEditHero();
  closeModal("adminModal");
}

function onSearchInput(v) {
  searchQuery = v.trim().toLowerCase();
  document.getElementById("searchClear").style.display = searchQuery ? "block" : "none";
  renderProducts();
}
function clearSearch() {
  document.getElementById("searchInput").value = "";
  onSearchInput("");
}

function renderHeroSlider() {
  const wrap = document.querySelector(".hero-wrap");
  const slider = document.getElementById("heroSlider");
  const list = state.heroSlides || [];
  wrap.style.display = list.length ? "block" : "none";
  slider.innerHTML = list.map((s, i) => `
    <article class="hero-slide" data-slide="${i}" onclick="selectCat('${s.cat}')">
      <img data-src="${resolveImg(s.img)}" data-backup="${FALLBACK_IMG}" alt="${s.title}" />
      <div class="hero-overlay">
        <span class="hero-tag">${s.tag || "حصري HM"}</span>
        <h4 class="hero-title">${s.title}</h4>
        <p class="hero-sub">${s.sub || ""}</p>
      </div>
    </article>
  `).join("");
  attachImageFallbacks(slider);
}

function renderHeroDots() {
  const dots = document.getElementById("heroDots");
  const list = state.heroSlides || [];
  if (!dots) return;
  dots.innerHTML = list.map((_, i) =>
    `<button type="button" class="hero-dot ${i === 0 ? "active" : ""}" onclick="scrollToSlide(${i})"></button>`
  ).join("");
}

function scrollToSlide(idx) {
  const slider = document.getElementById("heroSlider");
  const slide = slider.querySelector(`[data-slide="${idx}"]`);
  if (slide) slide.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  document.querySelectorAll(".hero-dot").forEach((d, i) => d.classList.toggle("active", i === idx));
}

function goHome() {
  activeCat = null;
  clearSearch();
  updateFilterBar();
  renderProducts();
  document.getElementById("navHome").classList.add("active");
  document.getElementById("navCats").classList.remove("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function openCatsModal() {
  document.getElementById("navHome").classList.remove("active");
  document.getElementById("navCats").classList.add("active");
  openModal("catsModal");
}
function renderCatsSplit() {
  if (!CATEGORIES.includes(selectedSidebarCat)) selectedSidebarCat = CATEGORIES[0];
  document.getElementById("catsSidebar").innerHTML = CATEGORIES.map(cat =>
    `<button type="button" class="cats-tab ${cat === selectedSidebarCat ? "active" : ""}" onclick="selectSidebarCat('${cat}')">${cat}</button>`
  ).join("");
  renderCatsPanel(selectedSidebarCat);
}
function selectSidebarCat(cat) { selectedSidebarCat = cat; renderCatsSplit(); }
function renderCatsPanel(cat) {
  const cover = state.categoryImages[cat] || DEFAULT_CATEGORY_IMAGES[cat];
  const count = state.products.filter(p => p.category === cat).length;
  const subs = SUB_CATEGORIES[cat] || [];
  const panel = document.getElementById("catsPanel");
  panel.innerHTML = `
    <div class="cat-banner">
      <img data-src="${resolveImg(cover)}" data-backup="${FALLBACK_IMG}" alt="${cat}" />
      <div class="cat-banner-overlay">
        <div>
          <div style="font-size:1.08rem; font-weight:900;">${cat}</div>
          <div style="font-size:0.78rem; color:#fee2e2;">${count} منتج متاح</div>
        </div>
        <button type="button" class="primary" onclick="selectCat('${cat}'); closeModal('catsModal');">عرض الكل</button>
      </div>
    </div>
    <div class="sub-group">
      <div class="sub-group-head"><span>أنواع داخل ${cat}</span><span>⌄</span></div>
      <div class="sub-links">
        ${subs.map(sub => `<button type="button" class="sub-chip" onclick="filterBySub('${cat}', '${sub}')">${sub}</button>`).join("")}
      </div>
    </div>
  `;
  attachImageFallbacks(panel);
}
function filterBySub(cat, sub) {
  activeCat = cat;
  document.getElementById("searchInput").value = sub;
  searchQuery = sub.toLowerCase();
  document.getElementById("searchClear").style.display = "block";
  updateFilterBar();
  renderProducts();
  closeModal("catsModal");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function updateFilterBar() {
  const bar = document.getElementById("activeFilterBar");
  if (activeCat) {
    bar.classList.add("show");
    document.getElementById("activeFilterLabel").textContent = `المصنف: ${activeCat}`;
  } else {
    bar.classList.remove("show");
  }
}
function renderCatSelects() {
  const opts = CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("");
  document.getElementById("pCat").innerHTML = opts;
  document.getElementById("hCat").innerHTML = opts;
}
function selectCat(cat) {
  activeCat = cat;
  selectedSidebarCat = cat;
  updateFilterBar();
  renderProducts();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function renderProducts() {
  const grid = document.getElementById("productsGrid");
  const list = state.products.filter(p => {
    const matchCat = !activeCat || p.category === activeCat;
    const hay = `${p.title} ${p.category} ${p.desc || ""} ${(p.features || []).join(" ")}`.toLowerCase();
    return matchCat && (!searchQuery || hay.includes(searchQuery));
  });
  grid.innerHTML = list.length ? list.map(p => {
    const imgs = (p.images && p.images.length ? p.images : [p.image]).filter(Boolean);
    const primary = resolveImg(imgs[0]);
    const backup = imgs[1] ? resolveImg(imgs[1]) : FALLBACK_IMG;
    return `
      <article class="card">
        <div class="card-media" onclick="openDetail(${p.id})">
          <img data-src="${primary}" data-backup="${backup}" alt="${p.title}" />
          ${imgs.length > 1 ? `<span class="photo-badge">${imgs.length} صور</span>` : ""}
        </div>
        <div class="card-body">
          <div class="cat-tag">${p.category}</div>
          <div class="title" onclick="openDetail(${p.id})">${p.title}</div>
          <div class="price">${Number(p.price).toLocaleString("ar-EG")} ج.م</div>
          <div class="card-foot">
            <button class="primary" onclick="addToCart(${p.id})">أضف</button>
            <button onclick="openDetail(${p.id})">عرض</button>
          </div>
        </div>
      </article>
    `;
  }).join("") : `<p style="grid-column:1/-1; text-align:center; color:var(--muted); padding:28px;">لا توجد منتجات مطابقة.</p>`;
  attachImageFallbacks(grid);
}
function openDetail(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  currentGallery = { images: (p.images && p.images.length ? p.images : [p.image]).map(resolveImg), idx: 0 };
  const feats = (p.features || []).map(f => `<li>${f}</li>`).join("");
  const specsRows = Object.entries(p.specs || {}).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("");
  const box = document.getElementById("detailContent");
  box.innerHTML = `
    <div class="modal-head"><h3>${p.title}</h3><button onclick="closeModal('detailModal')">إغلاق</button></div>
    <div class="gallery-stage">
      <img id="galMainImg" data-src="${currentGallery.images[0]}" data-backup="${FALLBACK_IMG}" alt="${p.title}" />
      ${currentGallery.images.length > 1 ? `
        <button type="button" class="gal-nav gal-prev" onclick="moveGallery(-1)">›</button>
        <button type="button" class="gal-nav gal-next" onclick="moveGallery(1)">‹</button>
      ` : ""}
    </div>
    <div class="thumbs" id="galThumbs">
      ${currentGallery.images.map((src, i) => `<img data-src="${src}" data-backup="${FALLBACK_IMG}" class="${i === 0 ? "active" : ""}" onclick="setGallery(${i})" />`).join("")}
    </div>
    <p class="price" style="font-size:1.2rem; margin:12px 0 4px;">${Number(p.price).toLocaleString("ar-EG")} ج.م • <span style="color:var(--muted); font-size:0.86rem;">${p.category}</span></p>
    <p style="font-size:0.9rem; color:#334155; line-height:1.6;">${p.desc || ""}</p>
    ${feats ? `<strong>المميزات:</strong><ul class="features">${feats}</ul>` : ""}
    ${specsRows ? `<strong>المواصفات:</strong><table class="spec-table">${specsRows}</table>` : ""}
    <div style="display:flex; gap:8px; margin-top:14px; flex-wrap:wrap;">
      <button class="primary" style="flex:1; padding:12px;" onclick="addToCart(${p.id}); closeModal('detailModal');">أضف إلى السلة</button>
    </div>
  `;
  attachImageFallbacks(box);
  openModal("detailModal");
}
function setGallery(idx) {
  const imgs = currentGallery.images;
  currentGallery.idx = (idx + imgs.length) % imgs.length;
  const mainImg = document.getElementById("galMainImg");
  mainImg.src = imgs[currentGallery.idx];
  document.querySelectorAll("#galThumbs img").forEach((el, i) => el.classList.toggle("active", i === currentGallery.idx));
}
function moveGallery(delta) { setGallery(currentGallery.idx + delta); }

function addToCart(id) {
  const item = state.cart.find(i => i.id === id);
  if (item) item.qty += 1; else state.cart.push({ id, qty: 1 });
  saveState(Boolean(state.hasLocalEdits));
  updateCartBadge(true);
  toast("تمت الإضافة للسلة");
}
function changeQty(id, delta) {
  const idx = state.cart.findIndex(i => i.id === id);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveState(Boolean(state.hasLocalEdits));
  updateCartBadge(true);
  renderCart();
  renderCartSummary();
}
function updateCartBadge(animate = false) {
  const el = document.getElementById("cartCount");
  el.textContent = state.cart.reduce((s, i) => s + i.qty, 0);
  if (animate) { el.classList.remove("cart-pop"); void el.offsetWidth; el.classList.add("cart-pop"); }
}
function getSubtotal() {
  return state.cart.reduce((sum, item) => {
    const p = state.products.find(x => x.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);
}
function renderCart() {
  const box = document.getElementById("cartList");
  if (!state.cart.length) { box.innerHTML = `<p style="color:var(--muted);">السلة فارغة.</p>`; return; }
  box.innerHTML = state.cart.map(item => {
    const p = state.products.find(x => x.id === item.id);
    if (!p) return "";
    return `<div class="cart-row"><div><strong>${p.title}</strong><br><span style="color:var(--muted); font-size:0.78rem;">${(p.price * item.qty).toLocaleString("ar-EG")} ج.م</span></div><div class="qty-box"><button onclick="changeQty(${p.id}, -1)">-</button><span>${item.qty}</span><button onclick="changeQty(${p.id}, 1)">+</button></div></div>`;
  }).join("");
}
function renderCartSummary() {
  document.getElementById("cartSummary").innerHTML = `<span>إجمالي المنتجات</span><strong>${getSubtotal().toLocaleString("ar-EG")} ج.م</strong>`;
}
function checkoutWhatsApp() {
  if (!state.cart.length) return toast("أضف منتجاً أولاً");
  const name =