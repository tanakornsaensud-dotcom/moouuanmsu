(function () {
  const introEl = document.getElementById("cinematicIntro");
  const canvas = document.getElementById("introWebGLCanvas");
  const video = document.getElementById("introVideo");
  const enterSiteBtn = document.getElementById("introEnterSiteBtn");
  const goMenuBtn = document.getElementById("introGoMenuBtn");
  const skipBtn = document.getElementById("introSkipBtn");
  const soundBtn = document.getElementById("introSoundBtn");
  const tlSteps = Array.from(document.querySelectorAll(".tl-step"));

  if (!introEl) return;

  let introActive = true;
  let videoLoaded = false;

  // ล็อกการเลื่อนหน้าเว็บหลักระหว่างโชว์ Intro
  document.body.classList.add("intro-locked");

  // ===== 1. เช็กว่ามีไฟล์คลิปจริง images/intro.mp4 หรือไม่ =====
  if (video) {
    video.addEventListener("loadeddata", () => {
      videoLoaded = true;
      introEl.classList.add("has-video");
      if (soundBtn) soundBtn.style.display = "inline-flex";
      video.play().catch(() => {});
    });

    if (soundBtn) {
      soundBtn.addEventListener("click", () => {
        video.muted = !video.muted;
        soundBtn.textContent = video.muted ? "🔇 เปิดเสียง" : "🔊 ปิดเสียง";
      });
    }
  }

  // ===== 2. เอนจิน WebGL 3D Ferrofluid Morph (ของเหลวเงาเมทัลลิกแปลงร่าง 3 ระยะ) =====
  function initFerrofluidWebGL() {
    if (!canvas) return;
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return;

    const vsSource = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif

      uniform float u_time;
      uniform vec2 u_res;
      uniform vec2 u_mouse;

      mat2 rot(float a) {
        float s = sin(a), c = cos(a);
        return mat2(c, -s, s, c);
      }

      float smin(float a, float b, float k) {
        float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
        return mix(b, a, h) - k * h * (1.0 - h);
      }

      float sdTorus(vec3 p, vec2 t) {
        vec2 q = vec2(length(p.xz) - t.x, p.y);
        return length(q) - t.y;
      }

      float map(vec3 p) {
        vec3 q = p;
        q.xz *= rot(u_time * 0.45 + (u_mouse.x - 0.5) * 1.5);
        q.xy *= rot(sin(u_time * 0.35) * 0.22 + (u_mouse.y - 0.5) * 0.9);

        // วนลูป 3 ระยะ: 0 = ของเหลวพริ้ว, 1 = หนาม Ferrofluid, 2 = วงแหวนโครเมียม 3D
        float cycle = mod(u_time * 0.25, 3.0);
        float wSpike = smoothstep(0.55, 1.0, cycle) * (1.0 - smoothstep(1.55, 2.0, cycle));
        float wRing  = smoothstep(1.55, 2.0, cycle) * (1.0 - smoothstep(2.55, 3.0, cycle));

        // ระยะ 1: หยดของเหลวเมทัลลิกเคลื่อนไหว
        float wave = sin(q.x * 3.1 + u_time * 1.7) * cos(q.y * 2.9 - u_time * 1.3) * sin(q.z * 3.1 + u_time);
        float dBlob = length(q) - 0.94 - wave * 0.16;

        // ระยะ 2: หนาม Ferrofluid พุ่งรอบทิศทาง
        vec3 sp = normalize(q + 0.0001);
        float spikeRaw = sin(sp.x * 10.5 + u_time * 1.2) * sin(sp.y * 10.5 - u_time * 0.9) * sin(sp.z * 10.5 + u_time * 0.8);
        float spikes = pow(max(0.0, spikeRaw), 1.8) * 0.62;
        float dSpike = length(q) - 0.84 - spikes;

        // ระยะ 3: วงแหวนโครเมียม + แกนกลางหลอมรวม
        vec3 rq = q;
        rq.yz *= rot(0.92);
        float torus = sdTorus(rq, vec2(0.90, 0.24 + sin(u_time * 2.2 + rq.x * 3.5) * 0.03));
        float core = length(q) - 0.46;
        float dRing = smin(torus, core, 0.28);

        float d = mix(dBlob, dSpike, wSpike);
        d = mix(d, dRing, wRing);
        return d * 0.72;
      }

      vec3 calcNormal(vec3 p) {
        vec2 e = vec2(0.004, -0.004);
        return normalize(
          e.xyy * map(p + e.xyy) +
          e.yyx * map(p + e.yyx) +
          e.yxy * map(p + e.yxy) +
          e.xxx * map(p + e.xxx)
        );
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res.xy) / min(u_res.x, u_res.y);

        // จัดตำแหน่งงาน 3D ให้อยู่ฝั่งขวาบนคอม และอยู่ด้านบนบนมือถือ
        vec2 shift = (u_res.x > u_res.y) ? vec2(0.28, -0.02) : vec2(0.0, 0.24);
        vec2 p2 = uv - shift;

        // พื้นหลังสตูดิโอสีครีมอุ่น + เงาตกกระทบนุ่มๆ ใต้ชิ้นงาน 3D
        float bgGrad = length(p2 * vec2(0.85, 1.1));
        vec3 studioBg = mix(vec3(0.97, 0.95, 0.92), vec3(0.87, 0.82, 0.74), clamp(bgGrad * 0.9, 0.0, 1.0));
        vec2 shadowPos = p2 - vec2(0.0, -0.44);
        float floorShadow = exp(-length(shadowPos * vec2(1.4, 5.2)) * 3.6);
        studioBg -= vec3(0.16, 0.14, 0.12) * floorShadow * 0.75;

        // วงแหวนแสงพื้นสตูดิโอบางๆ
        float floorRing = smoothstep(0.012, 0.0, abs(length(shadowPos * vec2(1.0, 4.0)) - 0.52));
        studioBg = mix(studioBg, vec3(0.78, 0.26, 0.03), floorRing * 0.25);

        vec3 ro = vec3(0.0, 0.08, 3.25);
        vec3 rd = normalize(vec3(p2, -1.65));

        float t = 0.0;
        bool hit = false;
        for (int i = 0; i < 48; i++) {
          vec3 pos = ro + rd * t;
          float d = map(pos);
          if (d < 0.003) {
            hit = true;
            break;
          }
          t += d;
          if (t > 6.0) break;
        }

        vec3 col = studioBg;
        if (hit) {
          vec3 pos = ro + rd * t;
          vec3 n = calcNormal(pos);
          vec3 v = -rd;
          vec3 ref = reflect(rd, n);

          // แสงสตูดิโอแบบโครเมียมดำเงา + ขอบแสงสีส้มทองของแบรนด์
          vec3 keyDir = normalize(vec3(-0.6, 0.85, 0.7));
          vec3 fillDir = normalize(vec3(0.85, 0.25, 0.45));

          float keySpec = pow(max(dot(n, normalize(keyDir + v)), 0.0), 72.0);
          float softSpec = pow(max(dot(n, normalize(keyDir + v)), 0.0), 14.0);
          float fillSpec = pow(max(dot(n, normalize(fillDir + v)), 0.0), 28.0);
          float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.2);

          // แถบแสงสะท้อนไฟสตูดิโอบนพื้นผิวโครเมียม
          float studioStrip = smoothstep(0.55, 0.92, ref.y) * 0.65 + smoothstep(0.75, 0.98, abs(ref.x)) * 0.25;

          vec3 baseObsidian = vec3(0.05, 0.025, 0.02);
          col = baseObsidian;
          col += vec3(0.98, 0.96, 0.92) * (keySpec * 1.35 + softSpec * 0.16 + studioStrip * 0.55);
          col += vec3(1.0, 0.48, 0.10) * (fillSpec * 0.65 + fresnel * 0.82);
          col += vec3(1.0, 0.82, 0.30) * pow(fresnel, 2.0) * 0.45;
        }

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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.3);
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    resize();
    window.addEventListener("resize", resize);

    introEl.addEventListener("mousemove", e => {
      tmx = e.clientX / window.innerWidth;
      tmy = 1.0 - (e.clientY / window.innerHeight);
    }, { passive: true });

    const startTime = performance.now();
    let lastStage = -1;

    function render(now) {
      if (introActive && !videoLoaded) {
        const elapsed = (now - startTime) * 0.001;
        cmx += (tmx - cmx) * 0.06;
        cmy += (tmy - cmy) * 0.06;

        gl.uniform1f(uTime, elapsed);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uMouse, cmx, cmy);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // อัปเดตแถบจังหวะ 3 ระยะด้านล่างให้ตรงกับรูปทรง 3D
        const stage = Math.floor((elapsed * 0.25) % 3);
        if (stage !== lastStage) {
          lastStage = stage;
          tlSteps.forEach((step, idx) => step.classList.toggle("active", idx === stage));
        }
      }
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  }

  // ===== 3. ฟังก์ชันเข้าชมเว็บ & วาร์ปไปหน้าเมนูอาหาร =====
  function dismissIntro(targetSectionId) {
    if (!introActive) return;
    introActive = false;
    introEl.classList.add("is-leaving");
    document.body.classList.remove("intro-locked");

    if (video && !video.paused) video.pause();

    if (targetSectionId === "directory") {
      // เลื่อนไปหน้าเมนูอาหารอย่างนุ่มนวลและไฮไลต์แถบหมวดหมู่
      setTimeout(() => {
        const dir = document.getElementById("directory");
        if (dir) dir.scrollIntoView({ behavior: "smooth" });
        const catBar = document.getElementById("categoryBar");
        if (catBar) {
          catBar.classList.remove("category-focus-flash");
          void catBar.offsetWidth;
          catBar.classList.add("category-focus-flash");
        }
      }, 280);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    setTimeout(() => {
      introEl.classList.add("is-hidden");
    }, 920);
  }

  function replayIntro() {
    introActive = true;
    introEl.classList.remove("is-hidden");
    // บังคับ reflow เพื่อให้แอนิเมชันสไลด์ลงมาสวยๆ
    void introEl.offsetWidth;
    introEl.classList.remove("is-leaving");
    document.body.classList.add("intro-locked");
    if (videoLoaded && video) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }
  }

  if (enterSiteBtn) enterSiteBtn.addEventListener("click", () => dismissIntro("top"));
  if (goMenuBtn) goMenuBtn.addEventListener("click", () => dismissIntro("directory"));
  if (skipBtn) skipBtn.addEventListener("click", () => dismissIntro("top"));

  // กดปุ่ม Enter เพื่อเข้าชมเว็บได้ทันที
  document.addEventListener("keydown", e => {
    if (introActive && e.key === "Enter") {
      dismissIntro("top");
    }
  });

  // เพิ่มปุ่ม "🎬 คลิปเปิดตัว" เข้าไปในแถบเมนูหลักให้อัตโนมัติ (ไว้กดเล่นซ้ำตอนอัดคลิปโชว์)
  const navActions = document.querySelector(".nav-right-actions");
  if (navActions) {
    const replayBtn = document.createElement("button");
    replayBtn.type = "button";
    replayBtn.className = "nav-replay-pill";
    replayBtn.textContent = "🎬 คลิปเปิดตัว";
    replayBtn.title = "เปิดดูหน้า Intro 3D อีกครั้ง";
    replayBtn.addEventListener("click", replayIntro);
    navActions.prepend(replayBtn);
  }

  initFerrofluidWebGL();
})();