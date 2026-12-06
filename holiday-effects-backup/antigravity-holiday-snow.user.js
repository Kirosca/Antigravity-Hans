// ==UserScript==
// @name         Antigravity 同款节日雪花与边缘冰霜 (通用版)
// @namespace    https://github.com/Kirosca/Antigravity-Hans
// @version      1.0.0
// @description  完整还原 Google Antigravity v2.38.0 节日限定特效（输入框顶部飘雪 + 高斯核真实积雪 + 打字/发送扬雪粒子 + 卡片边缘分形冰霜与打字融霜），移除日期限制与 Hide snow 按钮，适配主流 AI 对话站点与任意网页输入框，并支持手动点选任意元素挂载。
// @author       Extracted from Antigravity v2.38.0 & Generalized
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  if (window.__agHolidayUniversalInstalled) return;
  window.__agHolidayUniversalInstalled = true;

  // ============================================================================
  // 1. 配置持久化与油猴菜单
  // ============================================================================
  const HOST = location.hostname || 'local';
  const STORAGE_KEY_GLOBAL = 'ag_holiday_global_cfg_v1';
  const STORAGE_KEY_SITE = `ag_holiday_site_cfg_v1_${HOST}`;

  const DEFAULT_GLOBAL = {
    enableSnow: true,
    enableFrost: true,
    themeMode: 'auto', // 'auto' | 'dark' | 'light'
    defaultEnabled: true,
  };

  const DEFAULT_SITE = {
    enabled: null, // null 表示跟随 defaultEnabled
    customSelector: '',
  };

  function gmGet(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        const raw = GM_getValue(key, null);
        if (raw) return { ...fallback, ...JSON.parse(raw) };
      } else {
        const raw = localStorage.getItem(key);
        if (raw) return { ...fallback, ...JSON.parse(raw) };
      }
    } catch (_e) {}
    return { ...fallback };
  }

  function gmSet(key, value) {
    try {
      const str = JSON.stringify(value);
      if (typeof GM_setValue === 'function') GM_setValue(key, str);
      else localStorage.setItem(key, str);
    } catch (_e) {}
  }

  let globalCfg = gmGet(STORAGE_KEY_GLOBAL, DEFAULT_GLOBAL);
  let siteCfg = gmGet(STORAGE_KEY_SITE, DEFAULT_SITE);

  function isSiteEnabled() {
    return siteCfg.enabled === null ? globalCfg.defaultEnabled : !!siteCfg.enabled;
  }

  // ============================================================================
  // 2. 官方配色与数学工具（原汁原味还原 Antigravity v2.38.0）
  // ============================================================================
  const FROST_MAX_SPAN = 175 * (1 + 0.36);

  const FROST_PALETTE_DARK = {
    hazeRgb: '196,224,255',
    hazeAlpha0: 0.13,
    hazeAlpha1: 0.05,
    speckRgb: '230,242,255',
    speckAlphaScale: 1,
    fernRgb: '226,240,255',
    fernAlphaScale: 1,
    rimRgb: '235,246,255',
    rimAlpha: 0.42,
  };

  const FROST_PALETTE_LIGHT = {
    hazeRgb: '110,162,218',
    hazeAlpha0: 0.14,
    hazeAlpha1: 0.055,
    speckRgb: '74,128,188',
    speckAlphaScale: 0.85,
    fernRgb: '62,118,182',
    fernAlphaScale: 1.05,
    rimRgb: '92,152,216',
    rimAlpha: 0.42,
  };

  const SNOW_PALETTE_DARK = {
    flakeRgb: '255,255,255',
    flakeAlphaScale: 1,
    puffRgb: '255,255,255',
    puffAlphaScale: 0.85,
    driftTopRgba: 'rgba(255,255,255,0.98)',
    driftBottomRgba: 'rgba(206,224,246,0.95)',
    driftStrokeRgba: '',
  };

  const SNOW_PALETTE_LIGHT = {
    flakeRgb: '110,162,218',
    flakeAlphaScale: 0.85,
    puffRgb: '92,152,216',
    puffAlphaScale: 0.78,
    driftTopRgba: 'rgba(235,245,255,0.98)',
    driftBottomRgba: 'rgba(168,204,240,0.92)',
    driftStrokeRgba: 'rgba(92,152,216,0.38)',
  };

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function calcFrostGrow(textLength) {
    return 1 - Math.min(1, Math.max(0, textLength) / 24) * 0.94;
  }

  function createRng(seed) {
    let state = seed | 0;
    return () => {
      state = (state + 1831565813) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function setupCanvas(canvas, width, height) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(0, width);
    const h = Math.max(0, height);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function parseRadius(style, prop) {
    const n = Number.parseFloat(style[prop]);
    return Number.isFinite(n) && n > 0 ? n : 20;
  }

  // 自动检测宿主元素所在区域是深色还是浅色主题
  function detectIsLight(el) {
    if (globalCfg.themeMode === 'dark') return false;
    if (globalCfg.themeMode === 'light') return true;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = window.getComputedStyle(cur).backgroundColor;
      const m = bg && bg.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/);
      if (m) {
        const alpha = m[4] === undefined ? 1 : parseFloat(m[4]);
        if (alpha > 0.2) {
          const r = parseInt(m[1], 10);
          const g = parseInt(m[2], 10);
          const b = parseInt(m[3], 10);
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          return luminance > 0.55;
        }
      }
      cur = cur.parentElement;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return false;
    }
    return true;
  }

  // ============================================================================
  // 3. 边缘冰霜渲染引擎（Frost: 冷雾 + 1300 冰晶微粒 + 递归分形冰花 + 圆角高光）
  // ============================================================================
  const specksCache = new Map();
  const fernsCache = new Map();

  function lruGet(map, key) {
    const val = map.get(key);
    if (val !== undefined) {
      map.delete(key);
      map.set(key, val);
    }
    return val;
  }

  function lruSet(map, key, val) {
    if (map.size >= 16) {
      const firstKey = map.keys().next().value;
      if (firstKey !== undefined) map.delete(firstKey);
    }
    map.set(key, val);
  }

  function getFrostGeometry(seed, scale, radius) {
    const baseKey = `${seed}:${scale.toFixed(3)}`;
    let specks = lruGet(specksCache, baseKey);
    if (!specks) {
      const span = 175 * scale;
      const rand = createRng(seed);
      const count = Math.round(1300 * scale);
      specks = [];
      for (let i = 0; i < count; i++) {
        const dist = Math.pow(rand(), 1.7) * span;
        const angle = (rand() * Math.PI) / 2;
        const p = rand();
        const big = rand() < 0.08;
        specks.push({
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          d: dist,
          baseAlpha: 0.05 + p * 0.3,
          size: big ? 1.4 : 0.8,
        });
      }
      lruSet(specksCache, baseKey, specks);
    }

    const fernKey = `${baseKey}:${radius.toFixed(1)}`;
    let ferns = lruGet(fernsCache, fernKey);
    if (!ferns) {
      const rand = createRng(seed + 99);
      const rawFerns = [];
      for (let x = radius - 2; x < 150 * scale; x += 9 + rand() * 7) {
        rawFerns.push({ x, y: 0, a: Math.PI / 2 + (rand() - 0.5) * 0.9, d: x });
      }
      for (let y = radius - 2; y < 84 * scale + 12; y += 9 + rand() * 7) {
        rawFerns.push({ x: 0, y, a: (rand() - 0.5) * 0.9, d: y * 1.7 });
      }
      for (let i = 0; i < 2; i++) {
        const ang = Math.PI + ((i + 0.5) / 2) * (Math.PI / 2);
        rawFerns.push({
          x: radius + Math.cos(ang) * radius,
          y: radius + Math.sin(ang) * radius,
          a: ang + Math.PI + (rand() - 0.5) * 0.4,
          d: 30 * scale,
        });
      }
      ferns = rawFerns.map((f, idx) => {
        const near = 1 - clamp01(f.d / (150 * scale));
        const len = (5 + 24 * Math.pow(near, 1.3)) * Math.pow(scale, 0.5) * (0.6 + rand() * 0.7);
        return {
          seed: seed * 13 + idx * 101,
          x: f.x,
          y: f.y,
          a: f.a,
          len,
          near,
          baseAlpha: 0.1 + 0.3 * near,
        };
      });
      lruSet(fernsCache, fernKey, ferns);
    }

    return { specks, ferns };
  }

  function drawFernBranch(ctx, seed, startX, startY, angle, len, depth, alpha, progress) {
    if (progress <= 0 || len < 2.5) return;
    const rand = createRng(seed);
    const steps = Math.max(3, Math.round(len / 4.5));
    const segLen = len / steps;
    let curX = startX;
    let curY = startY;
    let curAngle = angle;

    for (let i = 1; i <= steps; i++) {
      curAngle += (rand() - 0.5) * 0.16;
      const t = i / steps;
      const prevT = (i - 1) / steps;
      const r1 = rand();
      const r2 = rand();
      const nextX = curX + Math.cos(curAngle) * segLen;
      const nextY = curY + Math.sin(curAngle) * segLen;

      if (prevT < progress) {
        const segFrac = clamp01((progress - prevT) * steps);
        ctx.globalAlpha = clamp01(alpha * (1 - t * 0.7));
        ctx.lineWidth = Math.max(0.45, (1.05 - depth * 0.28) * (1 - t * 0.45));
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX + (nextX - curX) * segFrac, curY + (nextY - curY) * segFrac);
        ctx.stroke();

        if ((depth < 1 || (depth < 2 && len > 13)) && i < steps && segFrac >= 1) {
          const childLen = len * 0.36 * (1 - t * 0.8) * (0.7 + r1 * 0.6);
          const childProg = clamp01(((progress - t) / (1 - t + 0.001)) * 1.15);
          const childSeed = (seed * 31 + i * 7) % 2147483000;
          drawFernBranch(ctx, childSeed + 1, nextX, nextY, curAngle + 0.95, childLen, depth + 1, alpha * 0.8, childProg);
          drawFernBranch(ctx, childSeed + 2, nextX, nextY, curAngle - 0.95, childLen * (0.6 + r2 * 0.6), depth + 1, alpha * 0.8, childProg);
        }
      }
      curX = nextX;
      curY = nextY;
    }
  }

  function drawFrostCorner(ctx, ox, oy, sx, sy, scale, seed, grow, radius, palette) {
    const span = 175 * scale * (0.25 + 0.75 * grow);
    if (span <= 1) return;
    const clampedRadius = Math.max(1, Math.min(radius, span));
    const { specks, ferns } = getFrostGeometry(seed, scale, clampedRadius);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(sx, sy);

    const hazeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, span);
    hazeGrad.addColorStop(0, `rgba(${palette.hazeRgb},${palette.hazeAlpha0 * grow})`);
    hazeGrad.addColorStop(0.45, `rgba(${palette.hazeRgb},${palette.hazeAlpha1 * grow})`);
    hazeGrad.addColorStop(1, `rgba(${palette.hazeRgb},0)`);
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 0, span, span);

    const maxSpeckAlpha = 0.35 * palette.speckAlphaScale * grow;
    if (maxSpeckAlpha > 0.002) {
      const buckets = Array.from({ length: 8 }, () => []);
      for (const s of specks) {
        if (s.d > span) continue;
        const a = (1 - s.d / span) * s.baseAlpha * palette.speckAlphaScale * grow;
        const idx = Math.min(7, Math.floor((a / maxSpeckAlpha) * 8));
        if (idx >= 0) buckets[idx].push(s);
      }
      ctx.fillStyle = `rgb(${palette.speckRgb})`;
      for (let i = 0; i < 8; i++) {
        const list = buckets[i];
        if (!list.length) continue;
        ctx.globalAlpha = clamp01(((i + 0.5) / 8) * maxSpeckAlpha);
        for (const s of list) ctx.fillRect(s.x, s.y, s.size, s.size);
      }
    }

    ctx.strokeStyle = `rgb(${palette.fernRgb})`;
    for (const f of ferns) {
      drawFernBranch(
        ctx,
        f.seed,
        f.x,
        f.y,
        f.a,
        f.len,
        0,
        f.baseAlpha * palette.fernAlphaScale,
        clamp01(grow * 1.7 - (1 - f.near) * 0.7)
      );
    }

    ctx.globalAlpha = 1;
    const rimGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, span * 0.9);
    rimGrad.addColorStop(0, `rgba(${palette.rimRgb},${palette.rimAlpha * grow})`);
    rimGrad.addColorStop(1, `rgba(${palette.rimRgb},0)`);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(span, 0.5);
    ctx.lineTo(clampedRadius, 0.5);
    ctx.arc(clampedRadius, clampedRadius, Math.max(0.5, clampedRadius - 0.5), -Math.PI / 2, Math.PI, true);
    ctx.lineTo(0.5, span);
    ctx.stroke();

    ctx.restore();
  }

  function renderFrost({ ctx, width, height, grow, topRightRadius = 20, bottomLeftRadius = 20, palette }) {
    ctx.clearRect(0, 0, width, height);
    if (grow < 0.01 || width <= 0 || height <= 0) return;
    const scale = Math.min(1, (width * 0.92) / FROST_MAX_SPAN);
    if (scale <= 0) return;
    drawFrostCorner(ctx, width, 0, -1, 1, scale, 7, grow, topRightRadius, palette);
    drawFrostCorner(ctx, 0, height, 1, -1, 0.36 * scale, 23, grow, bottomLeftRadius, palette);
  }

  // ============================================================================
  // 4. 飘雪 + 高斯核积雪堆 + 扬雪粒子引擎（Snow）
  // ============================================================================
  function createSnowEngine() {
    const rand = createRng(5);
    const flakes = [];
    const puffs = [];
    let canvasW = 0;
    let canvasH = 0;
    let ridge = { x: 0, y: 0, w: 0 };
    let snowHeight = new Float32Array(0);
    let cornerDrop = new Float32Array(0);
    let pathDirty = true;
    let cachedPath = null;
    let cachedGrad = null;
    let cachedGradCtx = null;
    let cachedGradPalette = null;
    let cachedGradY = -1;

    function resetFlake(f, fromTop) {
      f.x = rand() * canvasW;
      f.y = fromTop ? -4 : rand() * Math.max(1, ridge.y);
      f.vy = 13 + rand() * 16;
      f.r = 0.6 + rand();
      f.a = 0.35 + rand() * 0.5;
      f.sw = 0.6 + rand() * 1.2;
      f.ph = rand() * 6.28;
      return f;
    }

    return {
      resize(w, h, r) {
        canvasW = w;
        canvasH = h;
        ridge = r;
        const len = Math.max(2, Math.round(ridge.w));
        if (len !== snowHeight.length) {
          snowHeight = new Float32Array(len);
          cornerDrop = new Float32Array(len);
          for (let i = 0; i < len; i++) {
            const edgeFade = clamp01((Math.min(i, len - 1 - i) - 16) / 22);
            snowHeight[i] =
              Math.max(0.3, 1.6 + 1.1 * Math.sin(i * 0.045 + 1) + 0.7 * Math.sin(i * 0.13 + 4) + 0.4 * Math.sin(i * 0.31)) *
              edgeFade;
            const dEdge = Math.min(i, len - 1 - i);
            if (dEdge >= 26) {
              cornerDrop[i] = 0;
            } else {
              const dx = 26 - dEdge;
              cornerDrop[i] = 26 - Math.sqrt(Math.max(0, 676 - dx * dx));
            }
          }
        }
        pathDirty = true;
        if (flakes.length === 0 && canvasW > 0 && canvasH > 0) {
          for (let i = 0; i < 34; i++) {
            flakes.push(resetFlake({ x: 0, y: 0, vy: 0, r: 0, a: 0, sw: 0, ph: 0 }, false));
          }
        }
      },

      puff(count, heightDecay) {
        const len = snowHeight.length;
        if (len <= 24) return;
        for (let i = 0; i < len; i++) snowHeight[i] *= heightDecay;
        pathDirty = true;
        for (let i = 0; i < count; i++) {
          const idx = 12 + Math.floor(rand() * (len - 24));
          puffs.push({
            x: ridge.x + idx,
            y: ridge.y + cornerDrop[idx] - 2,
            vx: (rand() - 0.5) * 46,
            vy: -(8 + rand() * 30),
            life: 0,
            max: 0.7 + rand() * 0.6,
            r: 0.7 + rand() * 0.9,
          });
        }
      },

      hasActivePuffs() {
        return puffs.length > 0;
      },

      stepAndDraw(ctx, timeSec, dt, palette) {
        const len = snowHeight.length;
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0 || len <= 32) return;

        if (dt > 0) {
          ctx.fillStyle = `rgb(${palette.flakeRgb})`;
          for (const f of flakes) {
            const prevY = f.y;
            f.y += f.vy * dt;
            f.x += Math.sin(timeSec * f.sw + f.ph) * 7 * dt;

            const idx = Math.round(f.x - ridge.x);
            if (idx > 8 && idx < len - 8) {
              const surfaceY = ridge.y + cornerDrop[idx] - snowHeight[idx];
              if (prevY < surfaceY && f.y >= surfaceY) {
                let grew = false;
                for (let d = -5; d <= 5; d++) {
                  const k = idx + d;
                  if (k >= 0 && k < len) {
                    const maxH = 5.5 * clamp01((Math.min(k, len - 1 - k) - 16) / 22);
                    const nextH = Math.min(maxH, snowHeight[k] + 0.3 * f.r * Math.exp((-d * d) / 8));
                    if (nextH > snowHeight[k]) {
                      snowHeight[k] = nextH;
                      grew = true;
                    }
                  }
                }
                if (grew) pathDirty = true;
                resetFlake(f, true);
                continue;
              }
            }

            if (f.y > canvasH + 4) resetFlake(f, true);
            const alpha =
              f.a *
              palette.flakeAlphaScale *
              clamp01(f.y / 22) *
              (f.y > ridge.y + 4 ? clamp01(1 - (f.y - (ridge.y + 4)) / 18) : 1);
            if (alpha > 0.01) {
              ctx.globalAlpha = clamp01(alpha);
              ctx.beginPath();
              ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (puffs.length > 0) {
          ctx.fillStyle = `rgb(${palette.puffRgb})`;
          for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i];
            p.life += dt;
            if (p.life > p.max) {
              puffs.splice(i, 1);
              continue;
            }
            p.vy += 70 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            ctx.globalAlpha = clamp01(palette.puffAlphaScale * (1 - p.life / p.max));
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.globalAlpha = 1;
        if (pathDirty || !cachedPath) {
          const path = new Path2D();
          path.moveTo(ridge.x + 16, ridge.y + cornerDrop[16] + 0.6);
          for (let i = 16; i < len - 16; i++) {
            path.lineTo(ridge.x + i, ridge.y + cornerDrop[i] - snowHeight[i]);
          }
          for (let i = len - 16 - 1; i >= 16; i--) {
            path.lineTo(ridge.x + i, ridge.y + cornerDrop[i] + 0.6);
          }
          path.closePath();
          cachedPath = path;
          pathDirty = false;
        }

        if (!cachedGrad || cachedGradCtx !== ctx || cachedGradPalette !== palette || cachedGradY !== ridge.y) {
          const grad = ctx.createLinearGradient(0, ridge.y - 6, 0, ridge.y + 3);
          grad.addColorStop(0, palette.driftTopRgba);
          grad.addColorStop(1, palette.driftBottomRgba);
          cachedGrad = grad;
          cachedGradCtx = ctx;
          cachedGradPalette = palette;
          cachedGradY = ridge.y;
        }

        ctx.fillStyle = cachedGrad;
        ctx.fill(cachedPath);
        if (palette.driftStrokeRgba) {
          ctx.strokeStyle = palette.driftStrokeRgba;
          ctx.lineWidth = 0.75;
          ctx.stroke(cachedPath);
        }
      },
    };
  }

  // ============================================================================
  // 5. 挂载控制器（同时管理冰霜 + 飘雪 + 输入字数监听 + 自动防裁切定位）
  // ============================================================================
  const activeMounts = new Map(); // hostEl -> controller

  function readInputLength(inputEl) {
    if (!inputEl) return 0;
    if ('value' in inputEl && typeof inputEl.value === 'string') {
      return inputEl.value.trim().length;
    }
    return (inputEl.innerText || inputEl.textContent || '').trim().length;
  }

  function mountHolidayEffect(hostEl, inputEl) {
    if (!hostEl || activeMounts.has(hostEl)) return;
    if (!hostEl.isConnected) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hostCs = window.getComputedStyle(hostEl);
    const restorePosition = hostCs.position === 'static';
    if (restorePosition) {
      hostEl.dataset.agHolidayOrigPos = hostEl.style.position || '';
      hostEl.style.position = 'relative';
    }

    const listeners = new Set();
    let lastTextLen = readInputLength(inputEl);

    function emitTextLength() {
      const nextLen = readInputLength(inputEl);
      if (nextLen !== lastTextLen) {
        lastTextLen = nextLen;
        for (const cb of listeners) cb(nextLen);
      }
    }

    const inputCleanup = [];
    if (inputEl) {
      const onInput = () => emitTextLength();
      inputEl.addEventListener('input', onInput, true);
      inputEl.addEventListener('keyup', onInput, true);
      inputEl.addEventListener('change', onInput, true);
      inputCleanup.push(() => {
        inputEl.removeEventListener('input', onInput, true);
        inputEl.removeEventListener('keyup', onInput, true);
        inputEl.removeEventListener('change', onInput, true);
      });
      if (inputEl.isContentEditable) {
        const mo = new MutationObserver(() => emitTextLength());
        mo.observe(inputEl, { childList: true, subtree: true, characterData: true });
        inputCleanup.push(() => mo.disconnect());
      }
    }

    // --- A. 边缘冰霜层 ---
    let frostWrap = null;
    let frostCanvas = null;
    let frostCtx = null;
    let frostW = 0;
    let frostH = 0;
    let frostTr = 20;
    let frostBl = 20;
    let targetGrow = calcFrostGrow(lastTextLen);
    let curGrow = reducedMotion ? 1 : 0;
    let frostRaf = 0;
    let frostPrevTs = 0;

    function getFrostPalette() {
      return detectIsLight(hostEl) ? FROST_PALETTE_LIGHT : FROST_PALETTE_DARK;
    }

    function drawFrostNow() {
      if (!globalCfg.enableFrost || !frostCtx || frostW <= 0 || frostH <= 0) return;
      renderFrost({
        ctx: frostCtx,
        width: frostW,
        height: frostH,
        grow: reducedMotion ? 1 : curGrow,
        topRightRadius: frostTr,
        bottomLeftRadius: frostBl,
        palette: getFrostPalette(),
      });
    }

    function stopFrostAnim() {
      if (frostRaf) {
        cancelAnimationFrame(frostRaf);
        frostRaf = 0;
      }
      frostPrevTs = 0;
    }

    function stepFrost(ts) {
      frostRaf = 0;
      if (destroyed || document.hidden || !globalCfg.enableFrost) {
        frostPrevTs = 0;
        return;
      }
      const dt = frostPrevTs > 0 ? Math.min(0.05, (ts - frostPrevTs) / 1000) : 0.016;
      frostPrevTs = ts;
      const diff = targetGrow - curGrow;
      if (Math.abs(diff) > 0.003) {
        curGrow += diff * Math.min(1, dt * (diff > 0 ? 1.1 : 3.4));
        drawFrostNow();
        frostRaf = requestAnimationFrame(stepFrost);
      } else {
        if (curGrow !== targetGrow) {
          curGrow = targetGrow;
          drawFrostNow();
        }
        frostPrevTs = 0;
      }
    }

    function startFrostAnim() {
      if (destroyed || reducedMotion || document.hidden || !globalCfg.enableFrost) return;
      if (!frostRaf && Math.abs(targetGrow - curGrow) > 0.003) {
        frostPrevTs = 0;
        frostRaf = requestAnimationFrame(stepFrost);
      }
    }

    function ensureFrostDom() {
      if (!globalCfg.enableFrost) {
        if (frostWrap) frostWrap.style.display = 'none';
        stopFrostAnim();
        return;
      }
      if (!frostWrap) {
        frostWrap = document.createElement('div');
        frostWrap.setAttribute('data-ag-holiday-frost', '1');
        frostWrap.setAttribute('aria-hidden', 'true');
        frostWrap.style.cssText =
          'pointer-events:none;position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:1;';
        frostCanvas = document.createElement('canvas');
        frostCanvas.style.cssText = 'position:absolute;left:0;top:0;display:block;pointer-events:none;';
        frostWrap.appendChild(frostCanvas);
        hostEl.appendChild(frostWrap);
      }
      frostWrap.style.display = 'block';
      const w = hostEl.clientWidth;
      const h = hostEl.clientHeight;
      if (w > 0 && h > 0) {
        const cs = window.getComputedStyle(hostEl);
        frostTr = parseRadius(cs, 'borderTopRightRadius');
        frostBl = parseRadius(cs, 'borderBottomLeftRadius');
        frostW = w;
        frostH = h;
        frostCtx = setupCanvas(frostCanvas, w, h);
        drawFrostNow();
        startFrostAnim();
      }
    }

    // --- B. 顶部飘雪与积雪层 ---
    // 若宿主设置了 overflow: hidden / clip，则自动使用 fixed 悬浮追踪模式，绝不裁切上方飘雪
    const needsFixedSnow =
      hostCs.overflow === 'hidden' ||
      hostCs.overflowY === 'hidden' ||
      hostCs.overflow === 'clip' ||
      hostCs.overflowY === 'clip';

    const snowEngine = createSnowEngine();
    let snowWrap = null;
    let snowCanvas = null;
    let snowCtx = null;
    let snowRaf = 0;
    let snowPrevTs = 0;
    let snowLastDraw = 0;
    let snowLastW = 0;
    let isIntersecting = true;
    let lastPuffTs = 0;
    let prevSnowTextLen = lastTextLen;
    let destroyed = false;

    function getSnowPalette() {
      return detectIsLight(hostEl) ? SNOW_PALETTE_LIGHT : SNOW_PALETTE_DARK;
    }

    function syncFixedSnowRect() {
      if (!needsFixedSnow || !snowWrap) return;
      const rect = hostEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        snowWrap.style.display = 'none';
        return;
      }
      snowWrap.style.display = globalCfg.enableSnow ? 'block' : 'none';
      snowWrap.style.left = `${Math.round(rect.left)}px`;
      snowWrap.style.top = `${Math.round(rect.top)}px`;
      snowWrap.style.width = `${Math.round(rect.width)}px`;
      snowWrap.style.height = `${Math.round(rect.height)}px`;
    }

    function stopSnowAnim() {
      if (snowRaf) {
        cancelAnimationFrame(snowRaf);
        snowRaf = 0;
      }
      snowLastDraw = snowPrevTs = 0;
    }

    function stepSnow(ts) {
      snowRaf = 0;
      if (destroyed || document.hidden || !isIntersecting || !globalCfg.enableSnow) {
        snowLastDraw = snowPrevTs = 0;
        return;
      }
      if (needsFixedSnow) syncFixedSnowRect();
      if (!(!snowEngine.hasActivePuffs() && snowLastDraw > 0 && ts - snowLastDraw < 33)) {
        const dt = snowPrevTs > 0 ? Math.min(0.05, (ts - snowPrevTs) / 1000) : 0.016;
        snowLastDraw = snowPrevTs = ts;
        if (snowCtx) snowEngine.stepAndDraw(snowCtx, ts / 1000, dt, getSnowPalette());
      }
      snowRaf = requestAnimationFrame(stepSnow);
    }

    function startSnowAnim() {
      if (destroyed || reducedMotion || document.hidden || !isIntersecting || !globalCfg.enableSnow) return;
      if (!snowRaf) {
        snowLastDraw = snowPrevTs = 0;
        snowRaf = requestAnimationFrame(stepSnow);
      }
    }

    function ensureSnowDom() {
      if (!globalCfg.enableSnow) {
        if (snowWrap) snowWrap.style.display = 'none';
        stopSnowAnim();
        return;
      }
      if (!snowWrap) {
        snowWrap = document.createElement('div');
        snowWrap.setAttribute('data-ag-holiday-snow', '1');
        snowWrap.setAttribute('aria-hidden', 'true');
        snowCanvas = document.createElement('canvas');
        snowCanvas.setAttribute('aria-hidden', 'true');
        snowCanvas.style.cssText = 'position:absolute;left:-16px;top:-101px;display:block;pointer-events:none;';
        snowWrap.appendChild(snowCanvas);
        if (needsFixedSnow) {
          snowWrap.style.cssText =
            'pointer-events:none;position:fixed;z-index:2147483000;overflow:visible;';
          document.body.appendChild(snowWrap);
        } else {
          snowWrap.style.cssText =
            'pointer-events:none;position:absolute;inset:0;z-index:20;overflow:visible;contain:layout;';
          hostEl.appendChild(snowWrap);
        }
      }
      snowWrap.style.display = 'block';
      if (needsFixedSnow) syncFixedSnowRect();
      const w = hostEl.clientWidth;
      if (w > 0 && w !== snowLastW) {
        snowLastW = w;
        const cw = w + 32;
        snowCtx = setupCanvas(snowCanvas, cw, 124);
        snowEngine.resize(cw, 124, { x: 11, y: 96, w: w + 10 });
        if (reducedMotion && snowCtx) snowEngine.stepAndDraw(snowCtx, 0, 0, getSnowPalette());
        else startSnowAnim();
      } else if (w > 0) {
        startSnowAnim();
      }
    }

    // 订阅打字字数变化：驱动融霜与扬雪
    listeners.add((len) => {
      const nextGrow = calcFrostGrow(len);
      if (nextGrow !== targetGrow) {
        targetGrow = nextGrow;
        if (reducedMotion && frostCanvas) {
          frostCanvas.style.opacity = targetGrow.toFixed(3);
        } else {
          startFrostAnim();
        }
      }

      if (!reducedMotion && !document.hidden && isIntersecting && globalCfg.enableSnow) {
        const now = performance.now();
        if (len === 0 && prevSnowTextLen >= 2) {
          snowEngine.puff(22, 0.04);
        } else if (len > 0 && now - lastPuffTs > 90) {
          lastPuffTs = now;
          snowEngine.puff(5, 0.74);
        }
      }
      prevSnowTextLen = len;
    });

    const resizeObserver = new ResizeObserver(() => {
      if (destroyed) return;
      ensureFrostDom();
      ensureSnowDom();
    });
    resizeObserver.observe(hostEl);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        isIntersecting = last ? last.isIntersecting : false;
        if (isIntersecting) startSnowAnim();
        else stopSnowAnim();
      },
      { rootMargin: '120px' }
    );
    intersectionObserver.observe(hostEl);

    const onVisibility = () => {
      if (document.hidden) {
        stopFrostAnim();
        stopSnowAnim();
      } else {
        startFrostAnim();
        startSnowAnim();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onScrollOrResize = () => {
      if (needsFixedSnow) syncFixedSnowRect();
    };
    if (needsFixedSnow) {
      window.addEventListener('scroll', onScrollOrResize, true);
      window.addEventListener('resize', onScrollOrResize, true);
    }

    ensureFrostDom();
    ensureSnowDom();

    const controller = {
      refresh() {
        ensureFrostDom();
        ensureSnowDom();
        drawFrostNow();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        stopFrostAnim();
        stopSnowAnim();
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        if (needsFixedSnow) {
          window.removeEventListener('scroll', onScrollOrResize, true);
          window.removeEventListener('resize', onScrollOrResize, true);
        }
        for (const fn of inputCleanup) fn();
        frostWrap?.remove();
        snowWrap?.remove();
        if (restorePosition) {
          hostEl.style.position = hostEl.dataset.agHolidayOrigPos || '';
          delete hostEl.dataset.agHolidayOrigPos;
        }
        activeMounts.delete(hostEl);
      },
    };

    activeMounts.set(hostEl, controller);
  }

  // ============================================================================
  // 6. 主流站点精准适配 + 通用网页智能识别
  // ============================================================================
  const SITE_RULES = [
    // Antigravity 本地 Web（如果未来官方取消节日效果，也可通过此脚本复原）
    {
      match: /127\.0\.0\.1|localhost/,
      host: '#antigravity\\.agentSidePanelInputBox',
      input: '#antigravity\\.agentSidePanelInputBox [contenteditable="true"], #antigravity\\.agentSidePanelInputBox textarea',
    },
    // ChatGPT
    {
      match: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/,
      host: 'form[data-type="composer"] [class*="rounded"], form .bg-token-bg-primary, form .rounded-3xl, form .rounded-\\[26px\\]',
      input: '#prompt-textarea, textarea, [contenteditable="true"]',
    },
    // Claude
    {
      match: /(^|\.)claude\.ai$/,
      host: 'fieldset > div, [data-testid="chat-input-ssr"] , .ProseMirror',
      input: '.ProseMirror, [contenteditable="true"], textarea',
      climbToCard: true,
    },
    // Google Gemini
    {
      match: /(^|\.)gemini\.google\.com$/,
      host: '.input-area-container, .text-input-field, rich-textarea',
      input: 'rich-textarea [contenteditable="true"], .ql-editor, textarea',
      climbToCard: true,
    },
    // DeepSeek
    {
      match: /(^|\.)deepseek\.com$/,
      host: '#chat-input',
      input: '#chat-input, textarea',
      climbToCard: true,
    },
    // Kimi / 通义千问 / 豆包 / Perplexity / Grok / Poe
    {
      match: /(kimi|moonshot|qianwen|tongyi|doubao|perplexity|grok|poe)\./,
      host: 'textarea, [contenteditable="true"]',
      input: 'textarea, [contenteditable="true"]',
      climbToCard: true,
    },
  ];

  function isVisibleLarge(el, minW = 220, minH = 34) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < minW || rect.height < minH) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0;
  }

  // 从输入框向上查找最像“输入卡片容器”的祖先元素
  function findCardContainer(inputEl) {
    let best = inputEl.parentElement;
    let cur = inputEl.parentElement;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 6) {
      const rect = cur.getBoundingClientRect();
      if (rect.width > window.innerWidth * 0.92 || rect.height > 360) break;
      const cs = window.getComputedStyle(cur);
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      const hasBorder = parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none';
      const hasBg = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
      if (rect.width >= 240 && rect.height >= 42 && (radius >= 8 || (hasBorder && hasBg))) {
        best = cur;
      }
      cur = cur.parentElement;
      depth++;
    }
    return best;
  }

  function scanAndMount() {
    // 清理已从 DOM 移除的实例
    for (const [el, ctrl] of activeMounts.entries()) {
      if (!el.isConnected) ctrl.destroy();
    }
    if (!isSiteEnabled()) return;

    // 1. 若当前站点已自带官方节日效果（Antigravity 2026年12月内），避免重复叠加
    if (document.querySelector('[data-testid="holiday-snow-overlay"]')) return;

    // 2. 优先使用用户手动点选的自定义选择器
    if (siteCfg.customSelector) {
      try {
        const customEl = document.querySelector(siteCfg.customSelector);
        if (customEl && isVisibleLarge(customEl, 120, 24)) {
          const innerInput = customEl.matches('textarea, input, [contenteditable="true"]')
            ? customEl
            : customEl.querySelector('textarea, [contenteditable="true"], input[type="text"], input[type="search"]');
          mountHolidayEffect(customEl, innerInput);
          return;
        }
      } catch (_e) {}
    }

    // 3. 站点精准规则
    for (const rule of SITE_RULES) {
      if (!rule.match.test(HOST)) continue;
      const candidate = document.querySelector(rule.host);
      if (candidate && isVisibleLarge(candidate, 200, 32)) {
        const hostEl = rule.climbToCard ? findCardContainer(candidate) : candidate;
        const inputEl = document.querySelector(rule.input) || candidate;
        if (hostEl && isVisibleLarge(hostEl, 200, 36)) {
          mountHolidayEffect(hostEl, inputEl);
          return;
        }
      }
    }

    // 4. 通用网页智能回退：寻找页面中最主要的输入框卡片
    const inputs = [...document.querySelectorAll('textarea, [contenteditable="true"][role="textbox"], [contenteditable="true"]')];
    let bestInput = null;
    let bestScore = -1;
    for (const el of inputs) {
      if (!isVisibleLarge(el, 240, 30)) continue;
      if (el.closest('pre, code, .monaco-editor, .CodeMirror, .cm-editor')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height > 320) continue;
      const score = rect.width + (rect.top > window.innerHeight * 0.4 ? 300 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestInput = el;
      }
    }

    if (bestInput) {
      const card = findCardContainer(bestInput);
      if (card && isVisibleLarge(card, 240, 38)) {
        mountHolidayEffect(card, bestInput);
      }
    }
  }

  function destroyAll() {
    for (const ctrl of [...activeMounts.values()]) ctrl.destroy();
  }

  function refreshAll() {
    if (!isSiteEnabled()) {
      destroyAll();
      return;
    }
    for (const ctrl of activeMounts.values()) ctrl.refresh();
    scanAndMount();
  }

  // ============================================================================
  // 7. 手动点选元素挂载器（支持任意网页自由选择卡片）
  // ============================================================================
  function buildCssPath(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body && parts.length < 5) {
      let seg = cur.tagName.toLowerCase();
      if (cur.id) {
        parts.unshift(`#${CSS.escape(cur.id)}`);
        break;
      }
      const parent = cur.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter((c) => c.tagName === cur.tagName);
        if (siblings.length > 1) {
          seg += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
        }
      }
      parts.unshift(seg);
      cur = parent;
    }
    return parts.join(' > ');
  }

  function startElementPicker() {
    const highlight = document.createElement('div');
    highlight.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #60a5fa;background:rgba(96,165,250,0.14);border-radius:6px;transition:all 60ms ease;';
    const tip = document.createElement('div');
    tip.textContent = '点击任意输入框/卡片挂载雪花与冰霜效果（按 Esc 取消）';
    tip.style.cssText =
      'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.22);border-radius:6px;padding:8px 16px;font-size:13px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.5);pointer-events:none;';
    document.body.append(highlight, tip);

    let hovered = null;
    function cleanup() {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      highlight.remove();
      tip.remove();
    }
    function onMove(e) {
      const target = e.target;
      if (!target || target === highlight || target === tip) return;
      hovered = target;
      const r = target.getBoundingClientRect();
      highlight.style.left = `${r.left}px`;
      highlight.style.top = `${r.top}px`;
      highlight.style.width = `${r.width}px`;
      highlight.style.height = `${r.height}px`;
    }
    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      const target = hovered || e.target;
      cleanup();
      if (target && target.nodeType === 1) {
        const selector = buildCssPath(target);
        siteCfg.customSelector = selector;
        siteCfg.enabled = true;
        gmSet(STORAGE_KEY_SITE, siteCfg);
        destroyAll();
        const innerInput = target.matches('textarea, input, [contenteditable="true"]')
          ? target
          : target.querySelector('textarea, [contenteditable="true"], input[type="text"], input[type="search"]');
        mountHolidayEffect(target, innerInput);
        rebuildMenu();
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
      }
    }
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  }

  // ============================================================================
  // 8. 注册油猴菜单与 DOM 观察
  // ============================================================================
  let menuIds = [];
  function rebuildMenu() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    if (typeof GM_unregisterMenuCommand === 'function') {
      for (const id of menuIds) {
        try { GM_unregisterMenuCommand(id); } catch (_e) {}
      }
    }
    menuIds = [];
    const themeLabel = { auto: '自动检测', dark: '强制深色', light: '强制浅色' }[globalCfg.themeMode] || '自动检测';

    menuIds.push(
      GM_registerMenuCommand(`${isSiteEnabled() ? '✅' : '⬜'} 当前站点启用节日效果`, () => {
        siteCfg.enabled = !isSiteEnabled();
        gmSet(STORAGE_KEY_SITE, siteCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`${globalCfg.enableSnow ? '❄️' : '⬜'} 顶部飘雪与动态积雪`, () => {
        globalCfg.enableSnow = !globalCfg.enableSnow;
        gmSet(STORAGE_KEY_GLOBAL, globalCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`${globalCfg.enableFrost ? '🧊' : '⬜'} 卡片边缘分形冰霜`, () => {
        globalCfg.enableFrost = !globalCfg.enableFrost;
        gmSet(STORAGE_KEY_GLOBAL, globalCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`🎨 配色模式：${themeLabel}（点击切换）`, () => {
        const order = ['auto', 'dark', 'light'];
        globalCfg.themeMode = order[(order.indexOf(globalCfg.themeMode) + 1) % order.length];
        gmSet(STORAGE_KEY_GLOBAL, globalCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand('🎯 手动点选页面元素挂载效果', () => {
        startElementPicker();
      })
    );
    if (siteCfg.customSelector) {
      menuIds.push(
        GM_registerMenuCommand('🧹 清除当前站点手动挂载', () => {
          siteCfg.customSelector = '';
          gmSet(STORAGE_KEY_SITE, siteCfg);
          destroyAll();
          scanAndMount();
          rebuildMenu();
        })
      );
    }
  }

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanAndMount();
    }, 350);
  }

  const domObserver = new MutationObserver(() => {
    if (isSiteEnabled()) scheduleScan();
  });

  if (document.body) {
    domObserver.observe(document.body, { childList: true, subtree: true });
    rebuildMenu();
    scanAndMount();
  }
})();
