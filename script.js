let currentCategory = "all";
let searchQuery = "";
let onlyUnder50 = false;
let onlyDelivery = false;
let onlySaved = false;
let currentSpotlightShop = null;
let savedShopIds = loadSavedShops();

const cardPhotoIndex = {};
const modalGalleryState = {
  shop: null,
  images: [],
  index: 0,
  isRandom: false
};

const categoryBar = document.getElementById("categoryBar");
const shopGrid = document.getElementById("shopGrid");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const budget50Btn = document.getElementById("budget50Btn");
const deliveryOnlyBtn = document.getElementById("deliveryOnlyBtn");
const savedOnlyBtn = document.getElementById("savedOnlyBtn");
const savedFilterCount = document.getElementById("savedFilterCount");
const navSavedCount = document.getElementById("navSavedCount");
const resultCountText = document.getElementById("resultCountText");
const totalShopCount = document.getElementById("totalShopCount");
const resetAllBtn = document.getElementById("resetAllBtn");
const shopModal = document.getElementById("shopModal");
const modalBody = document.getElementById("modalBody");
const closeModalBtn = document.getElementById("closeModalBtn");
const confettiLayer = document.getElementById("confettiLayer");
const heroFloatObj = document.getElementById("heroFloatObj");
const scrollProgressBar = document.getElementById("scrollProgressBar");
const toastMsg = document.getElementById("toastMsg");

// =========================================================================
// 0. ระบบเซฟร้าน ❤️ (LocalStorage) + Toast แจ้งเตือน
// =========================================================================
function loadSavedShops() {
  try {
    const raw = localStorage.getItem("moouuan_saved_shops");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function persistSavedShops() {
  try {
    localStorage.setItem("moouuan_saved_shops", JSON.stringify(savedShopIds));
  } catch (e) {}
  updateSavedBadges();
}

function updateSavedBadges() {
  if (navSavedCount) navSavedCount.textContent = savedShopIds.length;
  if (savedFilterCount) savedFilterCount.textContent = savedShopIds.length;
}

let toastTimer = null;
function showToast(text) {
  if (!toastMsg) return;
  toastMsg.textContent = text;
  toastMsg.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastMsg.classList.remove("show"), 2300);
}

function toggleSaveShop(event, shopId) {
  if (event) event.stopPropagation();
  const shop = SHOPS.find(s => s.id === shopId);
  if (!shop) return;

  const exists = savedShopIds.includes(shopId);
  if (exists) {
    savedShopIds = savedShopIds.filter(id => id !== shopId);
    showToast(`นำ ${shop.name} ออกจากรายการเซฟแล้ว`);
  } else {
    savedShopIds.push(shopId);
    showToast(`❤️ เซฟ ${shop.name} ไว้ในลิสต์แล้ว!`);
  }
  persistSavedShops();

  // อัปเดตปุ่มหัวใจบนการ์ดและใน Modal ทันที
  document.querySelectorAll(`[data-heart-id="${shopId}"]`).forEach(btn => {
    const isNowSaved = savedShopIds.includes(shopId);
    btn.classList.toggle("saved", isNowSaved);
    btn.textContent = isNowSaved ? "❤️" : "🤍";
  });

  if (onlySaved) renderShops();
}

// =========================================================================
// 1. พื้นหลังคลื่นของเหลว 3D WebGL (สไตล์ Liquid Gloss)
// =========================================================================
function initHeroLiquid3D() {
  const canvas = document.getElementById("heroLiquidCanvas");
  if (!canvas) return;

  try {
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return;

    const vsSource = `
      attribute vec2 a_pos;
      void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
    `;

    const fsSource = `
      precision mediump float;
      uniform float u_time;
      uniform vec2 u_res;
      uniform vec2 u_mouse;

      float heightField(vec2 p, float t) {
        float h = 0.0;
        h += sin(p.x * 2.1 + t * 0.65 + cos(p.y * 1.7 - t * 0.45)) * 0.34;
        h += cos(p.y * 2.4 - t * 0.55 + sin(p.x * 2.0 + t * 0.38)) * 0.28;
        h += sin((p.x - p.y) * 1.8 + t * 0.5) * 0.18;

        vec2 m = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0) * 2.0;
        float d = length(p - m);
        h += exp(-d * d * 2.6) * 0.42 * cos(d * 5.0 - t * 2.6);
        return h;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        vec2 p = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0) * 2.0;

        float eps = 0.025;
        float h0 = heightField(p, u_time);
        float hx = heightField(p + vec2(eps, 0.0), u_time);
        float hy = heightField(p + vec2(0.0, eps), u_time);

        vec3 normal = normalize(vec3((h0 - hx) * 14.0, (h0 - hy) * 14.0, 1.0));
        vec3 lightDir = normalize(vec3(0.45, 0.65, 1.0));
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        vec3 halfVec = normalize(lightDir + viewDir);

        float diff = max(dot(normal, lightDir), 0.0);
        float spec = pow(max(dot(normal, halfVec), 0.0), 28.0);
        float rim = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.5);

        vec3 deepOrange = vec3(0.52, 0.13, 0.01);
        vec3 warmOrange = vec3(0.84, 0.29, 0.03);
        vec3 moltenGold = vec3(1.0, 0.80, 0.26);

        vec3 col = mix(deepOrange, warmOrange, diff * 0.9 + 0.15);
        col += moltenGold * spec * 0.38;
        col += vec3(0.95, 0.42, 0.12) * rim * 0.25;

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "u_time");
    const uRes = gl.getUniformLocation(prog, "u_res");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");

    let tmx = 0.5, tmy = 0.5, cmx = 0.5, cmy = 0.5;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener("resize", resize);

    document.addEventListener("mousemove", e => {
      tmx = e.clientX / window.innerWidth;
      tmy = 1.0 - (e.clientY / window.innerHeight);
    }, { passive: true });

    const start = performance.now();
    function loop(now) {
      if (window.scrollY < window.innerHeight * 1.4) {
        cmx += (tmx - cmx) * 0.06;
        cmy += (tmy - cmy) * 0.06;
        gl.uniform1f(uTime, (now - start) * 0.001);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uMouse, cmx, cmy);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  } catch (e) {}
}

// =========================================================================
// 2. ละอองดาวสีทอง & ไอน้ำอาหารขยับตามเมาส์ (สไตล์ Asme + Verdant)
// =========================================================================
function initGoldenSparks(canvasId, count = 42, interactiveTrail = true) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0, h = 0;
  function resize() {
    w = canvas.width = canvas.clientWidth;
    h = canvas.height = canvas.clientHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  const particles = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 1.2 + Math.random() * 2.8,
    vx: (Math.random() - 0.5) * 0.45,
    vy: -0.25 - Math.random() * 0.65,
    alpha: 0.25 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2
  }));

  const trail = [];
  if (interactiveTrail) {
    canvas.parentElement.addEventListener("mousemove", e => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      for (let i = 0; i < 2; i++) {
        trail.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          r: 1.5 + Math.random() * 2.5,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -0.6 - Math.random() * 1.1,
          life: 1
        });
      }
      if (trail.length > 55) trail.splice(0, trail.length - 55);
    }, { passive: true });
  }

  function tick() {
    const rect = canvas.getBoundingClientRect();
    // รันเฉพาะตอนที่โซนนั้นอยู่ในหน้าจอเพื่อความลื่น 60fps
    if (rect.bottom > -100 && rect.top < window.innerHeight + 100) {
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.phase += 0.03;
        p.x += p.vx + Math.sin(p.phase) * 0.22;
        p.y += p.vy;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        const twinkle = p.alpha * (0.65 + 0.35 * Math.sin(p.phase * 1.6));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 218, 96, ${twinkle.toFixed(3)})`;
        ctx.shadowColor = "rgba(255, 190, 50, 0.85)";
        ctx.shadowBlur = 10;
        ctx.fill();
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        const t = trail[i];
        t.x += t.vx;
        t.y += t.vy;
        t.life -= 0.035;
        if (t.life <= 0) {
          trail.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * t.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 234, 148, ${(t.life * 0.85).toFixed(3)})`;
        ctx.shadowBlur = 12;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// =========================================================================
// 3. ปุ่มลิฟต์เลื่อนโซนด้านขวา (▲ ▼) + Kinetic Echo Text Parallax
// =========================================================================
function initSectionElevator() {
  const sectionIds = ["top", "showcase3d", "manifesto", "directory", "social"];
  const dots = Array.from(document.querySelectorAll(".elev-dot"));
  const upBtn = document.getElementById("elevatorUp");
  const downBtn = document.getElementById("elevatorDown");
  const echoStack = document.getElementById("echoStack");
  let currentSecIdx = 0;

  function updateActiveSection() {
    const mid = window.innerHeight * 0.45;
    sectionIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= mid && rect.bottom >= mid) {
        currentSecIdx = idx;
      }
    });

    dots.forEach((d, idx) => d.classList.toggle("active", idx === currentSecIdx));

    // ขยับเงา Kinetic Echo Text ตามจังหวะ Scroll
    if (echoStack) {
      const r = echoStack.getBoundingClientRect();
      const ratio = Math.max(-1, Math.min(1, (r.top - window.innerHeight * 0.5) / window.innerHeight));
      const e1 = echoStack.querySelector(".echo-1");
      const e2 = echoStack.querySelector(".echo-2");
      if (e1) e1.style.transform = `translateY(${14 + ratio * 18}px)`;
      if (e2) e2.style.transform = `translateY(${28 + ratio * 34}px)`;
    }
  }

  function jumpToSection(idx) {
    const safe = Math.max(0, Math.min(sectionIds.length - 1, idx));
    const el = document.getElementById(sectionIds[safe]);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  if (upBtn) upBtn.addEventListener("click", () => jumpToSection(currentSecIdx - 1));
  if (downBtn) downBtn.addEventListener("click", () => jumpToSection(currentSecIdx + 1));

  window.addEventListener("scroll", () => requestAnimationFrame(updateActiveSection), { passive: true });
  updateActiveSection();
}

// =========================================================================
// 4. วงล้อการ์ดโค้ง 3D + เบลอหน้าชัดหลังเบลอ (สไตล์ Agrumea Farm)
// =========================================================================
function init3DArcShowcase() {
  const viewport = document.getElementById("arcViewport");
  const stage = document.getElementById("arcStage");
  const curvedSvg = document.getElementById("arcCurvedSvg");
  const prevBtn = document.getElementById("arcPrevBtn");
  const nextBtn = document.getElementById("arcNextBtn");
  const indexBadge = document.getElementById("arcIndexBadge");
  const activeName = document.getElementById("arcActiveName");

  if (!viewport || !stage || !SHOPS.length) return;

  const total = SHOPS.length;
  let currentPos = 0, targetPos = 0;
  let isDragging = false, startX = 0, startY = 0, dragOriginPos = 0, movedDist = 0;
  let touchDirectionLocked = null;

  stage.innerHTML = SHOPS.map((shop, i) => `
    <div class="arc-card" data-arc-index="${i}">
      <div class="arc-card-img-wrap">
        <img src="${getShopImages(shop)[0]}" alt="${shop.name} รวมร้านเด็ด มมส" loading="lazy"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        <div class="arc-card-fallback">${shop.emoji}</div>
        <span class="arc-card-price">${shop.priceText}</span>
      </div>
      <div class="arc-card-body">
        <div class="arc-card-zone">📍 ${shop.zone}</div>
        <div class="arc-card-title">${shop.name}</div>
        <button class="arc-discover-pill" data-open-shop="${shop.id}">✦ ดู 3 รูป & พิกัดร้าน</button>
      </div>
    </div>
  `).join("");

  const cards = Array.from(stage.querySelectorAll(".arc-card"));

  cards.forEach((card, i) => {
    card.addEventListener("click", e => {
      if (movedDist > 10) return;
      const openBtn = e.target.closest("[data-open-shop]");
      if (openBtn) {
        e.stopPropagation();
        openShopModal(Number(openBtn.dataset.openShop), false, 0);
        return;
      }
      let diff = ((i - Math.round(targetPos)) % total + total) % total;
      if (diff > total / 2) diff -= total;
      if (diff === 0) openShopModal(SHOPS[i].id, false, 0);
      else targetPos = Math.round(targetPos) + diff;
    });
  });

  prevBtn.addEventListener("click", () => { targetPos = Math.round(targetPos) - 1; });
  nextBtn.addEventListener("click", () => { targetPos = Math.round(targetPos) + 1; });

  viewport.addEventListener("mousedown", e => {
    isDragging = true; startX = e.clientX; dragOriginPos = targetPos; movedDist = 0;
  });

  window.addEventListener("mousemove", e => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    movedDist = Math.abs(dx);
    targetPos = dragOriginPos - (dx / (window.innerWidth < 768 ? 190 : 250));
  });

  window.addEventListener("mouseup", () => {
    if (!isDragging) return;
    isDragging = false;
    targetPos = Math.round(targetPos);
  });

  viewport.addEventListener("touchstart", e => {
    isDragging = true;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    dragOriginPos = targetPos;
    movedDist = 0;
    touchDirectionLocked = null;
  }, { passive: true });

  viewport.addEventListener("touchmove", e => {
    if (!isDragging) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (!touchDirectionLocked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      touchDirectionLocked = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    }
    if (touchDirectionLocked === "horizontal") {
      e.preventDefault();
      movedDist = Math.abs(dx);
      targetPos = dragOriginPos - (dx / 195);
    }
  }, { passive: false });

  viewport.addEventListener("touchend", () => {
    if (!isDragging) return;
    isDragging = false;
    if (touchDirectionLocked === "horizontal") targetPos = Math.round(targetPos);
    touchDirectionLocked = null;
  });

  let lastActiveIdx = -1;
  function animateArc() {
    currentPos += (targetPos - currentPos) * 0.11;
    const spacing = window.innerWidth < 768 ? 205 : 272;
    const activeIdx = ((Math.round(currentPos) % total) + total) % total;

    if (activeIdx !== lastActiveIdx) {
      lastActiveIdx = activeIdx;
      const activeShop = SHOPS[activeIdx];
      indexBadge.textContent = `${String(activeIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
      activeName.textContent = `${activeShop.emoji} ${activeShop.name} • ${activeShop.priceText}`;
    }

    if (curvedSvg) curvedSvg.style.transform = `rotate(${-currentPos * 20}deg)`;

    cards.forEach((card, i) => {
      let diff = ((i - currentPos) % total + total) % total;
      if (diff > total / 2) diff -= total;
      const absDiff = Math.abs(diff);

      if (absDiff > 3.1) {
        card.style.opacity = "0";
        card.style.pointerEvents = "none";
        return;
      }

      const tx = diff * spacing;
      const ty = Math.pow(absDiff, 1.8) * 46;
      const tz = -absDiff * 145;
      const rotY = diff * -20;
      const rotZ = diff * 9;
      const scale = Math.max(0.68, 1.05 - absDiff * 0.15);
      const blur = absDiff < 0.3 ? 0 : Math.min(4.2, (absDiff - 0.25) * 2.1);
      const opacity = Math.max(0, 1 - absDiff * 0.26);

      card.style.opacity = opacity.toFixed(3);
      card.style.pointerEvents = "auto";
      card.style.zIndex = String(Math.round(50 - absDiff * 10));
      card.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
      card.style.transform = `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`;
      card.classList.toggle("is-center", absDiff < 0.35);
    });

    requestAnimationFrame(animateArc);
  }
  requestAnimationFrame(animateArc);
}

// =========================================================================
// 5. เอียง 3D + แสงสะท้อน Glossy บนการ์ด
// =========================================================================
function bind3DTiltElements(elements, maxDeg = 6) {
  if (window.matchMedia("(pointer: coarse)").matches) return;

  elements.forEach(el => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = "true";

    let glare = el.querySelector(".card-glare");
    if (!glare) {
      glare = document.createElement("div");
      glare.className = "card-glare";
      el.appendChild(glare);
    }

    el.addEventListener("mousemove", e => {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = ((y - rect.height / 2) / (rect.height / 2)) * -maxDeg;
      const ry = ((x - rect.width / 2) / (rect.width / 2)) * maxDeg;
      el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;

      glare.style.opacity = "1";
      glare.style.background = `radial-gradient(circle at ${(x / rect.width) * 100}% ${(y / rect.height) * 100}%, rgba(255,255,255,0.36), transparent 58%)`;
    });

    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
      glare.style.opacity = "0";
    });
  });
}

// =========================================================================
// 6. แกลเลอรี 3 รูปต่อร้าน + Lightbox เต็มจอ
// =========================================================================
function getShopImages(shop) {
  if (Array.isArray(shop.images) && shop.images.length > 0) return shop.images.slice(0, 3);
  const base = shop.image;
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx === -1) return [base, `${base}-2`, `${base}-3`];
  const prefix = base.slice(0, dotIdx);
  const ext = base.slice(dotIdx);
  return [base, `${prefix}-2${ext}`, `${prefix}-3${ext}`];
}

function ensureLightbox() {
  let lb = document.getElementById("photoLightbox");
  if (lb) return lb;

  lb = document.createElement("div");
  lb.id = "photoLightbox";
  lb.className = "lightbox-backdrop";
  lb.setAttribute("aria-hidden", "true");
  lb.innerHTML = `
    <div class="lightbox-topbar">
      <div class="lightbox-caption" id="lightboxCaption"></div>
      <button class="lightbox-close" id="lightboxCloseBtn" aria-label="ปิดรูปเต็มจอ">✕</button>
    </div>
    <button class="gallery-arrow prev" id="lightboxPrevBtn" aria-label="รูปก่อนหน้า">‹</button>
    <div class="lightbox-stage">
      <img id="lightboxImg" src="" alt="">
      <div class="lightbox-fallback" id="lightboxFallback">
        <span id="lightboxEmoji">🍜</span>
        <strong id="lightboxFallbackTitle"></strong>
        <small id="lightboxFallbackPath"></small>
      </div>
    </div>
    <button class="gallery-arrow next" id="lightboxNextBtn" aria-label="รูปถัดไป">›</button>
    <div class="lightbox-hint">คลิกที่รูปเพื่อซูมเข้า–ออก • ใช้ลูกศร ← → เพื่อเปลี่ยนรูป</div>
  `;
  document.body.appendChild(lb);

  const lbImg = lb.querySelector("#lightboxImg");
  lbImg.addEventListener("click", e => { e.stopPropagation(); lbImg.classList.toggle("zoomed"); });
  lb.querySelector("#lightboxCloseBtn").addEventListener("click", closeLightbox);
  lb.querySelector("#lightboxPrevBtn").addEventListener("click", e => { e.stopPropagation(); stepGallery(-1); });
  lb.querySelector("#lightboxNextBtn").addEventListener("click", e => { e.stopPropagation(); stepGallery(1); });
  lb.addEventListener("click", e => { if (e.target === lb) closeLightbox(); });
  return lb;
}

function syncLightboxView() {
  const lb = document.getElementById("photoLightbox");
  if (!lb || !modalGalleryState.shop) return;
  const { shop, images, index } = modalGalleryState;
  const src = images[index];
  const img = lb.querySelector("#lightboxImg");
  const fb = lb.querySelector("#lightboxFallback");

  lb.querySelector("#lightboxCaption").textContent = `${shop.name} • รูปที่ ${index + 1} / ${images.length}`;
  lb.querySelector("#lightboxEmoji").textContent = shop.emoji;
  lb.querySelector("#lightboxFallbackTitle").textContent = `${shop.name} (รูปที่ ${index + 1})`;
  lb.querySelector("#lightboxFallbackPath").textContent = `วางไฟล์รูปที่ ${src}`;

  img.classList.remove("zoomed");
  fb.style.display = "none";
  img.style.display = "block";
  img.onload = () => { fb.style.display = "none"; img.style.display = "block"; };
  img.onerror = () => { img.style.display = "none"; fb.style.display = "flex"; };
  img.src = src;
  img.alt = `${shop.name} รูปที่ ${index + 1}`;
}

function openLightbox() {
  const lb = ensureLightbox();
  syncLightboxView();
  lb.classList.add("open");
  lb.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  const lb = document.getElementById("photoLightbox");
  if (!lb) return;
  lb.classList.remove("open");
  lb.setAttribute("aria-hidden", "true");
}

// =========================================================================
// 7. การ์ด Hero 3D + Scroll Progress
// =========================================================================
let mouseTiltX = 0, mouseTiltY = 0;

function updateHeroFloat() {
  if (scrollProgressBar) {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
    scrollProgressBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }
  if (!heroFloatObj) return;
  const progress = Math.min(window.scrollY / 600, 1);
  const rotateZ = -3 + progress * 11;
  const translateY = progress * 34;
  const scale = 1 - progress * 0.05;
  heroFloatObj.style.transform =
    `translateY(${translateY}px) rotateZ(${rotateZ}deg) rotateX(${mouseTiltX}deg) rotateY(${mouseTiltY}deg) scale(${scale})`;
}

window.addEventListener("scroll", () => requestAnimationFrame(updateHeroFloat), { passive: true });

document.addEventListener("mousemove", e => {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  const nx = (e.clientX / window.innerWidth) - 0.5;
  const ny = (e.clientY / window.innerHeight) - 0.5;
  mouseTiltY = nx * 18;
  mouseTiltX = ny * -14;

  if (heroFloatObj) {
    const glare = heroFloatObj.querySelector(".card-glare");
    if (glare) {
      glare.style.opacity = "0.75";
      glare.style.background = `radial-gradient(circle at ${(nx + 0.5) * 100}% ${(ny + 0.5) * 100}%, rgba(255,255,255,0.45), transparent 58%)`;
    }
  }
  requestAnimationFrame(updateHeroFloat);
}, { passive: true });

// ===== Scroll Reveal =====
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal-up").forEach(el => observer.observe(el));

// ===== ร้านแนะนำโซนชมพู =====
function setSpotlightShop(shop) {
  currentSpotlightShop = shop;
  const img = document.getElementById("spotlightImg");
  const emojiBox = document.getElementById("spotlightEmoji");
  const title = document.getElementById("spotlightTitle");
  const meta = document.getElementById("spotlightMeta");
  if (!img || !title) return;
  emojiBox.textContent = shop.emoji;
  emojiBox.style.display = "none";
  img.style.display = "block";
  img.src = getShopImages(shop)[0];
  title.textContent = shop.name;
  meta.textContent = `💰 ${shop.priceText} • 📍 ${shop.zone}`;
}

function randomizeSpotlight() {
  if (!SHOPS.length) return;
  let next = SHOPS[Math.floor(Math.random() * SHOPS.length)];
  if (currentSpotlightShop && SHOPS.length > 1) {
    while (next.id === currentSpotlightShop.id) next = SHOPS[Math.floor(Math.random() * SHOPS.length)];
  }
  setSpotlightShop(next);
}

// ===== Helper & Confetti =====
function getCategoryLabel(catId) {
  const found = CATEGORIES.find(c => c.id === catId);
  return found ? `${found.icon} ${found.label}` : catId;
}

function spawnFoodConfetti() {
  const icons = ["🍜", "🥩", "🍕", "🐷", "🔥", "🍳", "✨"];
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  for (let i = 0; i < 18; i++) {
    const el = document.createElement("span");
    el.className = "confetti-piece";
    el.textContent = icons[Math.floor(Math.random() * icons.length)];
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.4;
    const dist = 110 + Math.random() * 190;
    el.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--ty", `${Math.sin(angle) * dist - 40}px`);
    el.style.setProperty("--rot", `${(Math.random() - 0.5) * 320}deg`);
    confettiLayer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }
}

// ===== สลับ 3 รูปบนการ์ด =====
function updateCardPhoto(shopId, newIndex) {
  const shop = SHOPS.find(s => s.id === shopId);
  const card = document.querySelector(`[data-shop-card="${shopId}"]`);
  if (!shop || !card) return;

  const images = getShopImages(shop);
  const safeIdx = ((newIndex % images.length) + images.length) % images.length;
  cardPhotoIndex[shopId] = safeIdx;

  const src = images[safeIdx];
  const img = card.querySelector(".card-main-img");
  const placeholder = card.querySelector(".img-placeholder");
  const pathHint = card.querySelector(".placeholder-path");
  const countPill = card.querySelector(".photo-count-pill");
  const dots = card.querySelectorAll(".card-dot");

  if (pathHint) pathHint.textContent = `รูปที่ ${safeIdx + 1}: ${src}`;
  if (countPill) countPill.textContent = `📸 ${safeIdx + 1}/${images.length}`;
  dots.forEach((d, idx) => d.classList.toggle("active", idx === safeIdx));

  placeholder.style.display = "none";
  img.style.display = "block";
  img.classList.remove("card-img-fade");
  void img.offsetWidth;
  img.classList.add("card-img-fade");
  img.src = src;
}

function stepCardPhoto(event, shopId, dir) { event.stopPropagation(); updateCardPhoto(shopId, (cardPhotoIndex[shopId] || 0) + dir); }
function setCardPhoto(event, shopId, idx) { event.stopPropagation(); updateCardPhoto(shopId, idx); }

// ===== หมวดหมู่ & กรองร้าน =====
function renderCategories() {
  categoryBar.innerHTML = CATEGORIES.map(cat => {
    const count = cat.id === "all" ? SHOPS.length : SHOPS.filter(s => s.categories.includes(cat.id)).length;
    const isActive = currentCategory === cat.id ? "active" : "";
    return `
      <button class="cat-btn ${isActive}" data-cat="${cat.id}" role="tab" aria-selected="${currentCategory === cat.id}">
        <span>${cat.icon} ${cat.label}</span>
        <span class="cat-count">${count}</span>
      </button>
    `;
  }).join("");

  document.querySelectorAll(".cat-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      currentCategory = btn.dataset.cat;
      renderCategories();
      renderShops();
    });
  });
}

function getFilteredShops() {
  return SHOPS.filter(shop => {
    const matchCategory = currentCategory === "all" || shop.categories.includes(currentCategory);
    const matchBudget = !onlyUnder50 || shop.minPrice <= 50;
    const matchDelivery = !onlyDelivery || shop.isDelivery;
    const matchSaved = !onlySaved || savedShopIds.includes(shop.id);

    const q = searchQuery.trim().toLowerCase();
    const matchSearch = !q ||
      shop.name.toLowerCase().includes(q) ||
      shop.description.toLowerCase().includes(q) ||
      shop.zone.toLowerCase().includes(q) ||
      shop.highlight.toLowerCase().includes(q);

    return matchCategory && matchBudget && matchDelivery && matchSaved && matchSearch;
  });
}

function renderShops() {
  const list = getFilteredShops();
  totalShopCount.textContent = String(SHOPS.length).padStart(2, "0");document.querySelectorAll(".auto-shop-count").forEach(el => {
  el.textContent = SHOPS.length;
});

  const hasFilter = currentCategory !== "all" || searchQuery.trim() !== "" || onlyUnder50 || onlyDelivery || onlySaved;
  resetAllBtn.style.display = hasFilter ? "inline-block" : "none";
  resultCountText.textContent = `แสดงทั้งหมด ${list.length} ร้าน จาก ${SHOPS.length} ร้านเด็ด มมส.`;

  if (list.length === 0) {
    shopGrid.innerHTML = `
      <div class="empty-state">
        <span>${onlySaved ? "🤍" : "🐷🔍"}</span>
        <h3>${onlySaved ? "ยังไม่มีร้านที่คุณกดเซฟไว้" : "ไม่พบร้านที่ตรงกับเงื่อนไขนี้"}</h3>
        <p>${onlySaved ? "ลองกดรูปหัวใจบนการ์ดร้านที่อยากกิน เพื่อเก็บไว้ดูทีหลังได้เลยครับ!" : "ลองกดล้างตัวกรอง หรือเปลี่ยนคำค้นหาดูนะครับ"}</p>
      </div>
    `;
    return;
  }

  shopGrid.innerHTML = list.map((shop, idx) => {
    const images = getShopImages(shop);
    const isSaved = savedShopIds.includes(shop.id);
    cardPhotoIndex[shop.id] = 0;

    return `
      <article class="shop-card" data-shop-card="${shop.id}" style="animation-delay: ${Math.min(idx * 35, 300)}ms">
        <div class="card-media" onclick="openShopModal(${shop.id}, false, cardPhotoIndex[${shop.id}] || 0)">
          <img class="card-main-img" src="${images[0]}" alt="${shop.name} รวมร้านเด็ด มมส งบเด็กหอ" loading="lazy"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div class="img-placeholder" style="display:none;">
            <span>${shop.emoji}</span>
            <strong>${shop.name}</strong>
            <small class="placeholder-path">รูปที่ 1: ${images[0]}</small>
          </div>

          <button class="card-heart-btn ${isSaved ? "saved" : ""}" data-heart-id="${shop.id}"
            onclick="toggleSaveShop(event, ${shop.id})" title="เซฟร้านนี้ไว้กินทีหลัง" aria-label="เซฟร้าน">
            ${isSaved ? "❤️" : "🤍"}
          </button>

          <button class="card-nav-btn prev" onclick="stepCardPhoto(event, ${shop.id}, -1)" aria-label="รูปก่อนหน้า">‹</button>
          <button class="card-nav-btn next" onclick="stepCardPhoto(event, ${shop.id}, 1)" aria-label="รูปถัดไป">›</button>

          <div class="card-dots">
            ${images.map((_, i) => `
              <button class="card-dot ${i === 0 ? "active" : ""}" onclick="setCardPhoto(event, ${shop.id}, ${i})" aria-label="ดูรูปที่ ${i + 1}"></button>
            `).join("")}
          </div>

          <span class="photo-count-pill">📸 1/${images.length}</span>
          ${shop.isDelivery ? `<span class="delivery-badge">🛵 สั่งกินที่หอ</span>` : ""}
          <span class="price-badge">${shop.priceText}</span>
        </div>

        <div class="card-body">
          <div class="card-top-row">
            <span class="shop-num">${String(shop.id).padStart(2, "0")}</span>
            <div class="card-tags">
              ${shop.categories.slice(0, 2).map(c => `<span class="tag">${getCategoryLabel(c)}</span>`).join("")}
            </div>
          </div>
          <h3 class="card-title">${shop.name}</h3>
          <div class="card-zone">📍 ${shop.zone} • ${shop.highlight}</div>
          <p class="card-desc">${shop.description}</p>
          <div class="card-actions">
            <a href="${shop.link}" target="_blank" rel="noopener" class="btn-card-map">${shop.linkLabel}</a>
            <button class="btn-card-detail" onclick="openShopModal(${shop.id}, false, cardPhotoIndex[${shop.id}] || 0)">ดู 3 รูป</button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  bind3DTiltElements(document.querySelectorAll(".shop-card"), 5);
}

// ===== Modal แกลเลอรี 3 รูป =====
function updateModalGalleryImage(newIndex, direction = 0) {
  const { shop, images } = modalGalleryState;
  if (!shop) return;
  const safeIdx = ((newIndex % images.length) + images.length) % images.length;
  modalGalleryState.index = safeIdx;
  const src = images[safeIdx];

  const mainImg = document.getElementById("modalMainImg");
  const fallback = document.getElementById("modalStageFallback");
  const fbText = document.getElementById("modalFallbackPath");
  const counter = document.getElementById("modalGalleryCounter");
  if (!mainImg) return;

  if (counter) counter.textContent = `📸 ${safeIdx + 1} / ${images.length}`;
  if (fbText) fbText.textContent = `วางไฟล์รูปที่ ${safeIdx + 1}: ${src}`;

  fallback.style.display = "none";
  mainImg.style.display = "block";
  mainImg.classList.remove("slide-from-right", "slide-from-left");
  void mainImg.offsetWidth;
  if (direction > 0) mainImg.classList.add("slide-from-right");
  else if (direction < 0) mainImg.classList.add("slide-from-left");

  mainImg.onload = () => { fallback.style.display = "none"; mainImg.style.display = "block"; };
  mainImg.onerror = () => { mainImg.style.display = "none"; fallback.style.display = "flex"; };
  mainImg.src = src;
  mainImg.alt = `${shop.name} รูปที่ ${safeIdx + 1}`;

  document.querySelectorAll(".thumb-btn").forEach((btn, idx) => btn.classList.toggle("active", idx === safeIdx));

  const lb = document.getElementById("photoLightbox");
  if (lb && lb.classList.contains("open")) syncLightboxView();
}

function stepGallery(dir) { updateModalGalleryImage(modalGalleryState.index + dir, dir); }
function selectGalleryImage(idx) { updateModalGalleryImage(idx, idx >= modalGalleryState.index ? 1 : -1); }

function openShopModal(shopId, isRandom = false, startIndex = 0) {
  const shop = SHOPS.find(s => s.id === shopId);
  if (!shop) return;

  const images = getShopImages(shop);
  const isSaved = savedShopIds.includes(shop.id);
  modalGalleryState.shop = shop;
  modalGalleryState.images = images;
  modalGalleryState.index = startIndex;
  modalGalleryState.isRandom = isRandom;

  modalBody.innerHTML = `
    <div class="modal-gallery">
      <div class="modal-stage" id="modalStage" onclick="openLightbox()">
        <img id="modalMainImg" src="${images[startIndex]}" alt="${shop.name}">
        <div class="modal-stage-fallback" id="modalStageFallback">
          <span>${shop.emoji}</span>
          <strong>${shop.name}</strong>
          <small id="modalFallbackPath">วางไฟล์รูปที่ ${startIndex + 1}: ${images[startIndex]}</small>
        </div>
        <span class="gallery-counter" id="modalGalleryCounter">📸 ${startIndex + 1} / ${images.length}</span>
        <button class="gallery-arrow prev" onclick="event.stopPropagation(); stepGallery(-1)" aria-label="รูปก่อนหน้า">‹</button>
        <button class="gallery-arrow next" onclick="event.stopPropagation(); stepGallery(1)" aria-label="รูปถัดไป">›</button>
        <button class="gallery-zoom-btn" onclick="event.stopPropagation(); openLightbox()">🔍 ขยายเต็มจอ</button>
      </div>

      <div class="modal-thumbs">
        ${images.map((src, i) => `
          <button class="thumb-btn ${i === startIndex ? "active" : ""}" onclick="selectGalleryImage(${i})" aria-label="เลือกรูปที่ ${i + 1}">
            <img src="${src}" alt="${shop.name} รูปย่อ ${i + 1}"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <span class="thumb-fallback">รูปที่ ${i + 1}</span>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="modal-content">
      <span class="modal-kicker">${isRandom ? "🎲 วันนี้หมูอ้วนสุ่มให้กินร้านนี้!" : "★ รีวิวจากแก๊งหมูอ้วนพากิน มมส"}</span>
      <h3>${shop.emoji} ${shop.name}</h3>
      <div class="modal-meta">💰 ${shop.priceText} • 📍 ${shop.zone}</div>
      <p class="modal-desc">${shop.description}</p>
      <div class="modal-actions">
        <a href="${shop.link}" target="_blank" rel="noopener" class="btn-card-map" style="padding:12px;">${shop.linkLabel}</a>
        <button class="btn-card-detail" style="padding:12px; flex:0 0 auto; min-width:54px;" data-heart-id="${shop.id}"
          onclick="toggleSaveShop(event, ${shop.id})" title="เซฟร้านนี้">
          ${isSaved ? "❤️" : "🤍"}
        </button>
        ${isRandom ? `<button class="btn-card-detail" style="padding:12px;" onclick="pickRandomShop()">🎲 สุ่มใหม่</button>` : ""}
      </div>
    </div>
  `;

  const stage = document.getElementById("modalStage");
  let touchStartX = 0;
  stage.addEventListener("touchstart", e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", e => {
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) stepGallery(diff < 0 ? 1 : -1);
  }, { passive: true });

  updateModalGalleryImage(startIndex, 0);
  shopModal.classList.add("open");
  shopModal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  closeLightbox();
  shopModal.classList.remove("open");
  shopModal.setAttribute("aria-hidden", "true");
}

function pickRandomShop() {
  const pool = getFilteredShops();
  const source = pool.length > 0 ? pool : SHOPS;
  const randomShop = source[Math.floor(Math.random() * source.length)];
  spawnFoodConfetti();
  openShopModal(randomShop.id, true, 0);
}

// ===== Events =====
searchInput.addEventListener("input", e => {
  searchQuery = e.target.value;
  clearSearchBtn.style.display = searchQuery ? "block" : "none";
  renderShops();
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  searchQuery = "";
  clearSearchBtn.style.display = "none";
  renderShops();
});

budget50Btn.addEventListener("click", () => {
  onlyUnder50 = !onlyUnder50;
  budget50Btn.classList.toggle("active", onlyUnder50);
  renderShops();
});

deliveryOnlyBtn.addEventListener("click", () => {
  onlyDelivery = !onlyDelivery;
  deliveryOnlyBtn.classList.toggle("active", onlyDelivery);
  renderShops();
});

savedOnlyBtn.addEventListener("click", () => {
  onlySaved = !onlySaved;
  savedOnlyBtn.classList.toggle("active", onlySaved);
  renderShops();
});

document.getElementById("navSavedBtn").addEventListener("click", () => {
  onlySaved = true;
  savedOnlyBtn.classList.add("active");
  renderShops();
  document.getElementById("directory").scrollIntoView({ behavior: "smooth" });
});

resetAllBtn.addEventListener("click", () => {
  currentCategory = "all";
  searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.style.display = "none";
  onlyUnder50 = false;
  onlyDelivery = false;
  onlySaved = false;
  budget50Btn.classList.remove("active");
  deliveryOnlyBtn.classList.remove("active");
  savedOnlyBtn.classList.remove("active");
  renderCategories();
  renderShops();
});

document.getElementById("shareSiteBtn").addEventListener("click", async () => {
  const shareUrl = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({
        title: "หมูอ้วนพากิน มมส — รวมร้านเด็ด มมส งบเด็กหอ",
        text: "รวมร้านเด็ดรอบ มมส. ขามเรียง ท่าขอนยาง งบเด็กหอ กดสุ่มเมนูได้ด้วย!",
        url: shareUrl
      });
    } else {
      await navigator.clipboard.writeText(shareUrl);
      showToast("📋 ก๊อปลิงก์เรียบร้อย! ส่งให้เพื่อนในแชทได้เลย");
    }
  } catch (e) {
    showToast("📋 ก๊อปลิงก์จากแถบด้านบนแชร์ให้เพื่อนได้เลยครับ!");
  }
});

document.getElementById("heroRandomBtn").addEventListener("click", pickRandomShop);
document.getElementById("navRandomBtn").addEventListener("click", pickRandomShop);
document.getElementById("spotlightNextBtn").addEventListener("click", randomizeSpotlight);
document.getElementById("spotlightOpenBtn").addEventListener("click", () => {
  if (currentSpotlightShop) openShopModal(currentSpotlightShop.id, false, 0);
});

closeModalBtn.addEventListener("click", closeModal);
shopModal.addEventListener("click", e => { if (e.target === shopModal) closeModal(); });

document.addEventListener("keydown", e => {
  const lb = document.getElementById("photoLightbox");
  const isLbOpen = lb && lb.classList.contains("open");
  const isModalOpen = shopModal.classList.contains("open");
  if (e.key === "Escape") {
    if (isLbOpen) closeLightbox();
    else if (isModalOpen) closeModal();
  } else if (isLbOpen || isModalOpen) {
    if (e.key === "ArrowRight") stepGallery(1);
    if (e.key === "ArrowLeft") stepGallery(-1);
  }
});

// ===== เริ่มทำงานทั้งหมด =====
updateSavedBadges();
initHeroLiquid3D();
initGoldenSparks("heroSparkCanvas", 38, true);
initGoldenSparks("socialSparkCanvas", 52, true);
initSectionElevator();
renderCategories();
renderShops();
init3DArcShowcase();
randomizeSpotlight();
updateHeroFloat();
bind3DTiltElements(document.querySelectorAll(".tilt-3d"), 8);