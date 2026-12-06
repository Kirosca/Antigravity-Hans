// ==UserScript==
// @name         Antigravity 同款节日与氛围特效 (29套主题通用版)
// @namespace    https://github.com/Kirosca/antigravity-holiday-snow
// @version      3.6.0
// @description  完整还原 Google Antigravity v2.38.0 节日限定特效（冬雪与冰霜），并内置 29 套纯 Canvas 程序化氛围主题（四季节日 / 光影材质 / 互动微生态 / 状态联动），支持打字与发送物理联动、Alt+S 快捷键与分类可视化面板实时切换。
// @author       Kirosca
// @homepageURL  https://github.com/Kirosca/antigravity-holiday-snow
// @downloadURL  https://raw.githubusercontent.com/Kirosca/antigravity-holiday-snow/main/antigravity-holiday-snow.user.js
// @updateURL    https://raw.githubusercontent.com/Kirosca/antigravity-holiday-snow/main/antigravity-holiday-snow.user.js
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
  // 1. 主题注册表与持久化配置
  // ============================================================================
  const THEMES = [
    // 四季与节日
    { id: 'snow', cat: '季节节日', icon: '❄️', name: '冬雪与冰霜', desc: 'Antigravity 原版飘雪积雪 + 边缘分形冰霜' },
    { id: 'sakura', cat: '季节节日', icon: '🌸', name: '春季樱花', desc: '粉白花瓣翻转飘落 + 顶边停驻 + 暖粉花枝' },
    { id: 'firefly', cat: '季节节日', icon: '✨', name: '夏夜萤火虫', desc: '暖黄青绿光点呼吸游走 + 星雾微光' },
    { id: 'rain', cat: '季节节日', icon: '🌧️', name: '细雨与水珠', desc: '斜向细雨丝 + 顶边涟漪水花 + 玻璃水珠' },
    { id: 'autumn', cat: '季节节日', icon: '🍁', name: '秋季落叶', desc: '银杏与枫叶飘落堆积 + 琥珀叶脉暖光' },
    { id: 'fireworks', cat: '季节节日', icon: '🎆', name: '跨年烟花', desc: '金红星屑 + 顶边微型烟花绽放 + 金箔微粒' },
    { id: 'osmanthus', cat: '季节节日', icon: '🌕', name: '中秋桂花', desc: '淡金四瓣桂花粒飘落堆积 + 冷月银白月晕' },
    { id: 'halloween', cat: '季节节日', icon: '👻', name: '万圣节幽灵', desc: '半透明小幽灵与蝙蝠飘过 + 角落银白蛛网' },
    { id: 'qixi', cat: '季节节日', icon: '💫', name: '银河星桥', desc: '左右星尘流带中央汇合 + 暖玫星蓝星芒' },
    { id: 'ink', cat: '季节节日', icon: '🖌️', name: '水墨涟漪', desc: '青灰墨烟 + 宣纸晕染墨点 + 打字水墨圈' },
    { id: 'dandelion', cat: '季节节日', icon: '🌬️', name: '蒲公英绒毛', desc: '伞状绒毛随风斜飘停驻 + 发送强风吹散' },
    // 光影与材质
    { id: 'ember', cat: '光影材质', icon: '🔥', name: '篝火余烬', desc: '橙红火星自顶边向上升腾 + 暖橙余温呼吸' },
    { id: 'aurora', cat: '光影材质', icon: '🌌', name: '极光流带', desc: '青绿紫蓝多层极光波浪流动 + 极光圆角弧' },
    { id: 'circuit', cat: '光影材质', icon: '⚡', name: '电路脉冲', desc: '顶边脉冲光点巡航 + 45°折线电路纹路' },
    { id: 'prism', cat: '光影材质', icon: '🌈', name: '棱镜色散', desc: '极细彩虹折射光带漂移 + 玻璃色散光斑' },
    { id: 'caustics', cat: '光影材质', icon: '🫧', name: '深海焦散', desc: '缓慢升起水泡 + 水底波光焦散网纹' },
    { id: 'film', cat: '光影材质', icon: '🎞️', name: '胶片漏光', desc: '暖白浮尘漂浮 + 胶片暖橙琥珀漏光晕' },
    { id: 'liquid', cat: '光影材质', icon: '🪩', name: '液态金属边', desc: '沿顶边与圆角高速流动的金属高光流线' },
    // 互动与微生态
    { id: 'wave', cat: '互动生态', icon: '〰️', name: '打字声波', desc: '平时 1px 直线，打字实时跳动成阻尼波形' },
    { id: 'sand', cat: '互动生态', icon: '⏳', name: '重力细沙流', desc: '暖金微型沙丘随打字流淌 + 发送卷沙雾' },
    { id: 'cat', cat: '互动生态', icon: '🐱', name: '漫步小猫', desc: '极简小猫在顶边散步打盹 + 打字小跑轻跳' },
    { id: 'grass', cat: '互动生态', icon: '🌿', name: '微风草叶', desc: '顶边细嫩草叶随风轻摆 + 发送压弯回弹' },
    { id: 'constellation', cat: '互动生态', icon: '⭐', name: '星空连线 (第三版)', desc: '深空星云 + 北斗七星与北极星 + 极简连线(≤7) + 流星' },
    { id: 'constellation_v2', cat: '互动生态', icon: '⭐', name: '星空连线 (第二版)', desc: '双层深空星场 + 十字星芒 + 流星 + 星座几何面' },
    { id: 'solar', cat: '互动生态', icon: '🪐', name: '太阳系', desc: '2.5D 椭圆轨道 + 八大行星公转(含土星环/月球) + 太阳风与彗星' },
    // 状态联动
    { id: 'breath', cat: '状态联动', icon: '🫁', name: '专注呼吸灯', desc: '4秒吸气4秒呼气柔和律动光带，放松护眼' },
    { id: 'momentum', cat: '状态联动', icon: '🚀', name: '打字热力流', desc: '随打字速度从平静微蓝渐变至青绿暖金' },
    // 第一版
    { id: 'prism_classic', cat: '第一版', icon: '🌈', name: '棱镜色散 (第一版)', desc: '第一版极细流动彩虹光带 + 斜向色散光斑' },
    { id: 'constellation_classic', cat: '第一版', icon: '⭐', name: '星空连线 (第一版)', desc: '第一版 16 颗微光星点漂移与极简连线' },
  ];

  const HOST = location.hostname || 'local';
  const STORAGE_KEY_GLOBAL = 'ag_holiday_global_cfg_v2';
  const STORAGE_KEY_SITE = `ag_holiday_site_cfg_v2_${HOST}`;

  const DEFAULT_GLOBAL = {
    theme: 'snow',
    enableTop: true,
    enableCorner: true,
    colorMode: 'auto', // 'auto' | 'dark' | 'light'
    defaultEnabled: true,
  };

  const DEFAULT_SITE = {
    enabled: null,
    customSelector: '',
  };

  function gmGet(key, fallback) {
    try {
      const raw = typeof GM_getValue === 'function' ? GM_getValue(key, null) : localStorage.getItem(key);
      if (raw) return { ...fallback, ...JSON.parse(raw) };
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
  if (!THEMES.some((t) => t.id === globalCfg.theme)) globalCfg.theme = 'snow';
  let siteCfg = gmGet(STORAGE_KEY_SITE, DEFAULT_SITE);

  function isSiteEnabled() {
    return siteCfg.enabled === null ? globalCfg.defaultEnabled : !!siteCfg.enabled;
  }

  function getThemeMeta(id = globalCfg.theme) {
    return THEMES.find((t) => t.id === id) || THEMES[0];
  }

  // ============================================================================
  // 2. 通用数学与 Canvas 工具
  // ============================================================================
  const FROST_MAX_SPAN = 175 * (1 + 0.36);

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function calcCornerGrow(textLength) {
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

  function detectIsLight(el) {
    if (globalCfg.colorMode === 'dark') return false;
    if (globalCfg.colorMode === 'light') return true;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = window.getComputedStyle(cur).backgroundColor;
      const m = bg && bg.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/);
      if (m) {
        const alpha = m[4] === undefined ? 1 : parseFloat(m[4]);
        if (alpha > 0.2) {
          const lum = (0.299 * parseInt(m[1], 10) + 0.587 * parseInt(m[2], 10) + 0.114 * parseInt(m[3], 10)) / 255;
          return lum > 0.55;
        }
      }
      cur = cur.parentElement;
    }
    return !(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function buildCornerDropArray(len) {
    const arr = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const dEdge = Math.min(i, len - 1 - i);
      if (dEdge >= 26) arr[i] = 0;
      else {
        const dx = 26 - dEdge;
        arr[i] = 26 - Math.sqrt(Math.max(0, 676 - dx * dx));
      }
    }
    return arr;
  }

  // ============================================================================
  // 3. 角落附着层渲染引擎（10 套主题统一接口）
  // ============================================================================
  const CORNER_PALETTES = {
    snow: {
      dark: { haze: '196,224,255', h0: 0.13, h1: 0.05, speck: '230,242,255', sa: 1, branch: '226,240,255', ba: 1, rim: '235,246,255', ra: 0.42, style: 'fern' },
      light: { haze: '110,162,218', h0: 0.14, h1: 0.055, speck: '74,128,188', sa: 0.85, branch: '62,118,182', ba: 1.05, rim: '92,152,216', ra: 0.42, style: 'fern' },
    },
    sakura: {
      dark: { haze: '255,188,212', h0: 0.14, h1: 0.05, speck: '255,214,228', sa: 0.9, branch: '255,176,204', ba: 0.85, rim: '255,202,220', ra: 0.42, style: 'twig' },
      light: { haze: '236,120,160', h0: 0.13, h1: 0.045, speck: '226,102,146', sa: 0.78, branch: '210,92,136', ba: 0.85, rim: '232,114,156', ra: 0.4, style: 'twig' },
    },
    firefly: {
      dark: { haze: '150,235,170', h0: 0.12, h1: 0.045, speck: '245,242,150', sa: 0.95, branch: '165,240,185', ba: 0.45, rim: '215,246,162', ra: 0.36, style: 'stardust' },
      light: { haze: '76,178,118', h0: 0.12, h1: 0.04, speck: '198,162,36', sa: 0.85, branch: '66,162,108', ba: 0.4, rim: '98,186,124', ra: 0.36, style: 'stardust' },
    },
    rain: {
      dark: { haze: '156,204,242', h0: 0.13, h1: 0.05, speck: '210,234,255', sa: 0.75, branch: '205,232,255', ba: 0.95, rim: '192,226,255', ra: 0.4, style: 'droplets' },
      light: { haze: '86,144,202', h0: 0.14, h1: 0.05, speck: '66,124,184', sa: 0.7, branch: '66,126,188', ba: 0.9, rim: '82,142,204', ra: 0.42, style: 'droplets' },
    },
    autumn: {
      dark: { haze: '248,166,88', h0: 0.14, h1: 0.05, speck: '255,204,128', sa: 0.9, branch: '246,158,76', ba: 0.9, rim: '255,192,116', ra: 0.42, style: 'fern' },
      light: { haze: '214,116,38', h0: 0.13, h1: 0.045, speck: '194,96,24', sa: 0.8, branch: '188,92,26', ba: 0.88, rim: '216,122,42', ra: 0.42, style: 'fern' },
    },
    fireworks: {
      dark: { haze: '255,190,96', h0: 0.14, h1: 0.05, speck: '255,216,122', sa: 1.05, branch: '255,126,112', ba: 0.7, rim: '255,208,118', ra: 0.45, style: 'stardust' },
      light: { haze: '222,126,32', h0: 0.13, h1: 0.045, speck: '204,96,28', sa: 0.9, branch: '206,68,62', ba: 0.7, rim: '220,136,42', ra: 0.44, style: 'stardust' },
    },
    osmanthus: {
      dark: { haze: '248,236,192', h0: 0.16, h1: 0.06, speck: '252,216,118', sa: 0.95, branch: '248,224,148', ba: 0.6, rim: '250,236,184', ra: 0.46, style: 'moon' },
      light: { haze: '216,174,64', h0: 0.14, h1: 0.05, speck: '196,144,24', sa: 0.85, branch: '198,150,36', ba: 0.55, rim: '212,168,54', ra: 0.42, style: 'moon' },
    },
    ember: {
      dark: { haze: '255,112,48', h0: 0.15, h1: 0.055, speck: '255,176,84', sa: 1.0, branch: '255,126,64', ba: 0.6, rim: '255,148,74', ra: 0.46, style: 'stardust' },
      light: { haze: '224,84,28', h0: 0.13, h1: 0.045, speck: '208,78,24', sa: 0.88, branch: '214,88,34', ba: 0.55, rim: '228,104,42', ra: 0.42, style: 'stardust' },
    },
    aurora: {
      dark: { haze: '92,238,208', h0: 0.15, h1: 0.06, speck: '164,196,255', sa: 0.7, branch: '154,132,255', ba: 0.75, rim: '112,242,218', ra: 0.52, style: 'aurora' },
      light: { haze: '36,168,156', h0: 0.14, h1: 0.05, speck: '96,118,222', sa: 0.65, branch: '118,86,214', ba: 0.7, rim: '48,176,164', ra: 0.48, style: 'aurora' },
    },
    circuit: {
      dark: { haze: '76,206,255', h0: 0.12, h1: 0.045, speck: '132,226,255', sa: 0.85, branch: '96,214,255', ba: 1.0, rim: '116,226,255', ra: 0.46, style: 'circuit' },
      light: { haze: '24,126,212', h0: 0.12, h1: 0.045, speck: '20,112,196', sa: 0.8, branch: '22,118,204', ba: 0.95, rim: '34,132,218', ra: 0.46, style: 'circuit' },
    },
    halloween: {
      dark: { haze: '168,85,247', h0: 0.14, h1: 0.05, speck: '216,180,254', sa: 0.7, branch: '226,232,240', ba: 0.72, rim: '192,132,252', ra: 0.42, style: 'web' },
      light: { haze: '126,34,206', h0: 0.12, h1: 0.04, speck: '147,51,234', sa: 0.65, branch: '100,116,139', ba: 0.7, rim: '147,51,234', ra: 0.38, style: 'web' },
    },
    qixi: {
      dark: { haze: '244,114,182', h0: 0.13, h1: 0.05, speck: '196,224,255', sa: 0.95, branch: '249,168,212', ba: 0.7, rim: '244,144,196', ra: 0.44, style: 'stardust' },
      light: { haze: '219,39,119', h0: 0.11, h1: 0.04, speck: '99,102,241', sa: 0.8, branch: '219,39,119', ba: 0.65, rim: '219,70,136', ra: 0.4, style: 'stardust' },
    },
    ink: {
      dark: { haze: '148,163,184', h0: 0.13, h1: 0.05, speck: '203,213,225', sa: 0.55, branch: '203,213,225', ba: 0.65, rim: '226,232,240', ra: 0.34, style: 'ink' },
      light: { haze: '51,65,85', h0: 0.14, h1: 0.05, speck: '71,85,105', sa: 0.6, branch: '30,41,59', ba: 0.72, rim: '71,85,105', ra: 0.36, style: 'ink' },
    },
    dandelion: {
      dark: { haze: '226,232,240', h0: 0.12, h1: 0.04, speck: '248,250,252', sa: 0.75, branch: '226,232,240', ba: 0.5, rim: '241,245,249', ra: 0.38, style: 'stardust' },
      light: { haze: '100,116,139', h0: 0.11, h1: 0.04, speck: '100,116,139', sa: 0.65, branch: '100,116,139', ba: 0.5, rim: '148,163,184', ra: 0.36, style: 'stardust' },
    },
    prism: {
      dark: { haze: '147,197,253', h0: 0.12, h1: 0.045, speck: '244,180,255', sa: 0.65, branch: '165,243,252', ba: 0.8, rim: '224,231,255', ra: 0.5, style: 'prism' },
      light: { haze: '96,165,250', h0: 0.12, h1: 0.045, speck: '192,132,252', sa: 0.6, branch: '56,189,248', ba: 0.75, rim: '129,140,248', ra: 0.45, style: 'prism' },
    },
    caustics: {
      dark: { haze: '56,189,248', h0: 0.14, h1: 0.05, speck: '186,230,253', sa: 0.6, branch: '125,211,252', ba: 0.8, rim: '125,211,252', ra: 0.44, style: 'caustics' },
      light: { haze: '14,116,184', h0: 0.13, h1: 0.045, speck: '2,132,199', sa: 0.6, branch: '14,165,233', ba: 0.75, rim: '14,165,233', ra: 0.42, style: 'caustics' },
    },
    film: {
      dark: { haze: '251,146,60', h0: 0.18, h1: 0.07, speck: '254,215,170', sa: 0.55, branch: '249,115,22', ba: 0.4, rim: '253,186,116', ra: 0.38, style: 'leak' },
      light: { haze: '234,88,12', h0: 0.15, h1: 0.055, speck: '194,65,12', sa: 0.45, branch: '234,88,12', ba: 0.35, rim: '249,115,22', ra: 0.34, style: 'leak' },
    },
    liquid: {
      dark: { haze: '203,213,225', h0: 0.11, h1: 0.04, speck: '248,250,252', sa: 0.4, branch: '226,232,240', ba: 0.9, rim: '248,250,252', ra: 0.65, style: 'aurora' },
      light: { haze: '100,116,139', h0: 0.11, h1: 0.04, speck: '71,85,105', sa: 0.4, branch: '71,85,105', ba: 0.85, rim: '51,65,85', ra: 0.55, style: 'aurora' },
    },
    wave: {
      dark: { haze: '96,165,250', h0: 0.1, h1: 0.035, speck: '147,197,253', sa: 0.45, branch: '96,165,250', ba: 0.5, rim: '147,197,253', ra: 0.42, style: 'aurora' },
      light: { haze: '37,99,235', h0: 0.1, h1: 0.035, speck: '59,130,246', sa: 0.45, branch: '37,99,235', ba: 0.5, rim: '59,130,246', ra: 0.4, style: 'aurora' },
    },
    sand: {
      dark: { haze: '245,196,112', h0: 0.13, h1: 0.05, speck: '253,224,148', sa: 0.95, branch: '234,179,8', ba: 0.5, rim: '250,204,116', ra: 0.4, style: 'stardust' },
      light: { haze: '180,126,38', h0: 0.12, h1: 0.045, speck: '161,98,7', sa: 0.85, branch: '161,98,7', ba: 0.5, rim: '202,138,4', ra: 0.38, style: 'stardust' },
    },
    cat: {
      dark: { haze: '244,184,134', h0: 0.1, h1: 0.035, speck: '254,215,170', sa: 0.45, branch: '251,191,36', ba: 0.4, rim: '253,211,164', ra: 0.36, style: 'stardust' },
      light: { haze: '180,112,56', h0: 0.09, h1: 0.035, speck: '161,98,7', sa: 0.4, branch: '161,98,7', ba: 0.4, rim: '180,112,56', ra: 0.34, style: 'stardust' },
    },
    grass: {
      dark: { haze: '74,222,128', h0: 0.12, h1: 0.045, speck: '134,239,172', sa: 0.6, branch: '74,222,128', ba: 0.75, rim: '134,239,172', ra: 0.4, style: 'twig' },
      light: { haze: '22,163,74', h0: 0.12, h1: 0.045, speck: '21,128,61', sa: 0.55, branch: '22,163,74', ba: 0.7, rim: '34,197,94', ra: 0.38, style: 'twig' },
    },
    constellation: {
      dark: { haze: '99,102,241', h0: 0.16, h1: 0.06, speck: '224,231,255', sa: 0.95, branch: '186,230,253', ba: 0.8, rim: '165,180,252', ra: 0.48, style: 'starfield' },
      light: { haze: '79,70,229', h0: 0.13, h1: 0.045, speck: '67,56,202', sa: 0.78, branch: '79,70,229', ba: 0.72, rim: '99,102,241', ra: 0.42, style: 'starfield' },
    },
    constellation_v2: {
      dark: { haze: '99,102,241', h0: 0.16, h1: 0.06, speck: '224,231,255', sa: 0.95, branch: '186,230,253', ba: 0.8, rim: '165,180,252', ra: 0.48, style: 'starfield' },
      light: { haze: '79,70,229', h0: 0.13, h1: 0.045, speck: '67,56,202', sa: 0.78, branch: '79,70,229', ba: 0.72, rim: '99,102,241', ra: 0.42, style: 'starfield' },
    },
    solar: {
      dark: { haze: '251,191,36', h0: 0.14, h1: 0.05, speck: '254,240,138', sa: 0.75, branch: '253,186,116', ba: 0.75, rim: '252,211,77', ra: 0.44, style: 'solar_orbit' },
      light: { haze: '217,119,6', h0: 0.13, h1: 0.045, speck: '180,83,9', sa: 0.68, branch: '217,119,6', ba: 0.7, rim: '217,119,6', ra: 0.4, style: 'solar_orbit' },
    },
    breath: {
      dark: { haze: '94,234,212', h0: 0.14, h1: 0.05, speck: '153,246,228', sa: 0.45, branch: '94,234,212', ba: 0.5, rim: '153,246,228', ra: 0.44, style: 'moon' },
      light: { haze: '13,148,136', h0: 0.13, h1: 0.045, speck: '15,118,110', sa: 0.45, branch: '13,148,136', ba: 0.5, rim: '20,184,166', ra: 0.42, style: 'moon' },
    },
    momentum: {
      dark: { haze: '56,189,248', h0: 0.13, h1: 0.05, speck: '250,204,21', sa: 0.75, branch: '52,211,153', ba: 0.65, rim: '125,211,252', ra: 0.44, style: 'aurora' },
      light: { haze: '2,132,199', h0: 0.12, h1: 0.045, speck: '217,119,6', sa: 0.7, branch: '5,150,105', ba: 0.6, rim: '14,165,233', ra: 0.42, style: 'aurora' },
    },
    prism_classic: {
      dark: { haze: '147,197,253', h0: 0.12, h1: 0.045, speck: '244,180,255', sa: 0.65, branch: '165,243,252', ba: 0.8, rim: '224,231,255', ra: 0.5, style: 'prism_classic' },
      light: { haze: '96,165,250', h0: 0.12, h1: 0.045, speck: '192,132,252', sa: 0.6, branch: '56,189,248', ba: 0.75, rim: '129,140,248', ra: 0.45, style: 'prism_classic' },
    },
    constellation_classic: {
      dark: { haze: '129,140,248', h0: 0.13, h1: 0.05, speck: '224,231,255', sa: 0.9, branch: '165,180,252', ba: 0.65, rim: '165,180,252', ra: 0.44, style: 'stardust' },
      light: { haze: '79,70,229', h0: 0.12, h1: 0.045, speck: '67,56,202', sa: 0.75, branch: '79,70,229', ba: 0.6, rim: '99,102,241', ra: 0.4, style: 'stardust' },
    },
  };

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
    if (map.size >= 24) {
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
      const raw = [];
      for (let x = radius - 2; x < 150 * scale; x += 9 + rand() * 7) {
        raw.push({ x, y: 0, a: Math.PI / 2 + (rand() - 0.5) * 0.9, d: x });
      }
      for (let y = radius - 2; y < 84 * scale + 12; y += 9 + rand() * 7) {
        raw.push({ x: 0, y, a: (rand() - 0.5) * 0.9, d: y * 1.7 });
      }
      for (let i = 0; i < 2; i++) {
        const ang = Math.PI + ((i + 0.5) / 2) * (Math.PI / 2);
        raw.push({
          x: radius + Math.cos(ang) * radius,
          y: radius + Math.sin(ang) * radius,
          a: ang + Math.PI + (rand() - 0.5) * 0.4,
          d: 30 * scale,
        });
      }
      ferns = raw.map((f, idx) => {
        const near = 1 - clamp01(f.d / (150 * scale));
        const len = (5 + 24 * Math.pow(near, 1.3)) * Math.pow(scale, 0.5) * (0.6 + rand() * 0.7);
        return { seed: seed * 13 + idx * 101, x: f.x, y: f.y, a: f.a, len, near, baseAlpha: 0.1 + 0.3 * near };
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

  function drawCircuitTraces(ctx, seed, scale, grow, palette) {
    const rand = createRng(seed + 303);
    const count = Math.max(5, Math.round(12 * scale));
    ctx.strokeStyle = `rgb(${palette.branch})`;
    ctx.fillStyle = `rgb(${palette.branch})`;
    for (let i = 0; i < count; i++) {
      const fromTop = i % 2 === 0;
      let x = fromTop ? 14 + rand() * 115 * scale : 2;
      let y = fromTop ? 2 : 14 + rand() * 72 * scale;
      let angle = fromTop ? Math.PI / 2 : 0;
      const segs = 2 + Math.floor(rand() * 3);
      const baseAlpha = (0.14 + rand() * 0.24) * palette.ba * grow;
      ctx.globalAlpha = clamp01(baseAlpha);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < segs; s++) {
        const segLen = (10 + rand() * 24) * scale * grow;
        x += Math.cos(angle) * segLen;
        y += Math.sin(angle) * segLen;
        ctx.lineTo(x, y);
        angle += (rand() > 0.5 ? 1 : -1) * (Math.PI / 4);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDroplets(ctx, seed, span, grow, palette) {
    const rand = createRng(seed + 505);
    const count = Math.round(18 * (span / 175) + 6);
    for (let i = 0; i < count; i++) {
      const dist = Math.pow(rand(), 1.3) * span * 0.85;
      const ang = (rand() * Math.PI) / 2;
      const x = Math.cos(ang) * dist;
      const y = Math.sin(ang) * dist;
      const r = 1.4 + rand() * 2.8;
      const alpha = clamp01((1 - dist / span) * (0.28 + rand() * 0.32) * grow);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgba(${palette.branch}, 0.28)`;
      ctx.strokeStyle = `rgba(${palette.rim}, 0.72)`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 水珠高光点
      ctx.fillStyle = `rgba(255,255,255,${0.65 * alpha})`;
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.32, Math.max(0.5, r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }


  function drawSpiderWeb(ctx, scale, grow, palette) {
    const rMax = 88 * scale * grow;
    if (rMax < 6) return;
    ctx.strokeStyle = `rgba(${palette.branch},${0.34 * palette.ba * grow})`;
    ctx.lineWidth = 0.7;
    const rays = 6;
    for (let i = 0; i <= rays; i++) {
      const a = (i / rays) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rMax, Math.sin(a) * rMax);
      ctx.stroke();
    }
    for (let ring = 1; ring <= 4; ring++) {
      const rr = (rMax * ring) / 4;
      ctx.beginPath();
      for (let i = 0; i <= rays; i++) {
        const a = (i / rays) * (Math.PI / 2);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawInkBlots(ctx, seed, span, grow, palette) {
    const rand = createRng(seed + 707);
    for (let i = 0; i < 8; i++) {
      const d = rand() * span * 0.65;
      const a = rand() * (Math.PI / 2);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const r = (6 + rand() * 18) * grow;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${palette.branch},${0.18 * grow})`);
      g.addColorStop(0.6, `rgba(${palette.branch},${0.06 * grow})`);
      g.addColorStop(1, `rgba(${palette.branch},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStarfieldCorner(ctx, seed, span, grow, palette) {
    const rand = createRng(seed + 809);
    // 极细天文星图经纬弧
    ctx.strokeStyle = `rgba(${palette.branch},${0.18 * grow})`;
    ctx.lineWidth = 0.65;
    for (let i = 1; i <= 3; i++) {
      const r = span * (0.24 * i);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.06, Math.PI / 2 - 0.06);
      ctx.stroke();
    }
    // 3 颗带微型十字星芒的角星
    for (let i = 0; i < 3; i++) {
      const d = (22 + rand() * 68) * (span / 175);
      const a = 0.2 + rand() * (Math.PI / 2 - 0.4);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      const sz = (3.5 + rand() * 3.5) * grow;
      const g = ctx.createRadialGradient(x, y, 0, x, y, sz * 1.9);
      g.addColorStop(0, `rgba(${palette.speck},${0.65 * grow})`);
      g.addColorStop(1, `rgba(${palette.speck},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, sz * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(${palette.speck},${0.7 * grow})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x - sz, y); ctx.lineTo(x + sz, y);
      ctx.moveTo(x, y - sz); ctx.lineTo(x, y + sz);
      ctx.stroke();
    }
  }

  function drawPrismCaustics(ctx, style, span, grow, palette) {
    if (style === 'prism') {
      // 平滑斜向光学色散渐变光幕（无生硬色块）
      const pg = ctx.createLinearGradient(0, 0, span * 0.85, span * 0.72);
      pg.addColorStop(0, `rgba(255,255,255,${0.14 * grow})`);
      pg.addColorStop(0.18, `rgba(56,189,248,${0.16 * grow})`);
      pg.addColorStop(0.38, `rgba(167,139,250,${0.14 * grow})`);
      pg.addColorStop(0.58, `rgba(244,114,182,${0.12 * grow})`);
      pg.addColorStop(0.76, `rgba(250,204,21,${0.09 * grow})`);
      pg.addColorStop(1, 'rgba(52,211,153,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(0, 0, span, span);
      // 青/粉双色错位微光边
      ctx.strokeStyle = `rgba(56,189,248,${0.32 * grow})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(span * 0.85, 1.5); ctx.lineTo(14, 1.5); ctx.stroke();
      ctx.strokeStyle = `rgba(244,114,182,${0.28 * grow})`;
      ctx.beginPath(); ctx.moveTo(1.5, 14); ctx.lineTo(1.5, span * 0.7); ctx.stroke();
    } else if (style === 'prism_classic') {
      const cols = ['rgba(244,114,182,0.12)', 'rgba(250,204,21,0.1)', 'rgba(52,211,153,0.11)', 'rgba(56,189,248,0.12)', 'rgba(167,139,250,0.12)'];
      for (let i = 0; i < cols.length; i++) {
        ctx.fillStyle = cols[i];
        ctx.globalAlpha = clamp01(grow);
        ctx.beginPath();
        ctx.moveTo(i * 14, 0);
        ctx.lineTo(i * 14 + 24, 0);
        ctx.lineTo(0, i * 14 + 24);
        ctx.lineTo(0, i * 14);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === 'caustics') {
      ctx.strokeStyle = `rgba(${palette.branch},${0.24 * grow})`;
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 5; i++) {
        const r = (18 + i * 18) * grow;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI / 2; a += 0.15) {
          const rr = r + Math.sin(a * 6 + i * 1.4) * 5;
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (style === 'leak') {
      const lg = ctx.createRadialGradient(0, 0, 0, 12, 12, span * 0.9);
      lg.addColorStop(0, `rgba(${palette.haze},${0.24 * grow})`);
      lg.addColorStop(0.45, `rgba(253,186,116,${0.1 * grow})`);
      lg.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, span, span);
    }
  }

  function drawCornerEffect(ctx, ox, oy, sx, sy, scale, seed, grow, radius, palette) {
    const span = 175 * scale * (0.25 + 0.75 * grow);
    if (span <= 1) return;
    const clampedRadius = Math.max(1, Math.min(radius, span));
    const { specks, ferns } = getFrostGeometry(seed, scale, clampedRadius);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(sx, sy);

    // 1. 角落径向氛围雾
    const hazeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, span);
    hazeGrad.addColorStop(0, `rgba(${palette.haze},${palette.h0 * grow})`);
    hazeGrad.addColorStop(0.45, `rgba(${palette.haze},${palette.h1 * grow})`);
    hazeGrad.addColorStop(1, `rgba(${palette.haze},0)`);
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 0, span, span);

    // 2. 月晕 / 极光附加柔光层
    if (palette.style === 'moon') {
      const moonGrad = ctx.createRadialGradient(18 * scale, 18 * scale, 2, 18 * scale, 18 * scale, span * 0.65);
      moonGrad.addColorStop(0, `rgba(${palette.rim},${0.22 * grow})`);
      moonGrad.addColorStop(0.5, `rgba(${palette.haze},${0.08 * grow})`);
      moonGrad.addColorStop(1, `rgba(${palette.haze},0)`);
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, span, span);
    } else if (palette.style === 'aurora') {
      const aGrad = ctx.createLinearGradient(0, 0, span * 0.9, span * 0.6);
      aGrad.addColorStop(0, `rgba(${palette.haze},${0.18 * grow})`);
      aGrad.addColorStop(0.5, `rgba(${palette.branch},${0.12 * grow})`);
      aGrad.addColorStop(1, `rgba(${palette.branch},0)`);
      ctx.fillStyle = aGrad;
      ctx.fillRect(0, 0, span, span);
    }

    // 3. 8 级分桶微粒层（冰晶 / 金箔 / 星尘 / 桂花微粒）
    const speckFactor = palette.style === 'droplets' || palette.style === 'aurora' ? 0.35 : 1;
    const maxSpeckAlpha = 0.35 * palette.sa * grow * speckFactor;
    if (maxSpeckAlpha > 0.002) {
      const buckets = Array.from({ length: 8 }, () => []);
      const step = palette.style === 'stardust' ? 3 : 1;
      for (let i = 0; i < specks.length; i += step) {
        const s = specks[i];
        if (s.d > span) continue;
        const a = (1 - s.d / span) * s.baseAlpha * palette.sa * grow * speckFactor;
        const idx = Math.min(7, Math.floor((a / maxSpeckAlpha) * 8));
        if (idx >= 0) buckets[idx].push(s);
      }
      ctx.fillStyle = `rgb(${palette.speck})`;
      for (let i = 0; i < 8; i++) {
        const list = buckets[i];
        if (!list.length) continue;
        ctx.globalAlpha = clamp01(((i + 0.5) / 8) * maxSpeckAlpha);
        for (const s of list) {
          const sz = palette.style === 'stardust' ? s.size * 1.25 : s.size;
          ctx.fillRect(s.x, s.y, sz, sz);
        }
      }
    }

    // 4. 风格化纹理层
    if (palette.style === 'fern' || palette.style === 'twig') {
      ctx.strokeStyle = `rgb(${palette.branch})`;
      const step = palette.style === 'twig' ? 2 : 1;
      for (let i = 0; i < ferns.length; i += step) {
        const f = ferns[i];
        drawFernBranch(
          ctx,
          f.seed,
          f.x,
          f.y,
          f.a,
          f.len,
          0,
          f.baseAlpha * palette.ba,
          clamp01(grow * 1.7 - (1 - f.near) * 0.7)
        );
      }
    } else if (palette.style === 'circuit') {
      drawCircuitTraces(ctx, seed, scale, grow, palette);
    } else if (palette.style === 'droplets') {
      drawDroplets(ctx, seed, span, grow, palette);
    } else if (palette.style === 'web') {
      drawSpiderWeb(ctx, scale, grow, palette);
    } else if (palette.style === 'ink') {
      drawInkBlots(ctx, seed, span, grow, palette);
    } else if (palette.style === 'starfield') {
      drawStarfieldCorner(ctx, seed, span, grow, palette);
    } else if (palette.style === 'solar_orbit') {
      ctx.strokeStyle = `rgba(${palette.branch},${0.22 * grow})`;
      ctx.lineWidth = 0.75;
      const radii = [0.22, 0.42, 0.64];
      for (let i = 0; i < radii.length; i++) {
        const rr = span * radii[i];
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0.05, Math.PI / 2 - 0.05);
        ctx.stroke();
        const a = 0.35 + i * 0.42;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        ctx.fillStyle = `rgba(${palette.speck},${0.75 * grow})`;
        ctx.beginPath(); ctx.arc(px, py, 1.5 + i * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    } else if (palette.style === 'prism' || palette.style === 'prism_classic' || palette.style === 'caustics' || palette.style === 'leak') {
      drawPrismCaustics(ctx, palette.style, span, grow, palette);
    }

    // 5. 贴合圆角的高光边缘线
    ctx.globalAlpha = 1;
    const rimGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, span * 0.9);
    rimGrad.addColorStop(0, `rgba(${palette.rim},${palette.ra * grow})`);
    rimGrad.addColorStop(1, `rgba(${palette.rim},0)`);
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

  function renderCorner({ ctx, width, height, grow, topRightRadius = 20, bottomLeftRadius = 20, themeId, isLight }) {
    ctx.clearRect(0, 0, width, height);
    if (grow < 0.01 || width <= 0 || height <= 0) return;
    const scale = Math.min(1, (width * 0.92) / FROST_MAX_SPAN);
    if (scale <= 0) return;
    const conf = CORNER_PALETTES[themeId] || CORNER_PALETTES.snow;
    const palette = isLight ? conf.light : conf.dark;
    drawCornerEffect(ctx, width, 0, -1, 1, scale, 7, grow, topRightRadius, palette);
    drawCornerEffect(ctx, 0, height, 1, -1, 0.36 * scale, 23, grow, bottomLeftRadius, palette);
  }

  // ============================================================================
  // 4. 顶部动态粒子引擎工厂（10 套独立物理与绘制逻辑）
  // ============================================================================

  // 4.1 原版冬雪引擎（100% 保留官方算法）
  function createSnowTopEngine() {
    const DARK = {
      flakeRgb: '255,255,255', flakeAlphaScale: 1, puffRgb: '255,255,255', puffAlphaScale: 0.85,
      driftTopRgba: 'rgba(255,255,255,0.98)', driftBottomRgba: 'rgba(206,224,246,0.95)', driftStrokeRgba: '',
    };
    const LIGHT = {
      flakeRgb: '110,162,218', flakeAlphaScale: 0.85, puffRgb: '92,152,216', puffAlphaScale: 0.78,
      driftTopRgba: 'rgba(235,245,255,0.98)', driftBottomRgba: 'rgba(168,204,240,0.92)', driftStrokeRgba: 'rgba(92,152,216,0.38)',
    };
    const rand = createRng(5);
    const flakes = [];
    const puffs = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let snowHeight = new Float32Array(0), cornerDrop = new Float32Array(0);
    let pathDirty = true, cachedPath = null, cachedGrad = null, cachedGradCtx = null, cachedGradPal = null, cachedGradY = -1;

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
        canvasW = w; canvasH = h; ridge = r;
        const len = Math.max(2, Math.round(ridge.w));
        if (len !== snowHeight.length) {
          snowHeight = new Float32Array(len);
          cornerDrop = buildCornerDropArray(len);
          for (let i = 0; i < len; i++) {
            const edgeFade = clamp01((Math.min(i, len - 1 - i) - 16) / 22);
            snowHeight[i] = Math.max(0.3, 1.6 + 1.1 * Math.sin(i * 0.045 + 1) + 0.7 * Math.sin(i * 0.13 + 4) + 0.4 * Math.sin(i * 0.31)) * edgeFade;
          }
        }
        pathDirty = true;
        if (flakes.length === 0 && canvasW > 0 && canvasH > 0) {
          for (let i = 0; i < 34; i++) flakes.push(resetFlake({}, false));
        }
      },
      puff(count, decay) {
        const len = snowHeight.length;
        if (len <= 24) return;
        for (let i = 0; i < len; i++) snowHeight[i] *= decay;
        pathDirty = true;
        for (let i = 0; i < count; i++) {
          const idx = 12 + Math.floor(rand() * (len - 24));
          puffs.push({ x: ridge.x + idx, y: ridge.y + cornerDrop[idx] - 2, vx: (rand() - 0.5) * 46, vy: -(8 + rand() * 30), life: 0, max: 0.7 + rand() * 0.6, r: 0.7 + rand() * 0.9 });
        }
      },
      hasActivePuffs() { return puffs.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        const pal = isLight ? LIGHT : DARK;
        const len = snowHeight.length;
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0 || len <= 32) return;

        if (dt > 0) {
          ctx.fillStyle = `rgb(${pal.flakeRgb})`;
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
                    if (nextH > snowHeight[k]) { snowHeight[k] = nextH; grew = true; }
                  }
                }
                if (grew) pathDirty = true;
                resetFlake(f, true);
                continue;
              }
            }
            if (f.y > canvasH + 4) resetFlake(f, true);
            const alpha = f.a * pal.flakeAlphaScale * clamp01(f.y / 22) * (f.y > ridge.y + 4 ? clamp01(1 - (f.y - (ridge.y + 4)) / 18) : 1);
            if (alpha > 0.01) {
              ctx.globalAlpha = clamp01(alpha);
              ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        if (puffs.length > 0) {
          ctx.fillStyle = `rgb(${pal.puffRgb})`;
          for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i];
            p.life += dt;
            if (p.life > p.max) { puffs.splice(i, 1); continue; }
            p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            ctx.globalAlpha = clamp01(pal.puffAlphaScale * (1 - p.life / p.max));
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        if (pathDirty || !cachedPath) {
          const path = new Path2D();
          path.moveTo(ridge.x + 16, ridge.y + cornerDrop[16] + 0.6);
          for (let i = 16; i < len - 16; i++) path.lineTo(ridge.x + i, ridge.y + cornerDrop[i] - snowHeight[i]);
          for (let i = len - 16 - 1; i >= 16; i--) path.lineTo(ridge.x + i, ridge.y + cornerDrop[i] + 0.6);
          path.closePath();
          cachedPath = path; pathDirty = false;
        }
        if (!cachedGrad || cachedGradCtx !== ctx || cachedGradPal !== pal || cachedGradY !== ridge.y) {
          const grad = ctx.createLinearGradient(0, ridge.y - 6, 0, ridge.y + 3);
          grad.addColorStop(0, pal.driftTopRgba); grad.addColorStop(1, pal.driftBottomRgba);
          cachedGrad = grad; cachedGradCtx = ctx; cachedGradPal = pal; cachedGradY = ridge.y;
        }
        ctx.fillStyle = cachedGrad;
        ctx.fill(cachedPath);
        if (pal.driftStrokeRgba) { ctx.strokeStyle = pal.driftStrokeRgba; ctx.lineWidth = 0.75; ctx.stroke(cachedPath); }
      },
    };
  }

  // 4.2 樱花 / 落叶 / 桂花通用飘落与顶边停驻引擎
  function createPetalLeafTopEngine(kind) {
    const rand = createRng(kind === 'sakura' ? 19 : kind === 'autumn' ? 37 : 61);
    const items = [];
    const settled = [];
    const gusts = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let cornerDrop = new Float32Array(0);

    const cfg = {
      sakura: {
        count: 20, maxSettled: 16,
        colorsDark: ['#ffd6e6', '#ffb8d2', '#fff0f6', '#ffa3c4'],
        colorsLight: ['#f472a4', '#ec488a', '#fb9fc0', '#e1558c'],
        rx: [2.2, 3.6], ry: [1.1, 1.9], vy: [12, 22], vxBase: 7,
      },
      autumn: {
        count: 16, maxSettled: 14,
        colorsDark: ['#f59e0b', '#fb923c', '#facc15', '#ef4444'],
        colorsLight: ['#d97706', '#ea580c', '#ca8a04', '#dc2626'],
        rx: [2.8, 4.4], ry: [1.5, 2.5], vy: [14, 24], vxBase: 9,
      },
      osmanthus: {
        count: 28, maxSettled: 24,
        colorsDark: ['#fde68a', '#fcd34d', '#fef3c7', '#fbbf24'],
        colorsLight: ['#d97706', '#eab308', '#ca8a04', '#f59e0b'],
        rx: [1.1, 1.8], ry: [1.1, 1.8], vy: [11, 19], vxBase: 5,
      },
    }[kind];

    function resetItem(p, fromTop) {
      p.x = rand() * canvasW;
      p.y = fromTop ? -6 : rand() * Math.max(1, ridge.y);
      p.vy = cfg.vy[0] + rand() * (cfg.vy[1] - cfg.vy[0]);
      p.vx = cfg.vxBase * (0.4 + rand() * 0.9);
      p.rx = cfg.rx[0] + rand() * (cfg.rx[1] - cfg.rx[0]);
      p.ry = cfg.ry[0] + rand() * (cfg.ry[1] - cfg.ry[0]);
      p.rot = rand() * Math.PI * 2;
      p.vrot = (rand() - 0.5) * 2.4;
      p.flip = rand() * Math.PI * 2;
      p.vflip = 1.4 + rand() * 2.2;
      p.sw = 0.7 + rand() * 1.1;
      p.ph = rand() * 6.28;
      p.ci = Math.floor(rand() * 4);
      p.a = 0.5 + rand() * 0.42;
      return p;
    }

    function drawShape(ctx, x, y, rx, ry, rot, flipScale, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(flipScale))));
      ctx.globalAlpha = clamp01(alpha);
      ctx.fillStyle = color;
      if (kind === 'osmanthus') {
        // 迷你四瓣桂花
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.ellipse(rx * 0.65, 0, rx * 0.65, ry * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        const len = Math.max(2, Math.round(ridge.w));
        if (len !== cornerDrop.length) {
          cornerDrop = buildCornerDropArray(len);
          settled.length = 0;
          const initCount = Math.min(cfg.maxSettled, Math.max(4, Math.floor(len / 55)));
          for (let i = 0; i < initCount; i++) {
            const idx = 22 + Math.floor(rand() * Math.max(1, len - 44));
            settled.push({
              idx, rx: cfg.rx[0] + rand() * (cfg.rx[1] - cfg.rx[0]),
              ry: cfg.ry[0] + rand() * (cfg.ry[1] - cfg.ry[0]),
              rot: (rand() - 0.5) * 0.8, ci: Math.floor(rand() * 4), a: 0.72 + rand() * 0.25,
            });
          }
        }
        if (items.length === 0 && canvasW > 0 && canvasH > 0) {
          for (let i = 0; i < cfg.count; i++) items.push(resetItem({}, false));
        }
      },
      puff(count, decay) {
        const blowAll = decay < 0.2;
        const take = blowAll ? settled.length : Math.min(settled.length, Math.max(1, Math.round(count / 2)));
        for (let i = 0; i < take; i++) {
          const s = settled.splice(Math.floor(rand() * settled.length), 1)[0];
          if (!s) continue;
          const drop = cornerDrop[s.idx] || 0;
          gusts.push({
            x: ridge.x + s.idx, y: ridge.y + drop - 1.5,
            vx: (blowAll ? 38 : 16) + rand() * 45 * (rand() > 0.35 ? 1 : -1),
            vy: -(16 + rand() * 34),
            rx: s.rx, ry: s.ry, rot: s.rot, vrot: (rand() - 0.5) * 6,
            flip: rand() * 6, ci: s.ci, life: 0, max: 0.8 + rand() * 0.7,
          });
        }
      },
      hasActivePuffs() { return gusts.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        const colors = isLight ? cfg.colorsLight : cfg.colorsDark;
        const len = cornerDrop.length;
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0 || len <= 32) return;

        // 停驻在顶边的花瓣/叶片
        for (const s of settled) {
          const drop = cornerDrop[s.idx] || 0;
          drawShape(ctx, ridge.x + s.idx, ridge.y + drop - 0.8, s.rx, s.ry, s.rot, 0.3, colors[s.ci], s.a);
        }

        // 飘落中的花瓣/叶片
        if (dt > 0) {
          for (const p of items) {
            const prevY = p.y;
            p.y += p.vy * dt;
            p.x += (p.vx + Math.sin(timeSec * p.sw + p.ph) * 14) * dt;
            p.rot += p.vrot * dt;
            p.flip += p.vflip * dt;
            if (p.x > canvasW + 8) p.x = -6;
            if (p.x < -8) p.x = canvasW + 6;
            const idx = Math.round(p.x - ridge.x);
            if (idx > 18 && idx < len - 18) {
              const sy = ridge.y + cornerDrop[idx];
              if (prevY < sy && p.y >= sy) {
                if (settled.length < cfg.maxSettled && rand() < 0.55) {
                  settled.push({ idx, rx: p.rx, ry: p.ry, rot: (rand() - 0.5) * 0.7, ci: p.ci, a: 0.75 + rand() * 0.22 });
                }
                resetItem(p, true);
                continue;
              }
            }
            if (p.y > canvasH + 6) resetItem(p, true);
            const alpha = p.a * clamp01(p.y / 22) * (p.y > ridge.y + 4 ? clamp01(1 - (p.y - (ridge.y + 4)) / 18) : 1);
            if (alpha > 0.01) drawShape(ctx, p.x, p.y, p.rx, p.ry, p.rot, p.flip, colors[p.ci], alpha);
          }
        }

        // 吹散粒子
        for (let i = gusts.length - 1; i >= 0; i--) {
          const g = gusts[i];
          g.life += dt;
          if (g.life > g.max) { gusts.splice(i, 1); continue; }
          g.vy += 32 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.rot += g.vrot * dt;
          g.flip += 5 * dt;
          drawShape(ctx, g.x, g.y, g.rx, g.ry, g.rot, g.flip, colors[g.ci], 0.9 * (1 - g.life / g.max));
        }
      },
    };
  }

  // 4.3 夏夜萤火虫引擎
  function createFireflyTopEngine() {
    const rand = createRng(73);
    const flies = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let scatterTimer = 0;

    function makeFly() {
      return {
        x: rand() * canvasW, y: 12 + rand() * Math.max(10, ridge.y - 16),
        vx: (rand() - 0.5) * 18, vy: (rand() - 0.5) * 10,
        r: 1.2 + rand() * 1.4, ph: rand() * 6.28, freq: 1.6 + rand() * 2.2,
        warm: rand() > 0.35,
      };
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (flies.length === 0 && canvasW > 0) {
          for (let i = 0; i < 18; i++) flies.push(makeFly());
        }
      },
      puff(_count, decay) {
        scatterTimer = decay < 0.2 ? 1.0 : 0.35;
        for (const f of flies) {
          if (decay < 0.2) {
            f.vy -= 26 + rand() * 24;
            f.vx += (rand() - 0.5) * 40;
          } else {
            f.vx += (f.x < canvasW / 2 ? -1 : 1) * (10 + rand() * 14);
          }
        }
      },
      hasActivePuffs() { return scatterTimer > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0) return;
        if (scatterTimer > 0) scatterTimer = Math.max(0, scatterTimer - dt);

        for (const f of flies) {
          if (dt > 0) {
            f.vx += (rand() - 0.5) * 24 * dt;
            f.vy += (rand() - 0.5) * 18 * dt;
            f.vx *= 0.98;
            f.vy *= 0.98;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            if (f.x < 10) f.vx += 14 * dt;
            if (f.x > canvasW - 10) f.vx -= 14 * dt;
            if (f.y < 10) f.vy += 12 * dt;
            if (f.y > ridge.y - 4) f.vy -= 14 * dt;
          }
          const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * f.freq + f.ph));
          const boost = scatterTimer > 0 ? 1.25 : 1;
          const rgb = isLight
            ? (f.warm ? '202,138,4' : '22,163,74')
            : (f.warm ? '254,240,138' : '134,239,172');
          const glowR = f.r * 5.2;
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, glowR);
          grad.addColorStop(0, `rgba(${rgb},${clamp01(0.85 * pulse * boost)})`);
          grad.addColorStop(0.35, `rgba(${rgb},${clamp01(0.32 * pulse * boost)})`);
          grad.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    };
  }

  // 4.4 细雨与顶边涟漪水花引擎
  function createRainTopEngine() {
    const rand = createRng(89);
    const drops = [];
    const ripples = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let cornerDrop = new Float32Array(0);

    function resetDrop(d, fromTop) {
      d.x = rand() * (canvasW + 40);
      d.y = fromTop ? -12 : rand() * Math.max(1, ridge.y);
      d.vy = 160 + rand() * 110;
      d.vx = -22 - rand() * 14;
      d.len = 7 + rand() * 8;
      d.a = 0.22 + rand() * 0.32;
      return d;
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        const len = Math.max(2, Math.round(ridge.w));
        if (len !== cornerDrop.length) cornerDrop = buildCornerDropArray(len);
        if (drops.length === 0 && canvasW > 0) {
          for (let i = 0; i < 32; i++) drops.push(resetDrop({}, false));
        }
      },
      puff(count, decay) {
        const len = cornerDrop.length;
        if (len <= 32) return;
        const n = decay < 0.2 ? 14 : Math.min(5, count);
        for (let i = 0; i < n; i++) {
          const idx = 20 + Math.floor(rand() * (len - 40));
          ripples.push({ x: ridge.x + idx, y: ridge.y + cornerDrop[idx], r: 1, maxR: 5 + rand() * 5, life: 0, max: 0.35 + rand() * 0.2 });
        }
      },
      hasActivePuffs() { return ripples.length > 0; },
      stepAndDraw(ctx, _timeSec, dt, isLight) {
        const rgb = isLight ? '59,130,206' : '186,226,255';
        const len = cornerDrop.length;
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0 || len <= 32) return;

        ctx.strokeStyle = `rgb(${rgb})`;
        ctx.lineWidth = 0.85;
        if (dt > 0) {
          for (const d of drops) {
            const prevY = d.y;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            const idx = Math.round(d.x - ridge.x);
            if (idx > 14 && idx < len - 14) {
              const sy = ridge.y + cornerDrop[idx];
              if (prevY < sy && d.y >= sy) {
                ripples.push({ x: d.x, y: sy, r: 0.8, maxR: 3.5 + rand() * 3.5, life: 0, max: 0.28 + rand() * 0.16 });
                resetDrop(d, true);
                continue;
              }
            }
            if (d.y > canvasH + 12 || d.x < -20) resetDrop(d, true);
            const alpha = d.a * clamp01(d.y / 18) * (d.y > ridge.y + 4 ? clamp01(1 - (d.y - (ridge.y + 4)) / 14) : 1);
            if (alpha > 0.01) {
              ctx.globalAlpha = clamp01(alpha);
              ctx.beginPath();
              ctx.moveTo(d.x, d.y);
              ctx.lineTo(d.x - d.vx * (d.len / d.vy), d.y - d.len);
              ctx.stroke();
            }
          }
        }

        // 顶边微型半圆涟漪
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.life += dt;
          if (rp.life > rp.max) { ripples.splice(i, 1); continue; }
          const t = rp.life / rp.max;
          const curR = rp.r + (rp.maxR - rp.r) * t;
          ctx.globalAlpha = clamp01(0.55 * (1 - t));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, curR, Math.PI, 0);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.5 跨年微型烟花与金箔引擎
  function createFireworksTopEngine() {
    const rand = createRng(107);
    const sparks = [];
    const glitters = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let nextBurst = 0.8;
    const COLORS_DARK = ['#fde047', '#fb7185', '#fbbf24', '#f97316', '#38bdf8'];
    const COLORS_LIGHT = ['#d97706', '#e11d48', '#ea580c', '#ca8a04', '#0284c7'];

    function spawnBurst(cx, cy, count = 16) {
      const ci = Math.floor(rand() * 5);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (rand() - 0.5) * 0.25;
        const spd = 24 + rand() * 34;
        sparks.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0, max: 0.55 + rand() * 0.45, ci });
      }
    }

    function resetGlitter(g, fromTop) {
      g.x = rand() * canvasW;
      g.y = fromTop ? -4 : rand() * Math.max(1, ridge.y);
      g.vy = 10 + rand() * 12;
      g.r = 0.7 + rand() * 0.9;
      g.ph = rand() * 6.28;
      g.ci = Math.floor(rand() * 3);
      return g;
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (glitters.length === 0 && canvasW > 0) {
          for (let i = 0; i < 18; i++) glitters.push(resetGlitter({}, false));
        }
      },
      puff(_count, decay) {
        if (canvasW <= 40) return;
        if (decay < 0.2) {
          spawnBurst(canvasW * 0.28, ridge.y - 42, 18);
          spawnBurst(canvasW * 0.72, ridge.y - 48, 18);
        } else if (rand() < 0.35) {
          spawnBurst(36 + rand() * (canvasW - 72), ridge.y - 26 - rand() * 42, 10);
        }
      },
      hasActivePuffs() { return sparks.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        const colors = isLight ? COLORS_LIGHT : COLORS_DARK;
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0) return;

        if (dt > 0) {
          nextBurst -= dt;
          if (nextBurst <= 0) {
            nextBurst = 2.4 + rand() * 2.6;
            spawnBurst(40 + rand() * Math.max(10, canvasW - 80), 22 + rand() * Math.max(10, ridge.y - 42), 14);
          }
          for (const g of glitters) {
            g.y += g.vy * dt;
            g.x += Math.sin(timeSec * 1.4 + g.ph) * 6 * dt;
            if (g.y > ridge.y + 8) resetGlitter(g, true);
            const tw = 0.3 + 0.7 * Math.abs(Math.sin(timeSec * 3.5 + g.ph));
            const alpha = tw * clamp01(g.y / 20) * (g.y > ridge.y ? clamp01(1 - (g.y - ridge.y) / 10) : 1);
            ctx.globalAlpha = clamp01(alpha * 0.75);
            ctx.fillStyle = colors[g.ci];
            ctx.fillRect(g.x, g.y, g.r, g.r);
          }
          ctx.lineWidth = 1.1;
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += dt;
            if (s.life > s.max) { sparks.splice(i, 1); continue; }
            const px = s.x, py = s.y;
            s.vx *= 0.96; s.vy = s.vy * 0.96 + 42 * dt;
            s.x += s.vx * dt; s.y += s.vy * dt;
            ctx.globalAlpha = clamp01(1 - s.life / s.max);
            ctx.strokeStyle = colors[s.ci];
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(s.x, s.y); ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.6 篝火余烬引擎（自顶边向上升腾）
  function createEmberTopEngine() {
    const rand = createRng(131);
    const embers = [];
    const bursts = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };

    function resetEmber(e, fromBottom) {
      e.x = ridge.x + 18 + rand() * Math.max(10, ridge.w - 36);
      e.y = fromBottom ? ridge.y - 1 : ridge.y - rand() * Math.max(10, ridge.y - 10);
      e.vy = -(14 + rand() * 24);
      e.r = 0.7 + rand() * 1.1;
      e.sw = 1.0 + rand() * 1.6;
      e.ph = rand() * 6.28;
      e.life = fromBottom ? 0 : rand() * 2;
      e.max = 1.6 + rand() * 1.8;
      return e;
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (embers.length === 0 && canvasW > 0) {
          for (let i = 0; i < 28; i++) embers.push(resetEmber({}, false));
        }
      },
      puff(count, decay) {
        const n = decay < 0.2 ? 18 : Math.min(4, count);
        for (let i = 0; i < n; i++) {
          bursts.push({
            x: ridge.x + 22 + rand() * Math.max(10, ridge.w - 44),
            y: ridge.y - 1,
            vx: (rand() - 0.5) * 32,
            vy: -(28 + rand() * 44),
            r: 0.9 + rand() * 1.2,
            life: 0, max: 0.7 + rand() * 0.7,
          });
        }
      },
      hasActivePuffs() { return bursts.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || canvasH <= 0) return;

        // 顶边微弱余温光带
        const glow = ctx.createLinearGradient(0, ridge.y - 12, 0, ridge.y + 2);
        glow.addColorStop(0, 'rgba(255,110,40,0)');
        glow.addColorStop(1, isLight ? 'rgba(220,76,20,0.16)' : 'rgba(255,120,48,0.22)');
        ctx.fillStyle = glow;
        ctx.fillRect(ridge.x + 18, ridge.y - 12, Math.max(0, ridge.w - 36), 14);

        const drawDot = (x, y, r, ratio) => {
          const color = isLight
            ? (ratio < 0.4 ? '234,88,12' : '185,28,28')
            : (ratio < 0.4 ? '254,215,102' : '251,113,56');
          ctx.globalAlpha = clamp01((1 - ratio) * 0.9);
          ctx.fillStyle = `rgb(${color})`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        };

        if (dt > 0) {
          for (const e of embers) {
            e.life += dt;
            e.y += e.vy * dt;
            e.x += Math.sin(timeSec * e.sw + e.ph) * 11 * dt;
            if (e.life > e.max || e.y < 2) resetEmber(e, true);
            drawDot(e.x, e.y, e.r, e.life / e.max);
          }
          for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i];
            b.life += dt;
            if (b.life > b.max) { bursts.splice(i, 1); continue; }
            b.x += b.vx * dt; b.y += b.vy * dt; b.vy *= 0.97;
            drawDot(b.x, b.y, b.r, b.life / b.max);
          }
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.7 极光流带引擎
  function createAuroraTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let sweepProgress = -1;
    let speedBoost = 0;

    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff(_count, decay) {
        if (decay < 0.2) sweepProgress = 0;
        else speedBoost = Math.min(1.5, speedBoost + 0.4);
      },
      hasActivePuffs() { return sweepProgress >= 0 || speedBoost > 0.01; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        if (speedBoost > 0) speedBoost = Math.max(0, speedBoost - dt * 1.4);
        if (sweepProgress >= 0) {
          sweepProgress += dt * 1.6;
          if (sweepProgress > 1.2) sweepProgress = -1;
        }

        const t = timeSec * (0.85 + speedBoost * 0.6);
        const layers = isLight
          ? [
              { rgb: '20,184,166', amp: 7, freq: 0.014, phase: 0, h: 30, a: 0.24 },
              { rgb: '99,102,241', amp: 9, freq: 0.011, phase: 2.1, h: 36, a: 0.2 },
            ]
          : [
              { rgb: '52,211,153', amp: 8, freq: 0.014, phase: 0, h: 34, a: 0.34 },
              { rgb: '129,140,248', amp: 10, freq: 0.011, phase: 2.2, h: 40, a: 0.28 },
              { rgb: '56,189,248', amp: 6, freq: 0.018, phase: 4.1, h: 24, a: 0.22 },
            ];

        const x0 = ridge.x + 18;
        const x1 = ridge.x + ridge.w - 18;
        for (const ly of layers) {
          const grad = ctx.createLinearGradient(0, ridge.y - ly.h - 10, 0, ridge.y + 2);
          grad.addColorStop(0, `rgba(${ly.rgb},0)`);
          grad.addColorStop(0.55, `rgba(${ly.rgb},${ly.a})`);
          grad.addColorStop(1, `rgba(${ly.rgb},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x0, ridge.y + 1);
          for (let x = x0; x <= x1; x += 6) {
            const edge = clamp01(Math.min(x - x0, x1 - x) / 36);
            const wave = Math.sin(x * ly.freq + t + ly.phase) * ly.amp + Math.cos(x * ly.freq * 0.6 - t * 0.7) * (ly.amp * 0.5);
            ctx.lineTo(x, ridge.y - (ly.h * 0.65 + wave) * edge);
          }
          ctx.lineTo(x1, ridge.y + 1);
          ctx.closePath();
          ctx.fill();
        }

        // 发送消息时的极光流光扫过
        if (sweepProgress >= 0) {
          const sx = x0 + (x1 - x0) * sweepProgress;
          const sg = ctx.createRadialGradient(sx, ridge.y - 2, 0, sx, ridge.y - 2, 54);
          sg.addColorStop(0, isLight ? 'rgba(14,165,233,0.75)' : 'rgba(167,243,208,0.85)');
          sg.addColorStop(1, 'rgba(167,243,208,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(x0, ridge.y - 28, x1 - x0, 30);
        }
      },
    };
  }

  // 4.8 电路脉冲引擎
  function createCircuitTopEngine() {
    const rand = createRng(157);
    const pulses = [];
    const bits = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };

    function resetBit(b, fromTop) {
      b.x = ridge.x + 20 + rand() * Math.max(10, ridge.w - 40);
      b.y = fromTop ? 4 : rand() * Math.max(10, ridge.y - 8);
      b.vy = 18 + rand() * 22;
      b.a = 0.2 + rand() * 0.4;
      return b;
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (pulses.length === 0 && ridge.w > 40) {
          pulses.push({ x: ridge.x + 24, vx: 65, tail: 28 }, { x: ridge.x + ridge.w - 24, vx: -52, tail: 24 });
        }
        if (bits.length === 0 && canvasW > 0) {
          for (let i = 0; i < 16; i++) bits.push(resetBit({}, false));
        }
      },
      puff(_count, decay) {
        if (ridge.w <= 40) return;
        const cx = ridge.x + ridge.w / 2;
        if (decay < 0.2) {
          pulses.push({ x: cx, vx: 190, tail: 46, once: true }, { x: cx, vx: -190, tail: 46, once: true });
        } else {
          pulses.push({ x: ridge.x + 20 + rand() * (ridge.w - 40), vx: (rand() > 0.5 ? 1 : -1) * 120, tail: 26, once: true });
        }
      },
      hasActivePuffs() { return pulses.some((p) => p.once); },
      stepAndDraw(ctx, _timeSec, dt, isLight) {
        const rgb = isLight ? '14,116,204' : '56,214,255';
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;

        const x0 = ridge.x + 18;
        const x1 = ridge.x + ridge.w - 18;

        // 顶边极细电路基准线
        ctx.strokeStyle = `rgba(${rgb},${isLight ? 0.22 : 0.26})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, ridge.y); ctx.lineTo(x1, ridge.y); ctx.stroke();

        // 微弱像素点雨
        ctx.fillStyle = `rgb(${rgb})`;
        if (dt > 0) {
          for (const b of bits) {
            b.y += b.vy * dt;
            if (b.y > ridge.y - 2) resetBit(b, true);
            ctx.globalAlpha = clamp01(b.a * clamp01(b.y / 20) * clamp01((ridge.y - b.y) / 14));
            ctx.fillRect(Math.round(b.x), Math.round(b.y), 1.5, 3.2);
          }
        }

        // 沿顶边巡航的脉冲光点
        for (let i = pulses.length - 1; i >= 0; i--) {
          const p = pulses[i];
          if (dt > 0) p.x += p.vx * dt;
          if (p.x > x1 || p.x < x0) {
            if (p.once) { pulses.splice(i, 1); continue; }
            p.vx = -p.vx;
            p.x = Math.max(x0, Math.min(x1, p.x));
          }
          const tx = p.x - Math.sign(p.vx) * p.tail;
          const grad = ctx.createLinearGradient(p.x, ridge.y, tx, ridge.y);
          grad.addColorStop(0, `rgba(${rgb},0.95)`);
          grad.addColorStop(1, `rgba(${rgb},0)`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(p.x, ridge.y); ctx.lineTo(tx, ridge.y); ctx.stroke();
          ctx.fillStyle = isLight ? '#0284c7' : '#e0f2fe';
          ctx.beginPath(); ctx.arc(p.x, ridge.y, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  }


  // 4.9 万圣节小幽灵与蝙蝠
  function createHalloweenTopEngine() {
    const rand = createRng(211);
    const ghosts = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let spook = 0;
    function makeGhost(i) {
      return {
        x: 30 + rand() * Math.max(20, canvasW - 60),
        y: 26 + rand() * Math.max(10, ridge.y - 44),
        vx: (i % 2 === 0 ? 1 : -1) * (10 + rand() * 10),
        ph: rand() * 6.28, r: 5 + rand() * 2.5, bat: i >= 3,
      };
    }
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (ghosts.length === 0 && canvasW > 0) for (let i = 0; i < 5; i++) ghosts.push(makeGhost(i));
      },
      puff(_c, decay) { spook = decay < 0.2 ? 1.2 : 0.4; },
      hasActivePuffs() { return spook > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (spook > 0) spook = Math.max(0, spook - dt * 1.4);
        for (const g of ghosts) {
          if (dt > 0) {
            g.x += g.vx * (1 + spook * 1.8) * dt;
            if (g.x < 16 || g.x > canvasW - 16) g.vx = -g.vx;
          }
          const gy = g.y + Math.sin(timeSec * 2 + g.ph) * 6 - spook * 12;
          ctx.save();
          ctx.translate(g.x, gy);
          if (g.bat) {
            const flap = Math.sin(timeSec * 10 + g.ph) * 3;
            ctx.strokeStyle = isLight ? 'rgba(88,28,135,0.55)' : 'rgba(216,180,254,0.65)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-6, flap); ctx.quadraticCurveTo(-3, -3, 0, 0);
            ctx.quadraticCurveTo(3, -3, 6, flap);
            ctx.stroke();
          } else {
            ctx.fillStyle = isLight ? 'rgba(126,34,206,0.28)' : 'rgba(243,232,255,0.42)';
            ctx.beginPath();
            ctx.arc(0, 0, g.r, Math.PI, 0);
            ctx.lineTo(g.r, g.r * 1.1);
            ctx.lineTo(g.r * 0.35, g.r * 0.7);
            ctx.lineTo(0, g.r * 1.1);
            ctx.lineTo(-g.r * 0.35, g.r * 0.7);
            ctx.lineTo(-g.r, g.r * 1.1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = isLight ? 'rgba(88,28,135,0.6)' : 'rgba(30,27,75,0.7)';
            ctx.beginPath(); ctx.arc(-1.8, -0.5, 0.9, 0, Math.PI * 2); ctx.arc(1.8, -0.5, 0.9, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      },
    };
  }

  // 4.10 银河星桥（左右星尘向中央汇合）
  function createQixiTopEngine() {
    const rand = createRng(223);
    const stars = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let flare = 0;
    function resetStar(s) {
      s.side = rand() > 0.5 ? 1 : -1;
      s.t = rand();
      s.speed = 0.14 + rand() * 0.18;
      s.spread = (rand() - 0.5) * 18;
      s.r = 0.7 + rand() * 1.1;
      s.rose = rand() > 0.5;
      return s;
    }
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (stars.length === 0 && canvasW > 0) for (let i = 0; i < 36; i++) stars.push(resetStar({}));
      },
      puff(_c, decay) { flare = decay < 0.2 ? 1.0 : 0.4; },
      hasActivePuffs() { return flare > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (flare > 0) flare = Math.max(0, flare - dt * 1.5);
        const cx = ridge.x + ridge.w / 2;
        const cy = ridge.y - 24;
        for (const s of stars) {
          if (dt > 0) { s.t += s.speed * dt; if (s.t > 1) { resetStar(s); s.t = 0; } }
          const x = s.side > 0 ? ridge.x + 18 + (cx - ridge.x - 18) * s.t : ridge.x + ridge.w - 18 - (ridge.w / 2 - 18) * s.t;
          const arch = Math.sin(s.t * Math.PI) * 16;
          const y = ridge.y - 6 - arch + s.spread * (1 - s.t * 0.7);
          const alpha = Math.sin(s.t * Math.PI) * 0.85;
          ctx.globalAlpha = clamp01(alpha);
          ctx.fillStyle = s.rose ? (isLight ? '#db2777' : '#f9a8d4') : (isLight ? '#4f46e5' : '#bae6fd');
          ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        // 中央交汇星芒
        const starR = 8 + flare * 16 + Math.sin(timeSec * 3) * 2;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, starR);
        g.addColorStop(0, isLight ? `rgba(219,39,119,${0.55 + flare * 0.35})` : `rgba(255,240,248,${0.65 + flare * 0.35})`);
        g.addColorStop(1, 'rgba(244,114,182,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, starR, 0, Math.PI * 2); ctx.fill();
      },
    };
  }

  // 4.11 水墨涟漪
  function createInkTopEngine() {
    const rand = createRng(239);
    const wisps = [];
    const rings = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let sweep = -1;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (wisps.length === 0 && canvasW > 0) {
          for (let i = 0; i < 6; i++) wisps.push({ x: 30 + rand() * Math.max(20, canvasW - 60), y: ridge.y - 16 - rand() * 34, r: 16 + rand() * 20, vx: (rand() - 0.5) * 8, ph: rand() * 6 });
        }
      },
      puff(_c, decay) {
        if (decay < 0.2) sweep = 0;
        else if (ridge.w > 40) rings.push({ x: ridge.x + 24 + rand() * (ridge.w - 48), y: ridge.y - 2, r: 2, maxR: 18 + rand() * 14, life: 0, max: 0.9 });
      },
      hasActivePuffs() { return rings.length > 0 || sweep >= 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        const rgb = isLight ? '30,41,59' : '203,213,225';
        for (const w of wisps) {
          if (dt > 0) { w.x += w.vx * dt; if (w.x < 20 || w.x > canvasW - 20) w.vx = -w.vx; }
          const g = ctx.createRadialGradient(w.x, w.y + Math.sin(timeSec + w.ph) * 4, 0, w.x, w.y, w.r);
          g.addColorStop(0, `rgba(${rgb},${isLight ? 0.14 : 0.16})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = `rgb(${rgb})`;
        ctx.lineWidth = 1;
        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i]; rg.life += dt;
          if (rg.life > rg.max) { rings.splice(i, 1); continue; }
          const t = rg.life / rg.max;
          ctx.globalAlpha = clamp01(0.45 * (1 - t));
          ctx.beginPath(); ctx.ellipse(rg.x, rg.y, rg.r + rg.maxR * t, (rg.r + rg.maxR * t) * 0.35, 0, Math.PI, 0); ctx.stroke();
        }
        if (sweep >= 0) {
          sweep += dt * 1.5;
          if (sweep > 1.2) sweep = -1;
          else {
            const sx = ridge.x + 18 + (ridge.w - 36) * sweep;
            const g = ctx.createLinearGradient(sx - 50, 0, sx + 10, 0);
            g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.7, `rgba(${rgb},0.35)`); g.addColorStop(1, `rgba(${rgb},0)`);
            ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(ridge.x + 18, ridge.y - 10, Math.max(0, ridge.w - 36), 10);
          }
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.12 蒲公英绒毛
  function createDandelionTopEngine() {
    const rand = createRng(251);
    const seeds = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let wind = 0;
    function resetSeed(s, fromLeft) {
      s.x = fromLeft ? -8 : rand() * canvasW;
      s.y = fromLeft ? 10 + rand() * Math.max(10, ridge.y - 20) : rand() * Math.max(10, ridge.y - 6);
      s.vx = 10 + rand() * 14; s.vy = 2 + rand() * 5;
      s.ph = rand() * 6.28; s.r = 2.8 + rand() * 1.6; s.rot = (rand() - 0.5) * 0.5;
      return s;
    }
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (seeds.length === 0 && canvasW > 0) for (let i = 0; i < 14; i++) seeds.push(resetSeed({}, false));
      },
      puff(_c, decay) { wind = decay < 0.2 ? 3.0 : 1.0; },
      hasActivePuffs() { return wind > 0.05; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (wind > 0) wind = Math.max(0, wind - dt * 2.2);
        const col = isLight ? 'rgba(71,85,105,0.68)' : 'rgba(241,245,249,0.78)';
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 0.75;
        for (const s of seeds) {
          if (dt > 0) {
            s.x += (s.vx + wind * 55) * dt;
            s.y += (s.vy - wind * 18 + Math.sin(timeSec * 1.8 + s.ph) * 6) * dt;
            if (s.x > canvasW + 12 || s.y < -12 || s.y > ridge.y + 8) resetSeed(s, true);
          }
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot + wind * 0.15);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s.r * 1.7); ctx.stroke();
          for (let k = -2; k <= 2; k++) {
            const a = -Math.PI / 2 + k * 0.34;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r); ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(0, s.r * 1.8, 0.9, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      },
    };
  }

  // 4.13 棱镜色散光带（RGB三通道色散边 + 斜向光谱折射光幕 + 柔焦光学光斑 + 发送分光扫边）
  function createPrismTopEngine() {
    const rand = createRng(401);
    const bokehs = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let cornerDrop = new Float32Array(0);
    let sweep = -1, pulse = 0;

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        const len = Math.max(2, Math.round(ridge.w));
        if (len !== cornerDrop.length) cornerDrop = buildCornerDropArray(len);
        if (bokehs.length === 0 && canvasW > 0) {
          const hues = [195, 225, 275, 325, 42, 162];
          for (let i = 0; i < 8; i++) {
            bokehs.push({
              x: ridge.x + 28 + rand() * Math.max(20, ridge.w - 56),
              y: ridge.y - 10 - rand() * 38,
              vx: (rand() - 0.5) * 8,
              r: 6 + rand() * 10,
              hue: hues[i % hues.length],
              ph: rand() * 6.28,
            });
          }
        }
      },
      puff(_c, decay) {
        if (decay < 0.2) sweep = 0;
        else pulse = Math.min(1.2, pulse + 0.55);
      },
      hasActivePuffs() { return sweep >= 0 || pulse > 0.02; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        const len = cornerDrop.length;
        if (canvasW <= 0 || len <= 40) return;
        if (pulse > 0) pulse = Math.max(0, pulse - dt * 2.1);
        if (sweep >= 0) { sweep += dt * 1.65; if (sweep > 1.25) sweep = -1; }

        const x0 = ridge.x + 16, x1 = ridge.x + len - 16, span = x1 - x0;

        ctx.save();
        if (!isLight) ctx.globalCompositeOperation = 'lighter';

        // 1. 斜向三棱镜折射光幕（3道通透流动光谱扇面）
        const beamDefs = [
          { pos: 0.26, w: 96, rgb: '56,189,248', sp: 0.38, ph: 0 },
          { pos: 0.52, w: 112, rgb: '167,139,250', sp: 0.31, ph: 1.9 },
          { pos: 0.76, w: 88, rgb: '244,114,182', sp: 0.44, ph: 3.7 },
        ];
        for (const bm of beamDefs) {
          const drift = Math.sin(timeSec * bm.sp + bm.ph) * (span * 0.08 + pulse * 14);
          const bx = x0 + span * bm.pos + drift;
          const tilt = 22 + Math.sin(timeSec * 0.5 + bm.ph) * 6 + pulse * 8;
          const bh = 48 + pulse * 12;
          const bg = ctx.createLinearGradient(bx + tilt, ridge.y - bh, bx, ridge.y + 1);
          bg.addColorStop(0, `rgba(${bm.rgb},0)`);
          bg.addColorStop(0.65, `rgba(${bm.rgb},${(isLight ? 0.11 : 0.15) + pulse * 0.07})`);
          bg.addColorStop(1, `rgba(${bm.rgb},0)`);
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(bx - bm.w * 0.5, ridge.y + 1);
          ctx.lineTo(bx - bm.w * 0.18 + tilt, ridge.y - bh);
          ctx.lineTo(bx + bm.w * 0.32 + tilt, ridge.y - bh);
          ctx.lineTo(bx + bm.w * 0.5, ridge.y + 1);
          ctx.closePath();
          ctx.fill();
        }

        // 2. 柔焦光学色散光斑
        for (const bk of bokehs) {
          if (dt > 0) {
            bk.x += bk.vx * dt;
            if (bk.x < x0 + 14 || bk.x > x1 - 14) bk.vx = -bk.vx;
          }
          const by = bk.y + Math.sin(timeSec * 0.9 + bk.ph) * 4;
          const a = (isLight ? 0.08 : 0.12) * (0.55 + 0.45 * Math.sin(timeSec * 1.4 + bk.ph));
          const g = ctx.createRadialGradient(bk.x, by, 0, bk.x, by, bk.r);
          g.addColorStop(0, `hsla(${bk.hue}, 92%, ${isLight ? 52 : 74}%, ${a})`);
          g.addColorStop(1, `hsla(${bk.hue}, 92%, 70%, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(bk.x, by, bk.r, 0, Math.PI * 2); ctx.fill();
        }

        // 3. 贴合圆角顶边的 RGB 三通道光学色散光丝（Chromatic Edge）
        const split = 0.85 + pulse * 1.45;
        const channels = [
          { dy: -split, dx: -split * 1.6, col: isLight ? 'rgba(236,72,153,0.52)' : 'rgba(244,114,182,0.68)' },
          { dy: 0, dx: 0, col: isLight ? 'rgba(14,165,233,0.58)' : 'rgba(125,211,252,0.78)' },
          { dy: split * 0.7, dx: split * 1.6, col: isLight ? 'rgba(16,185,129,0.45)' : 'rgba(110,231,183,0.62)' },
        ];
        const waveShift = Math.sin(timeSec * 0.8) * span * 0.18;
        for (const ch of channels) {
          const lg = ctx.createLinearGradient(x0 + waveShift, ridge.y, x1 + waveShift, ridge.y);
          lg.addColorStop(0, 'rgba(255,255,255,0)');
          lg.addColorStop(0.22, ch.col);
          lg.addColorStop(0.5, isLight ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.88)');
          lg.addColorStop(0.78, ch.col);
          lg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = lg;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let i = 16; i < len - 16; i += 3) {
            const px = ridge.x + i + ch.dx;
            const py = ridge.y + cornerDrop[i] - 0.6 + ch.dy;
            if (i === 16) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // 4. 发送消息时：白金主光束扫过并在尾迹裂变出彩虹光弧
        if (sweep >= 0) {
          const sx = x0 + span * sweep;
          const tail = 95;
          const rg = ctx.createLinearGradient(sx - tail, ridge.y, sx + 12, ridge.y);
          rg.addColorStop(0, 'rgba(167,139,250,0)');
          rg.addColorStop(0.25, 'rgba(167,139,250,0.62)');
          rg.addColorStop(0.45, 'rgba(56,189,248,0.72)');
          rg.addColorStop(0.65, 'rgba(52,211,153,0.72)');
          rg.addColorStop(0.82, 'rgba(250,204,21,0.82)');
          rg.addColorStop(0.95, 'rgba(255,255,255,0.95)');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = rg;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let i = 16; i < len - 16; i += 3) {
            const px = ridge.x + i;
            if (px < sx - tail || px > sx + 14) continue;
            const py = ridge.y + cornerDrop[i] - 0.8;
            if (px <= sx - tail + 3) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          // 亮白折射核心光斑
          const core = ctx.createRadialGradient(sx, ridge.y - 1, 0, sx, ridge.y - 1, 22);
          core.addColorStop(0, 'rgba(255,255,255,0.95)');
          core.addColorStop(0.4, 'rgba(186,230,253,0.45)');
          core.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = core;
          ctx.beginPath(); ctx.arc(sx, ridge.y - 1, 22, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();
      },
    };
  }

  // 4.14 深海焦散气泡
  function createCausticsTopEngine() {
    const rand = createRng(263);
    const bubbles = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    function resetB(b, fromBottom) {
      b.x = ridge.x + 20 + rand() * Math.max(10, ridge.w - 40);
      b.y = fromBottom ? ridge.y : rand() * Math.max(10, ridge.y);
      b.vy = -(12 + rand() * 18); b.r = 1.2 + rand() * 2.4; b.ph = rand() * 6.28; b.once = false;
      return b;
    }
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (bubbles.length === 0 && canvasW > 0) for (let i = 0; i < 14; i++) bubbles.push(resetB({}, false));
      },
      puff(c, decay) {
        const n = decay < 0.2 ? 12 : Math.min(3, c);
        for (let i = 0; i < n; i++) {
          const b = resetB({}, true); b.vy = -(24 + rand() * 26); b.once = true; bubbles.push(b);
        }
      },
      hasActivePuffs() { return bubbles.some((b) => b.once); },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        const stroke = isLight ? 'rgba(14,116,184,0.52)' : 'rgba(186,230,253,0.62)';
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (dt > 0) {
            b.y += b.vy * dt; b.x += Math.sin(timeSec * 2 + b.ph) * 6 * dt;
            if (b.y < 2) { if (b.once) { bubbles.splice(i, 1); continue; } resetB(b, true); }
          }
          const alpha = clamp01(b.y / 20) * clamp01((ridge.y - b.y + 8) / 14);
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = stroke; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.5, b.r * 0.25), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.15 胶片微尘
  function createFilmTopEngine() {
    const rand = createRng(277);
    const specks = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let warmFlash = 0;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (specks.length === 0 && canvasW > 0) {
          for (let i = 0; i < 16; i++) specks.push({ x: rand() * canvasW, y: 8 + rand() * Math.max(10, ridge.y - 12), vx: (rand() - 0.5) * 6, vy: (rand() - 0.5) * 4, r: 0.6 + rand() * 0.9, ph: rand() * 6 });
        }
      },
      puff(_c, decay) { warmFlash = decay < 0.2 ? 0.9 : 0.3; },
      hasActivePuffs() { return warmFlash > 0.02; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (warmFlash > 0) warmFlash = Math.max(0, warmFlash - dt * 1.6);
        const col = isLight ? '180,83,9' : '254,243,199';
        ctx.fillStyle = `rgb(${col})`;
        for (const s of specks) {
          if (dt > 0) {
            s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.x < 8 || s.x > canvasW - 8) s.vx = -s.vx;
            if (s.y < 8 || s.y > ridge.y - 6) s.vy = -s.vy;
          }
          ctx.globalAlpha = clamp01(0.2 + 0.35 * Math.abs(Math.sin(timeSec * 1.2 + s.ph)));
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        if (warmFlash > 0) {
          const g = ctx.createLinearGradient(0, ridge.y - 24, 0, ridge.y + 1);
          g.addColorStop(0, 'rgba(251,146,60,0)'); g.addColorStop(1, `rgba(251,146,60,${warmFlash * 0.22})`);
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(ridge.x + 16, ridge.y - 24, Math.max(0, ridge.w - 32), 24);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.16 液态金属扫边
  function createLiquidTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let boost = 0;
    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff(_c, decay) { boost = decay < 0.2 ? 2.2 : 0.8; },
      hasActivePuffs() { return boost > 0.02; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        if (boost > 0) boost = Math.max(0, boost - dt * 1.8);
        const x0 = ridge.x + 18, x1 = ridge.x + ridge.w - 18, span = x1 - x0;
        const pos = ((timeSec * (0.28 + boost * 0.35)) % 1.4) - 0.2;
        const cx = x0 + span * pos;
        const grad = ctx.createLinearGradient(cx - 80, ridge.y, cx + 80, ridge.y);
        const rgb = isLight ? '71,85,105' : '241,245,249';
        grad.addColorStop(0, `rgba(${rgb},0)`);
        grad.addColorStop(0.5, `rgba(${rgb},${isLight ? 0.72 : 0.9})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        ctx.strokeStyle = grad; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x0, ridge.y); ctx.lineTo(x1, ridge.y); ctx.stroke();
      },
    };
  }

  // 4.17 极简打字声波（示波器）
  function createWaveTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let amp = 0, phase = 0;
    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff(_c, decay) { amp = Math.min(18, amp + (decay < 0.2 ? 16 : 6.5)); },
      hasActivePuffs() { return amp > 0.15; },
      stepAndDraw(ctx, _timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        if (dt > 0) { amp *= Math.pow(0.08, dt); phase += dt * 14; }
        const x0 = ridge.x + 18, x1 = ridge.x + ridge.w - 18, span = x1 - x0;
        const rgb = isLight ? '37,99,235' : '125,211,252';
        ctx.strokeStyle = `rgba(${rgb},${0.3 + Math.min(0.65, amp / 14)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = x0; x <= x1; x += 3) {
          const u = (x - x0) / span;
          const env = Math.sin(u * Math.PI);
          const y = ridge.y - 2 - Math.sin(u * 22 + phase) * amp * env;
          if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      },
    };
  }

  // 4.18 重力细沙流
  function createSandTopEngine() {
    const rand = createRng(293);
    const grains = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let shift = 0, targetShift = 0;
    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff(c, decay) {
        targetShift += decay < 0.2 ? 42 : 10;
        const n = decay < 0.2 ? 20 : Math.min(6, c);
        for (let i = 0; i < n; i++) {
          grains.push({ x: ridge.x + 22 + rand() * Math.max(10, ridge.w - 44), y: ridge.y - 2, vx: 20 + rand() * 36, vy: -(8 + rand() * 20), life: 0, max: 0.6 + rand() * 0.4 });
        }
      },
      hasActivePuffs() { return grains.length > 0 || Math.abs(targetShift - shift) > 0.2; },
      stepAndDraw(ctx, _timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        shift += (targetShift - shift) * Math.min(1, dt * 4);
        const x0 = ridge.x + 18, x1 = ridge.x + ridge.w - 18, span = x1 - x0;
        const g = ctx.createLinearGradient(0, ridge.y - 7, 0, ridge.y + 2);
        g.addColorStop(0, isLight ? 'rgba(217,119,6,0.85)' : 'rgba(253,224,138,0.92)');
        g.addColorStop(1, isLight ? 'rgba(180,83,9,0.75)' : 'rgba(217,158,64,0.85)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x0, ridge.y + 1);
        for (let x = x0; x <= x1; x += 3) {
          const edge = clamp01(Math.min(x - x0, x1 - x) / 24);
          const h = (2.2 + 1.6 * Math.sin((x + shift) * 0.035) + 0.8 * Math.sin((x + shift) * 0.09)) * edge;
          ctx.lineTo(x, ridge.y - h);
        }
        ctx.lineTo(x1, ridge.y + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = isLight ? '#d97706' : '#fde68a';
        for (let i = grains.length - 1; i >= 0; i--) {
          const p = grains[i]; p.life += dt;
          if (p.life > p.max) { grains.splice(i, 1); continue; }
          p.vy += 55 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          ctx.globalAlpha = clamp01(1 - p.life / p.max);
          ctx.fillRect(p.x, p.y, 1.4, 1.4);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 4.19 顶边漫步小猫
  function createCatTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let x = 80, dir = 1, speed = 18, state = 'walk', stateTimer = 4, jumpY = 0, jumpVy = 0;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (x < ridge.x + 28 || x > ridge.x + ridge.w - 28) x = ridge.x + Math.min(80, ridge.w / 2);
      },
      puff(_c, decay) {
        if (decay < 0.2) { jumpVy = -68; state = 'walk'; stateTimer = 3; }
        else { state = 'walk'; speed = 42; stateTimer = 1.6; }
      },
      hasActivePuffs() { return jumpY < 0 || speed > 20; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 60) return;
        const minX = ridge.x + 26, maxX = ridge.x + ridge.w - 26;
        if (dt > 0) {
          speed += (18 - speed) * Math.min(1, dt * 2.5);
          stateTimer -= dt;
          if (stateTimer <= 0) {
            state = state === 'walk' ? 'sit' : 'walk';
            stateTimer = state === 'sit' ? 2.5 : 4.5;
          }
          if (state === 'walk') {
            x += dir * speed * dt;
            if (x > maxX) { x = maxX; dir = -1; }
            if (x < minX) { x = minX; dir = 1; }
          }
          if (jumpY < 0 || jumpVy !== 0) {
            jumpVy += 220 * dt; jumpY += jumpVy * dt;
            if (jumpY >= 0) { jumpY = 0; jumpVy = 0; }
          }
        }
        const col = isLight ? 'rgba(51,65,85,0.85)' : 'rgba(241,245,249,0.88)';
        ctx.save();
        ctx.translate(x, ridge.y + jumpY);
        ctx.scale(dir, 1);
        ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        // 身体
        ctx.beginPath();
        if (state === 'sit') ctx.ellipse(0, -4.5, 4.5, 4.5, 0, 0, Math.PI * 2);
        else ctx.ellipse(0, -4.5, 6.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // 头与耳朵
        const hx = state === 'sit' ? 2.2 : 5.5, hy = state === 'sit' ? -9.5 : -7.5;
        ctx.beginPath(); ctx.arc(hx, hy, 3.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(hx - 2.2, hy - 2); ctx.lineTo(hx - 1.2, hy - 5.2); ctx.lineTo(hx, hy - 2.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(hx + 0.4, hy - 2.5); ctx.lineTo(hx + 2.0, hy - 5.2); ctx.lineTo(hx + 2.6, hy - 1.8); ctx.fill();
        // 摇摆尾巴
        const wag = Math.sin(timeSec * (state === 'sit' ? 3 : 6)) * 3.5;
        ctx.beginPath(); ctx.moveTo(state === 'sit' ? -3.5 : -6, -4.5);
        ctx.quadraticCurveTo(-9.5, -8 + wag, -8.5 + wag * 0.4, -12);
        ctx.stroke();
        // 脚步
        if (state === 'walk') {
          const step = Math.sin(timeSec * (speed * 0.55)) * 2.2;
          ctx.beginPath(); ctx.moveTo(-3.5, -2); ctx.lineTo(-3.5 + step, 0); ctx.moveTo(3.5, -2); ctx.lineTo(3.5 - step, 0); ctx.stroke();
        }
        ctx.restore();
      },
    };
  }

  // 4.20 微风草叶
  function createGrassTopEngine() {
    const rand = createRng(311);
    const blades = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let gust = 0;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        blades.length = 0;
        if (ridge.w > 50) {
          const count = Math.min(28, Math.max(10, Math.floor(ridge.w / 24)));
          for (let i = 0; i < count; i++) {
            blades.push({
              x: ridge.x + 22 + ((ridge.w - 44) * i) / Math.max(1, count - 1) + (rand() - 0.5) * 8,
              h: 9 + rand() * 11, ph: rand() * 6.28, lean: (rand() - 0.5) * 4,
            });
          }
        }
      },
      puff(_c, decay) { gust = decay < 0.2 ? 14 : 4.5; },
      hasActivePuffs() { return gust > 0.1; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (gust > 0) gust *= Math.pow(0.08, dt);
        ctx.strokeStyle = isLight ? 'rgba(22,163,74,0.62)' : 'rgba(134,239,172,0.68)';
        ctx.lineWidth = 1.1; ctx.lineCap = 'round';
        for (const b of blades) {
          const sway = Math.sin(timeSec * 1.8 + b.ph) * 3.5 + b.lean + gust;
          ctx.beginPath();
          ctx.moveTo(b.x, ridge.y + 0.5);
          ctx.quadraticCurveTo(b.x + sway * 0.4, ridge.y - b.h * 0.55, b.x + sway, ridge.y - b.h);
          ctx.stroke();
        }
      },
    };
  }

  // 4.21 星空星座连线（第三版：北斗七星 + 北极星 + ≤7极简连线 + 流星；第二版：完整星座 + 几何面）
  function createConstellationTopEngine(withTriangles = false) {
    const isV3 = !withTriangles;
    const rand = createRng(331);
    const bgStars = [];
    const pts = [];
    const meteors = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let twinkleBoost = 0;

    // 北斗七星归一化坐标（左斗柄 -> 右斗身，斗口指向右上方北极星）
    const BIG_DIPPER = [
      { u: 0.18, v: 0.56, r: 1.75, tint: 'cyan', name: '摇光' },
      { u: 0.27, v: 0.44, r: 1.85, tint: 'white', name: '开阳' },
      { u: 0.36, v: 0.48, r: 1.95, tint: 'white', name: '玉衡' },
      { u: 0.45, v: 0.55, r: 1.55, tint: 'indigo', name: '天权' },
      { u: 0.47, v: 0.78, r: 1.75, tint: 'cyan', name: '天玑' },
      { u: 0.59, v: 0.75, r: 1.85, tint: 'cyan', name: '天璇' },
      { u: 0.61, v: 0.47, r: 2.05, tint: 'warm', name: '天枢' },
    ];
    const DIPPER_EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]];
    const POLARIS = { u: 0.78, v: 0.18, r: 2.55, tint: 'warm' };

    function spawnMeteor() {
      if (canvasW <= 40) return;
      const fromRight = rand() > 0.35;
      meteors.push({
        x: fromRight ? canvasW * (0.45 + rand() * 0.5) : canvasW * (0.05 + rand() * 0.45),
        y: 6 + rand() * 24,
        vx: (fromRight ? -1 : 1) * (150 + rand() * 110),
        vy: 42 + rand() * 34,
        len: 28 + rand() * 26,
        life: 0,
        max: 0.48 + rand() * 0.25,
      });
    }

    function drawFourPointStar(ctx, x, y, r, color, alpha) {
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
      g.addColorStop(0, color);
      g.addColorStop(0.35, color.replace('1)', '0.34)'));
      g.addColorStop(1, color.replace('1)', '0)'));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x - r * 2.4, y); ctx.lineTo(x + r * 2.4, y);
      ctx.moveTo(x, y - r * 2.4); ctx.lineTo(x, y + r * 2.4);
      ctx.stroke();
      ctx.restore();
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (bgStars.length === 0 && canvasW > 0) {
          for (let i = 0; i < (isV3 ? 24 : 28); i++) {
            bgStars.push({
              x: 12 + rand() * Math.max(10, canvasW - 24),
              y: 6 + rand() * Math.max(10, ridge.y - 12),
              r: 0.45 + rand() * 0.55,
              ph: rand() * 6.28,
              freq: 0.8 + rand() * 1.6,
              tint: rand() > 0.72 ? 'warm' : rand() > 0.4 ? 'blue' : 'white',
            });
          }
        }
        if (pts.length === 0 && canvasW > 0) {
          const count = isV3 ? 10 : 20;
          for (let i = 0; i < count; i++) {
            const major = !isV3 && i < 4;
            pts.push({
              x: 22 + rand() * Math.max(10, canvasW - 44),
              y: 12 + rand() * Math.max(10, ridge.y - 20),
              vx: (rand() - 0.5) * (major ? 6 : 9.5),
              vy: (rand() - 0.5) * (major ? 4 : 5.5),
              r: major ? 2.1 : 0.85 + rand() * 0.85,
              major,
              ph: rand() * 6.28,
              tint: i % 5 === 0 ? 'warm' : i % 3 === 0 ? 'cyan' : 'indigo',
            });
          }
        }
      },
      puff(_c, decay) {
        twinkleBoost = decay < 0.2 ? 1.1 : 0.5;
        if (decay < 0.2) {
          spawnMeteor();
          spawnMeteor();
          if (rand() < 0.65) spawnMeteor();
        } else if (rand() < 0.35) {
          spawnMeteor();
        }
      },
      hasActivePuffs() { return twinkleBoost > 0.02 || meteors.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (twinkleBoost > 0) twinkleBoost = Math.max(0, twinkleBoost - dt * 1.35);

        const lineRgb = isLight ? '79,70,229' : '165,180,252';
        const tintCol = (tint, alpha = 1) => {
          if (isLight) {
            if (tint === 'warm') return `rgba(217,119,6,${alpha})`;
            if (tint === 'cyan') return `rgba(2,132,199,${alpha})`;
            if (tint === 'white') return `rgba(51,65,85,${alpha})`;
            return `rgba(67,56,202,${alpha})`;
          }
          if (tint === 'warm') return `rgba(254,243,199,${alpha})`;
          if (tint === 'cyan') return `rgba(186,230,253,${alpha})`;
          if (tint === 'white') return `rgba(248,250,252,${alpha})`;
          return `rgba(224,231,255,${alpha})`;
        };

        // 0. 第三版专属：顶部深空星云雾霭（多层斜向银河星云，缓慢呼吸流动）
        if (isV3 && ridge.w > 120) {
          const x0 = ridge.x + 16;
          const span = Math.max(120, ridge.w - 32);
          const cy = ridge.y * 0.48;
          const nebulae = isLight
            ? [
                { u: 0.24, v: 0.58, rx: span * 0.28, ry: 34, rgb: '99,102,241', a: 0.11, sp: 0.28, ph: 0 },
                { u: 0.46, v: 0.46, rx: span * 0.30, ry: 38, rgb: '56,189,248', a: 0.10, sp: 0.22, ph: 1.7 },
                { u: 0.66, v: 0.36, rx: span * 0.26, ry: 34, rgb: '147,51,234', a: 0.09, sp: 0.31, ph: 3.1 },
                { u: 0.78, v: 0.24, rx: span * 0.18, ry: 26, rgb: '219,39,119', a: 0.07, sp: 0.26, ph: 4.5 },
              ]
            : [
                { u: 0.22, v: 0.60, rx: span * 0.28, ry: 36, rgb: '99,102,241', a: 0.19, sp: 0.28, ph: 0 },
                { u: 0.45, v: 0.46, rx: span * 0.32, ry: 40, rgb: '56,189,248', a: 0.16, sp: 0.22, ph: 1.7 },
                { u: 0.65, v: 0.34, rx: span * 0.26, ry: 36, rgb: '168,85,247', a: 0.17, sp: 0.31, ph: 3.1 },
                { u: 0.78, v: 0.22, rx: span * 0.20, ry: 28, rgb: '244,114,182', a: 0.11, sp: 0.26, ph: 4.5 },
                { u: 0.54, v: 0.52, rx: span * 0.18, ry: 22, rgb: '196,224,255', a: 0.09, sp: 0.35, ph: 2.4 },
              ];
          ctx.save();
          if (!isLight) ctx.globalCompositeOperation = 'screen';
          for (const nb of nebulae) {
            const nx = x0 + span * nb.u + Math.sin(timeSec * nb.sp + nb.ph) * 10;
            const ny = ridge.y * nb.v + Math.cos(timeSec * nb.sp * 0.8 + nb.ph) * 3.5;
            const breath = 0.56 + 0.44 * (0.5 + 0.5 * Math.sin(timeSec * 0.85 + nb.ph));
            const alpha = clamp01(nb.a * breath);
            ctx.save();
            ctx.translate(nx, ny);
            ctx.rotate(-0.14);
            ctx.scale(1, nb.ry / Math.max(1, nb.rx));
            const ng = ctx.createRadialGradient(0, 0, 0, 0, 0, nb.rx);
            ng.addColorStop(0, `rgba(${nb.rgb},${alpha})`);
            ng.addColorStop(0.45, `rgba(${nb.rgb},${alpha * 0.42})`);
            ng.addColorStop(1, `rgba(${nb.rgb},0)`);
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(0, 0, nb.rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          // 柔和底部羽化，避免星云生硬截断
          ctx.restore();
          void cy;
        }

        // 1. 远景深空星尘（第三版压低亮度，烘托北斗七星与北极星）
        for (const s of bgStars) {
          const baseA = isV3
            ? 0.08 + 0.16 * (0.5 + 0.5 * Math.sin(timeSec * s.freq + s.ph))
            : 0.16 + 0.32 * (0.5 + 0.5 * Math.sin(timeSec * s.freq + s.ph));
          const a = baseA * (isLight ? 0.72 : 1);
          ctx.fillStyle = tintCol(s.tint, a);
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }

        // 2. 第三版专属：北斗七星 + 北极星（Polaris）真实星图
        if (isV3 && ridge.w > 160) {
          const boxW = Math.min(ridge.w - 40, 440);
          const ox = ridge.x + (ridge.w - boxW) * 0.5;
          const oy = 6;
          const boxH = Math.max(56, ridge.y - 14);
          const swayY = Math.sin(timeSec * 0.55) * 1.2;

          const dipperPts = BIG_DIPPER.map((st, idx) => ({
            x: ox + st.u * boxW,
            y: oy + st.v * boxH + swayY * (idx % 2 === 0 ? 1 : -0.6),
            r: st.r,
            tint: st.tint,
          }));
          const polarisPt = {
            x: ox + POLARIS.u * boxW,
            y: oy + POLARIS.v * boxH - swayY * 0.5,
            r: POLARIS.r,
            tint: POLARIS.tint,
          };

          // 北斗七星连线
          ctx.lineWidth = 0.85;
          for (const [aIdx, bIdx] of DIPPER_EDGES) {
            const pa = dipperPts[aIdx], pb = dipperPts[bIdx];
            const isClosing = aIdx === 6 && bIdx === 3;
            const la = clamp01((isClosing ? 0.24 : 0.46) + twinkleBoost * 0.32);
            const lg = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
            lg.addColorStop(0, tintCol(pa.tint, la));
            lg.addColorStop(1, tintCol(pb.tint, la));
            ctx.strokeStyle = lg;
            ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
          }

          // 天枢 -> 北极星 极淡寻北引导虚线
          ctx.save();
          if (typeof ctx.setLineDash === 'function') ctx.setLineDash([2, 4]);
          ctx.strokeStyle = tintCol('warm', clamp01(0.22 + twinkleBoost * 0.25));
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(dipperPts[6].x, dipperPts[6].y);
          ctx.lineTo(polarisPt.x, polarisPt.y);
          ctx.stroke();
          ctx.restore();

          // 绘制北斗七星 7 颗星
          for (let i = 0; i < dipperPts.length; i++) {
            const p = dipperPts[i];
            const tw = 0.68 + 0.32 * Math.sin(timeSec * 1.7 + i * 0.9);
            const alpha = clamp01(tw + twinkleBoost * 0.3);
            if (i === 2 || i === 6) {
              drawFourPointStar(ctx, p.x, p.y, p.r, tintCol(p.tint, 1), alpha);
            } else {
              const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
              g.addColorStop(0, tintCol(p.tint, alpha));
              g.addColorStop(1, tintCol(p.tint, 0));
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = tintCol(p.tint, alpha);
              ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2); ctx.fill();
            }
          }

          // 绘制北极星（Polaris）：最亮暖金十字星芒 + 柔和光环
          const pAlpha = clamp01(0.84 + 0.16 * Math.sin(timeSec * 1.3) + twinkleBoost * 0.2);
          drawFourPointStar(ctx, polarisPt.x, polarisPt.y, polarisPt.r, tintCol('warm', 1), pAlpha);
          ctx.strokeStyle = tintCol('warm', pAlpha * 0.22);
          ctx.lineWidth = 0.65;
          ctx.beginPath(); ctx.arc(polarisPt.x, polarisPt.y, polarisPt.r * 3.1, 0, Math.PI * 2); ctx.stroke();
        }

        // 3. 更新自由漂移星点
        for (const p of pts) {
          if (dt > 0) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < 16 || p.x > canvasW - 16) p.vx = -p.vx;
            if (p.y < 10 || p.y > ridge.y - 8) p.vy = -p.vy;
          }
        }

        // 4. 自由星点连线（第三版严格限制最多 ≤ 7 条稀疏连线；第二版保持完整连线+三角面）
        const maxDist = isV3 ? 78 : 86;
        if (isV3) {
          const candidates = [];
          for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
              const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
              if (d < maxDist) candidates.push({ i, j, d });
            }
          }
          candidates.sort((a, b) => a.d - b.d);
          const deg = new Uint8Array(pts.length);
          let drawn = 0;
          ctx.lineWidth = 0.65;
          for (const e of candidates) {
            if (drawn >= 7) break;
            if (deg[e.i] >= 2 || deg[e.j] >= 2) continue;
            deg[e.i]++; deg[e.j]++; drawn++;
            const pa = pts[e.i], pb = pts[e.j];
            const strength = 1 - e.d / maxDist;
            const la = clamp01(strength * (0.18 + twinkleBoost * 0.16));
            const lg = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
            lg.addColorStop(0, tintCol(pa.tint, la));
            lg.addColorStop(1, tintCol(pb.tint, la));
            ctx.strokeStyle = lg;
            ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
          }
        } else {
          const adj = Array.from({ length: pts.length }, () => []);
          ctx.lineWidth = 0.75;
          for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
              const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
              if (d < maxDist) {
                adj[i].push(j);
                const strength = 1 - d / maxDist;
                const lg = ctx.createLinearGradient(pts[i].x, pts[i].y, pts[j].x, pts[j].y);
                const la = clamp01(strength * (0.42 + twinkleBoost * 0.36));
                lg.addColorStop(0, tintCol(pts[i].tint, la));
                lg.addColorStop(1, tintCol(pts[j].tint, la));
                ctx.strokeStyle = lg;
                ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
              }
            }
          }
          ctx.fillStyle = `rgba(${lineRgb},${(isLight ? 0.035 : 0.048) + twinkleBoost * 0.03})`;
          for (let i = 0; i < pts.length; i++) {
            const list = adj[i];
            for (let a = 0; a < list.length; a++) {
              for (let b = a + 1; b < list.length; b++) {
                const j = list[a], k = list[b];
                if (Math.hypot(pts[j].x - pts[k].x, pts[j].y - pts[k].y) < maxDist * 0.85) {
                  ctx.beginPath();
                  ctx.moveTo(pts[i].x, pts[i].y);
                  ctx.lineTo(pts[j].x, pts[j].y);
                  ctx.lineTo(pts[k].x, pts[k].y);
                  ctx.closePath();
                  ctx.fill();
                }
              }
            }
          }
        }

        // 5. 绘制自由星点（第三版降低亮度，不抢北斗七星与北极星主视觉）
        for (const p of pts) {
          const tw = isV3
            ? 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(timeSec * 2.2 + p.ph))
            : 0.52 + 0.48 * Math.sin(timeSec * (p.major ? 1.8 : 2.6) + p.ph);
          const alpha = clamp01(tw + twinkleBoost * (isV3 ? 0.12 : 0.35));
          if (p.major) {
            drawFourPointStar(ctx, p.x, p.y, p.r, tintCol(p.tint, 1), alpha);
          } else {
            ctx.fillStyle = tintCol(p.tint, alpha);
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          }
        }

        // 6. 斜向流星尾迹
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          if (dt > 0) {
            m.life += dt;
            if (m.life > m.max) { meteors.splice(i, 1); continue; }
            m.x += m.vx * dt; m.y += m.vy * dt;
          }
          const t = m.life / m.max;
          const alpha = Math.sin(t * Math.PI);
          const spd = Math.hypot(m.vx, m.vy) || 1;
          const tx = m.x - (m.vx / spd) * m.len;
          const ty = m.y - (m.vy / spd) * m.len;
          const mg = ctx.createLinearGradient(m.x, m.y, tx, ty);
          mg.addColorStop(0, isLight ? `rgba(79,70,229,${alpha})` : `rgba(255,255,255,${alpha})`);
          mg.addColorStop(0.35, isLight ? `rgba(56,189,248,${alpha * 0.55})` : `rgba(186,230,253,${alpha * 0.65})`);
          mg.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.strokeStyle = mg; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
        }
      },
    };
  }

  // 4.22 专注呼吸灯（4秒吸气 / 4秒呼气）
  function createBreathTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff() {},
      hasActivePuffs() { return false; },
      stepAndDraw(ctx, timeSec, _dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        const breath = 0.5 - 0.5 * Math.cos((timeSec / 8) * Math.PI * 2);
        const x0 = ridge.x + 20, x1 = ridge.x + ridge.w - 20, span = x1 - x0;
        const h = 8 + breath * 18;
        const rgb = isLight ? '13,148,136' : '94,234,212';
        const g = ctx.createLinearGradient(0, ridge.y - h, 0, ridge.y + 1);
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(1, `rgba(${rgb},${(0.12 + breath * 0.24).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(x0, ridge.y - h, span, h);
        ctx.strokeStyle = `rgba(${rgb},${(0.25 + breath * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x0, ridge.y); ctx.lineTo(x1, ridge.y); ctx.stroke();
      },
    };
  }

  // 4.23 输入速度热力反馈（蓝 -> 青绿 -> 暖金）
  function createMomentumTopEngine() {
    const rand = createRng(353);
    const dots = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let heat = 0;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (dots.length === 0 && canvasW > 0) {
          for (let i = 0; i < 20; i++) dots.push({ x: ridge.x + 20 + rand() * Math.max(10, ridge.w - 40), y: ridge.y - 3 - rand() * 24, vx: (rand() > 0.5 ? 1 : -1) * (14 + rand() * 18), r: 1 + rand() * 1.1 });
        }
      },
      puff(_c, decay) { heat = Math.min(1, heat + (decay < 0.2 ? 0.55 : 0.18)); },
      hasActivePuffs() { return heat > 0.02; },
      stepAndDraw(ctx, _timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        if (dt > 0) heat = Math.max(0, heat - dt * 0.32);
        const rgb = heat < 0.45
          ? (isLight ? '2,132,199' : '56,189,248')
          : heat < 0.78
            ? (isLight ? '5,150,105' : '52,211,153')
            : (isLight ? '217,119,6' : '251,191,36');
        const x0 = ridge.x + 18, x1 = ridge.x + ridge.w - 18;
        ctx.strokeStyle = `rgba(${rgb},${0.28 + heat * 0.55})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x0, ridge.y); ctx.lineTo(x1, ridge.y); ctx.stroke();
        ctx.fillStyle = `rgb(${rgb})`;
        for (const d of dots) {
          if (dt > 0) {
            d.x += d.vx * (1 + heat * 3.2) * dt;
            if (d.x < x0) { d.x = x0; d.vx = Math.abs(d.vx); }
            if (d.x > x1) { d.x = x1; d.vx = -Math.abs(d.vx); }
          }
          ctx.globalAlpha = clamp01(0.35 + heat * 0.55);
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  }


  // 4.24 棱镜色散（原版）
  function createPrismClassicTopEngine() {
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let sweep = -1, pulse = 0;
    return {
      resize(w, h, r) { canvasW = w; canvasH = h; ridge = r; },
      puff(_c, decay) { if (decay < 0.2) sweep = 0; else pulse = 0.8; },
      hasActivePuffs() { return sweep >= 0 || pulse > 0.01; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 40) return;
        if (pulse > 0) pulse = Math.max(0, pulse - dt * 2.2);
        if (sweep >= 0) { sweep += dt * 1.8; if (sweep > 1.2) sweep = -1; }
        const x0 = ridge.x + 18, x1 = ridge.x + ridge.w - 18, span = x1 - x0;
        const shift = (Math.sin(timeSec * 0.65) * 0.5 + 0.5) * span * 0.4;
        const grad = ctx.createLinearGradient(x0 + shift - 60, ridge.y, x1 - shift + 60, ridge.y);
        const a = (isLight ? 0.42 : 0.58) + pulse * 0.25;
        grad.addColorStop(0, 'rgba(244,114,182,0)');
        grad.addColorStop(0.2, `rgba(244,114,182,${a})`);
        grad.addColorStop(0.4, `rgba(250,204,21,${a})`);
        grad.addColorStop(0.6, `rgba(52,211,153,${a})`);
        grad.addColorStop(0.8, `rgba(56,189,248,${a})`);
        grad.addColorStop(1, 'rgba(167,139,250,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x0, ridge.y - 2.2, span, 2.6);
        const g2 = ctx.createLinearGradient(0, ridge.y - 18, 0, ridge.y + 1);
        g2.addColorStop(0, 'rgba(255,255,255,0)');
        g2.addColorStop(1, isLight ? 'rgba(99,102,241,0.12)' : 'rgba(196,224,255,0.16)');
        ctx.fillStyle = g2;
        ctx.fillRect(x0, ridge.y - 18, span, 18);
        if (sweep >= 0) {
          const sx = x0 + span * sweep;
          const sg = ctx.createRadialGradient(sx, ridge.y - 1, 0, sx, ridge.y - 1, 44);
          sg.addColorStop(0, 'rgba(255,255,255,0.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg; ctx.fillRect(x0, ridge.y - 14, span, 16);
        }
      },
    };
  }

  // 4.25 星空连线（原版）
  function createConstellationClassicTopEngine() {
    const rand = createRng(331);
    const pts = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let twinkleBoost = 0;
    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (pts.length === 0 && canvasW > 0) {
          for (let i = 0; i < 16; i++) {
            pts.push({ x: 20 + rand() * Math.max(10, canvasW - 40), y: 12 + rand() * Math.max(10, ridge.y - 18), vx: (rand() - 0.5) * 10, vy: (rand() - 0.5) * 6, r: 1 + rand() * 1.1, ph: rand() * 6 });
          }
        }
      },
      puff(_c, decay) { twinkleBoost = decay < 0.2 ? 1.0 : 0.45; },
      hasActivePuffs() { return twinkleBoost > 0.02; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0) return;
        if (twinkleBoost > 0) twinkleBoost = Math.max(0, twinkleBoost - dt * 1.5);
        const rgb = isLight ? '79,70,229' : '199,210,254';
        for (const p of pts) {
          if (dt > 0) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < 14 || p.x > canvasW - 14) p.vx = -p.vx;
            if (p.y < 10 || p.y > ridge.y - 6) p.vy = -p.vy;
          }
        }
        ctx.lineWidth = 0.7;
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
            if (d < 68) {
              ctx.strokeStyle = `rgba(${rgb},${clamp01((1 - d / 68) * (0.38 + twinkleBoost * 0.35))})`;
              ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
            }
          }
        }
        ctx.fillStyle = `rgb(${rgb})`;
        for (const p of pts) {
          ctx.globalAlpha = clamp01(0.45 + 0.45 * Math.sin(timeSec * 2.4 + p.ph) + twinkleBoost * 0.3);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  }


  // 4.26 太阳系主题（2.5D 椭圆轨道 + 太阳日冕 + 八大行星 + 地球月球 + 土星环 + 太阳风与彗星）
  function createSolarSystemTopEngine() {
    const rand = createRng(449);
    const bgStars = [];
    const comets = [];
    let canvasW = 0, canvasH = 0, ridge = { x: 0, y: 0, w: 0 };
    let boost = 0;
    let windRadius = -1;
    let simTime = 0;

    // 八大行星配置（rxRatio 相对半宽，speed 为开普勒式内快外慢公转角速度）
    const PLANETS = [
      { name: 'mercury', rx: 0.12, r: 1.5, speed: 1.65, ph: 0.4, dark: '#cbd5e1', light: '#64748b' },
      { name: 'venus',   rx: 0.19, r: 2.1, speed: 1.18, ph: 2.1, dark: '#fde68a', light: '#d97706' },
      { name: 'earth',   rx: 0.27, r: 2.4, speed: 0.88, ph: 4.0, dark: '#38bdf8', light: '#0284c7', moon: true },
      { name: 'mars',    rx: 0.35, r: 1.9, speed: 0.66, ph: 1.2, dark: '#fb923c', light: '#ea580c' },
      { name: 'jupiter', rx: 0.50, r: 4.0, speed: 0.42, ph: 3.2, dark: '#f59e0b', light: '#b45309', band: true },
      { name: 'saturn',  rx: 0.66, r: 3.4, speed: 0.30, ph: 5.4, dark: '#fcd34d', light: '#ca8a04', ring: true },
      { name: 'uranus',  rx: 0.81, r: 2.5, speed: 0.21, ph: 0.9, dark: '#67e8f9', light: '#0891b2' },
      { name: 'neptune', rx: 0.94, r: 2.4, speed: 0.15, ph: 2.8, dark: '#60a5fa', light: '#2563eb' },
    ];

    function spawnComet() {
      if (canvasW <= 60) return;
      const fromRight = rand() > 0.4;
      comets.push({
        x: fromRight ? canvasW - 12 : 12,
        y: 10 + rand() * 24,
        vx: (fromRight ? -1 : 1) * (135 + rand() * 80),
        vy: 18 + rand() * 22,
        life: 0,
        max: 0.95 + rand() * 0.35,
      });
    }

    return {
      resize(w, h, r) {
        canvasW = w; canvasH = h; ridge = r;
        if (bgStars.length === 0 && canvasW > 0) {
          for (let i = 0; i < 20; i++) {
            bgStars.push({
              x: 12 + rand() * Math.max(10, canvasW - 24),
              y: 6 + rand() * Math.max(10, ridge.y - 12),
              r: 0.5 + rand() * 0.55,
              ph: rand() * 6.28,
            });
          }
        }
      },
      puff(_c, decay) {
        if (decay < 0.2) {
          boost = 1.6;
          windRadius = 4;
          spawnComet();
        } else {
          boost = Math.min(1.0, boost + 0.35);
        }
      },
      hasActivePuffs() { return boost > 0.02 || windRadius >= 0 || comets.length > 0; },
      stepAndDraw(ctx, timeSec, dt, isLight) {
        ctx.clearRect(0, 0, canvasW, canvasH);
        if (canvasW <= 0 || ridge.w <= 80) return;
        if (dt > 0) {
          boost = Math.max(0, boost - dt * 1.15);
          simTime += dt * (1 + boost * 1.9);
          if (windRadius >= 0) {
            windRadius += dt * 190;
            if (windRadius > Math.min(ridge.w * 0.55, 290)) windRadius = -1;
          }
        }

        const cx = ridge.x + ridge.w * 0.5;
        const cy = ridge.y * 0.50;
        const maxRx = Math.min(ridge.w * 0.45, 265);
        const tilt = 0.25;

        // 1. 远景微弱深空星点
        ctx.fillStyle = isLight ? 'rgba(71,85,105,0.22)' : 'rgba(226,232,240,0.24)';
        for (const s of bgStars) {
          const a = 0.45 + 0.55 * Math.sin(timeSec * 1.2 + s.ph);
          ctx.globalAlpha = clamp01(a * 0.35);
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 2. 八大行星椭圆轨道线
        ctx.lineWidth = 0.65;
        for (let i = 0; i < PLANETS.length; i++) {
          const rx = maxRx * PLANETS[i].rx;
          const ry = rx * tilt;
          ctx.strokeStyle = isLight ? 'rgba(100,116,139,0.16)' : 'rgba(148,163,184,0.16)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 3. 发送消息时的金色太阳风波纹
        if (windRadius >= 0) {
          const prog = windRadius / Math.min(ridge.w * 0.55, 290);
          ctx.strokeStyle = isLight
            ? `rgba(217,119,6,${clamp01(0.45 * (1 - prog))})`
            : `rgba(253,224,71,${clamp01(0.55 * (1 - prog))})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, windRadius, windRadius * tilt, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 计算行星坐标并按 y 深度排序（后半圈在太阳后，前半圈在太阳前）
        const renderList = [{ isSun: true, y: cy }];
        for (const p of PLANETS) {
          const ang = simTime * p.speed + p.ph;
          const rx = maxRx * p.rx;
          const ry = rx * tilt;
          const x = cx + Math.cos(ang) * rx;
          const y = cy + Math.sin(ang) * ry;
          renderList.push({ isSun: false, p, x, y, depth: Math.sin(ang) });
        }
        renderList.sort((a, b) => a.y - b.y);

        // 4. 按前后景深绘制太阳与八大行星
        for (const item of renderList) {
          if (item.isSun) {
            const sunPulse = 1 + 0.08 * Math.sin(timeSec * 2.1) + boost * 0.14;
            const coronaR = 17 * sunPulse;
            const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coronaR);
            sg.addColorStop(0, isLight ? 'rgba(254,240,138,1)' : 'rgba(255,251,235,1)');
            sg.addColorStop(0.28, isLight ? 'rgba(245,158,11,0.92)' : 'rgba(251,191,36,0.95)');
            sg.addColorStop(0.6, 'rgba(249,115,22,0.32)');
            sg.addColorStop(1, 'rgba(249,115,22,0)');
            ctx.fillStyle = sg;
            ctx.beginPath(); ctx.arc(cx, cy, coronaR, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = isLight ? '#f59e0b' : '#fef08a';
            ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.fill();
            continue;
          }

          const { p, x, y, depth } = item;
          const scale = 0.88 + 0.18 * ((depth + 1) * 0.5);
          const pr = p.r * scale;
          const col = isLight ? p.light : p.dark;

          ctx.save();
          ctx.globalAlpha = clamp01(0.76 + 0.24 * ((depth + 1) * 0.5));

          // 土星后半环
          if (p.ring) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(-0.24);
            ctx.strokeStyle = isLight ? 'rgba(180,130,30,0.58)' : 'rgba(253,230,138,0.68)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.ellipse(0, 0, pr * 2.15, pr * 0.62, 0, Math.PI, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // 行星微光晕与球体
          const pg = ctx.createRadialGradient(x - pr * 0.25, y - pr * 0.25, 0, x, y, pr * 2.1);
          pg.addColorStop(0, col);
          pg.addColorStop(0.5, col + '55');
          pg.addColorStop(1, col + '00');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(x, y, pr * 2.1, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, pr, 0, Math.PI * 2); ctx.fill();

          // 木星条纹高光
          if (p.band) {
            ctx.strokeStyle = isLight ? 'rgba(254,243,199,0.55)' : 'rgba(255,251,235,0.45)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(x - pr * 0.82, y - pr * 0.2);
            ctx.lineTo(x + pr * 0.82, y - pr * 0.2);
            ctx.stroke();
          }

          // 土星前半环
          if (p.ring) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(-0.24);
            ctx.strokeStyle = isLight ? 'rgba(180,130,30,0.75)' : 'rgba(254,240,138,0.85)';
            ctx.lineWidth = 1.35;
            ctx.beginPath();
            ctx.ellipse(0, 0, pr * 2.15, pr * 0.62, 0, 0, Math.PI);
            ctx.stroke();
            ctx.restore();
          }

          // 地球绕转月球
          if (p.moon) {
            const ma = simTime * 4.2;
            const mx = x + Math.cos(ma) * (pr + 3.6);
            const my = y + Math.sin(ma) * (pr + 3.6) * 0.45;
            ctx.fillStyle = isLight ? '#64748b' : '#f1f5f9';
            ctx.beginPath(); ctx.arc(mx, my, 0.85, 0, Math.PI * 2); ctx.fill();
          }

          ctx.restore();
        }

        // 5. 发送消息时掠过的彗星
        for (let i = comets.length - 1; i >= 0; i--) {
          const c = comets[i];
          if (dt > 0) {
            c.life += dt;
            if (c.life > c.max) { comets.splice(i, 1); continue; }
            c.x += c.vx * dt; c.y += c.vy * dt;
          }
          const alpha = Math.sin((c.life / c.max) * Math.PI);
          const spd = Math.hypot(c.vx, c.vy) || 1;
          const tx = c.x - (c.vx / spd) * 44;
          const ty = c.y - (c.vy / spd) * 44;
          const cg = ctx.createLinearGradient(c.x, c.y, tx, ty);
          cg.addColorStop(0, isLight ? `rgba(2,132,199,${alpha})` : `rgba(224,242,254,${alpha})`);
          cg.addColorStop(0.4, isLight ? `rgba(56,189,248,${alpha * 0.45})` : `rgba(125,211,252,${alpha * 0.55})`);
          cg.addColorStop(1, 'rgba(125,211,252,0)');
          ctx.strokeStyle = cg; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.fillStyle = isLight ? '#0284c7' : '#ffffff';
          ctx.globalAlpha = clamp01(alpha);
          ctx.beginPath(); ctx.arc(c.x, c.y, 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      },
    };
  }

  function createTopEngine(themeId) {
    switch (themeId) {
      case 'sakura': return createPetalLeafTopEngine('sakura');
      case 'autumn': return createPetalLeafTopEngine('autumn');
      case 'osmanthus': return createPetalLeafTopEngine('osmanthus');
      case 'firefly': return createFireflyTopEngine();
      case 'rain': return createRainTopEngine();
      case 'fireworks': return createFireworksTopEngine();
      case 'ember': return createEmberTopEngine();
      case 'aurora': return createAuroraTopEngine();
      case 'circuit': return createCircuitTopEngine();
      case 'halloween': return createHalloweenTopEngine();
      case 'qixi': return createQixiTopEngine();
      case 'ink': return createInkTopEngine();
      case 'dandelion': return createDandelionTopEngine();
      case 'prism': return createPrismTopEngine();
      case 'caustics': return createCausticsTopEngine();
      case 'film': return createFilmTopEngine();
      case 'liquid': return createLiquidTopEngine();
      case 'wave': return createWaveTopEngine();
      case 'sand': return createSandTopEngine();
      case 'cat': return createCatTopEngine();
      case 'grass': return createGrassTopEngine();
      case 'constellation': return createConstellationTopEngine(false);
      case 'constellation_v2': return createConstellationTopEngine(true);
      case 'solar': return createSolarSystemTopEngine();
      case 'breath': return createBreathTopEngine();
      case 'momentum': return createMomentumTopEngine();
      case 'prism_classic': return createPrismClassicTopEngine();
      case 'constellation_classic': return createConstellationClassicTopEngine();
      case 'snow':
      default: return createSnowTopEngine();
    }
  }

  // ============================================================================
  // 5. 挂载控制器（支持主题热切换、防裁切追踪、输入联动）
  // ============================================================================
  const activeMounts = new Map();

  function readInputLength(inputEl) {
    if (!inputEl) return 0;
    if ('value' in inputEl && typeof inputEl.value === 'string') return inputEl.value.trim().length;
    return (inputEl.innerText || inputEl.textContent || '').trim().length;
  }

  function mountHolidayEffect(hostEl, inputEl) {
    if (!hostEl || activeMounts.has(hostEl) || !hostEl.isConnected) return;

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

    let currentThemeId = globalCfg.theme;
    let destroyed = false;

    // --- 角落层 ---
    let cornerWrap = null, cornerCanvas = null, cornerCtx = null;
    let cornerW = 0, cornerH = 0, cornerTr = 20, cornerBl = 20;
    let targetGrow = calcCornerGrow(lastTextLen);
    let curGrow = reducedMotion ? 1 : 0;
    let cornerRaf = 0, cornerPrevTs = 0;

    function drawCornerNow() {
      if (!globalCfg.enableCorner || !cornerCtx || cornerW <= 0 || cornerH <= 0) return;
      renderCorner({
        ctx: cornerCtx, width: cornerW, height: cornerH,
        grow: reducedMotion ? 1 : curGrow,
        topRightRadius: cornerTr, bottomLeftRadius: cornerBl,
        themeId: currentThemeId, isLight: detectIsLight(hostEl),
      });
    }

    function stopCornerAnim() {
      if (cornerRaf) { cancelAnimationFrame(cornerRaf); cornerRaf = 0; }
      cornerPrevTs = 0;
    }

    function stepCorner(ts) {
      cornerRaf = 0;
      if (destroyed || document.hidden || !globalCfg.enableCorner) { cornerPrevTs = 0; return; }
      const dt = cornerPrevTs > 0 ? Math.min(0.05, (ts - cornerPrevTs) / 1000) : 0.016;
      cornerPrevTs = ts;
      const diff = targetGrow - curGrow;
      if (Math.abs(diff) > 0.003) {
        curGrow += diff * Math.min(1, dt * (diff > 0 ? 1.1 : 3.4));
        drawCornerNow();
        cornerRaf = requestAnimationFrame(stepCorner);
      } else {
        if (curGrow !== targetGrow) { curGrow = targetGrow; drawCornerNow(); }
        cornerPrevTs = 0;
      }
    }

    function startCornerAnim() {
      if (destroyed || reducedMotion || document.hidden || !globalCfg.enableCorner) return;
      if (!cornerRaf && Math.abs(targetGrow - curGrow) > 0.003) {
        cornerPrevTs = 0;
        cornerRaf = requestAnimationFrame(stepCorner);
      }
    }

    function ensureCornerDom() {
      if (!globalCfg.enableCorner) {
        if (cornerWrap) cornerWrap.style.display = 'none';
        stopCornerAnim();
        return;
      }
      if (!cornerWrap) {
        cornerWrap = document.createElement('div');
        cornerWrap.setAttribute('data-ag-holiday-corner', '1');
        cornerWrap.setAttribute('aria-hidden', 'true');
        cornerWrap.style.cssText = 'pointer-events:none;position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:1;';
        cornerCanvas = document.createElement('canvas');
        cornerCanvas.style.cssText = 'position:absolute;left:0;top:0;display:block;pointer-events:none;';
        cornerWrap.appendChild(cornerCanvas);
        hostEl.appendChild(cornerWrap);
      }
      cornerWrap.style.display = 'block';
      const w = hostEl.clientWidth, h = hostEl.clientHeight;
      if (w > 0 && h > 0) {
        const cs = window.getComputedStyle(hostEl);
        cornerTr = parseRadius(cs, 'borderTopRightRadius');
        cornerBl = parseRadius(cs, 'borderBottomLeftRadius');
        cornerW = w; cornerH = h;
        cornerCtx = setupCanvas(cornerCanvas, w, h);
        drawCornerNow();
        startCornerAnim();
      }
    }

    // --- 顶部动态层 ---
    const needsFixedTop = hostCs.overflow === 'hidden' || hostCs.overflowY === 'hidden' || hostCs.overflow === 'clip' || hostCs.overflowY === 'clip';
    let topEngine = createTopEngine(currentThemeId);
    let topWrap = null, topCanvas = null, topCtx = null;
    let topRaf = 0, topPrevTs = 0, topLastDraw = 0, topLastW = 0;
    let isIntersecting = true, lastPuffTs = 0, prevTopTextLen = lastTextLen;

    function syncFixedTopRect() {
      if (!needsFixedTop || !topWrap) return;
      const rect = hostEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) { topWrap.style.display = 'none'; return; }
      topWrap.style.display = globalCfg.enableTop ? 'block' : 'none';
      topWrap.style.left = `${Math.round(rect.left)}px`;
      topWrap.style.top = `${Math.round(rect.top)}px`;
      topWrap.style.width = `${Math.round(rect.width)}px`;
      topWrap.style.height = `${Math.round(rect.height)}px`;
    }

    function stopTopAnim() {
      if (topRaf) { cancelAnimationFrame(topRaf); topRaf = 0; }
      topLastDraw = topPrevTs = 0;
    }

    function stepTop(ts) {
      topRaf = 0;
      if (destroyed || document.hidden || !isIntersecting || !globalCfg.enableTop) { topLastDraw = topPrevTs = 0; return; }
      if (needsFixedTop) syncFixedTopRect();
      const fastTheme = ['rain', 'circuit', 'fireworks', 'wave', 'cat', 'liquid', 'momentum', 'prism', 'constellation', 'constellation_v2', 'solar'].includes(currentThemeId);
      if (fastTheme || topEngine.hasActivePuffs() || topLastDraw === 0 || ts - topLastDraw >= 33) {
        const dt = topPrevTs > 0 ? Math.min(0.05, (ts - topPrevTs) / 1000) : 0.016;
        topLastDraw = topPrevTs = ts;
        if (topCtx) topEngine.stepAndDraw(topCtx, ts / 1000, dt, detectIsLight(hostEl));
      }
      topRaf = requestAnimationFrame(stepTop);
    }

    function startTopAnim() {
      if (destroyed || reducedMotion || document.hidden || !isIntersecting || !globalCfg.enableTop) return;
      if (!topRaf) { topLastDraw = topPrevTs = 0; topRaf = requestAnimationFrame(stepTop); }
    }

    function ensureTopDom(forceResize = false) {
      if (!globalCfg.enableTop) {
        if (topWrap) topWrap.style.display = 'none';
        stopTopAnim();
        return;
      }
      if (!topWrap) {
        topWrap = document.createElement('div');
        topWrap.setAttribute('data-ag-holiday-top', '1');
        topWrap.setAttribute('aria-hidden', 'true');
        topCanvas = document.createElement('canvas');
        topCanvas.setAttribute('aria-hidden', 'true');
        topCanvas.style.cssText = 'position:absolute;left:-16px;top:-101px;display:block;pointer-events:none;';
        topWrap.appendChild(topCanvas);
        if (needsFixedTop) {
          topWrap.style.cssText = 'pointer-events:none;position:fixed;z-index:2147483000;overflow:visible;';
          document.body.appendChild(topWrap);
        } else {
          topWrap.style.cssText = 'pointer-events:none;position:absolute;inset:0;z-index:20;overflow:visible;contain:layout;';
          hostEl.appendChild(topWrap);
        }
      }
      topWrap.style.display = 'block';
      if (needsFixedTop) syncFixedTopRect();
      const w = hostEl.clientWidth;
      if (w > 0 && (w !== topLastW || forceResize)) {
        topLastW = w;
        const cw = w + 32;
        topCtx = setupCanvas(topCanvas, cw, 124);
        topEngine.resize(cw, 124, { x: 11, y: 96, w: w + 10 });
        if (reducedMotion && topCtx) topEngine.stepAndDraw(topCtx, 0, 0, detectIsLight(hostEl));
        else startTopAnim();
      } else if (w > 0) {
        startTopAnim();
      }
    }

    listeners.add((len) => {
      const nextGrow = calcCornerGrow(len);
      if (nextGrow !== targetGrow) {
        targetGrow = nextGrow;
        if (reducedMotion && cornerCanvas) cornerCanvas.style.opacity = targetGrow.toFixed(3);
        else startCornerAnim();
      }
      if (!reducedMotion && !document.hidden && isIntersecting && globalCfg.enableTop) {
        const now = performance.now();
        if (len === 0 && prevTopTextLen >= 2) topEngine.puff(22, 0.04);
        else if (len > 0 && now - lastPuffTs > 90) { lastPuffTs = now; topEngine.puff(5, 0.74); }
      }
      prevTopTextLen = len;
    });

    const resizeObserver = new ResizeObserver(() => {
      if (destroyed) return;
      ensureCornerDom();
      ensureTopDom(false);
    });
    resizeObserver.observe(hostEl);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        isIntersecting = last ? last.isIntersecting : false;
        if (isIntersecting) startTopAnim();
        else stopTopAnim();
      },
      { rootMargin: '120px' }
    );
    intersectionObserver.observe(hostEl);

    const onVisibility = () => {
      if (document.hidden) { stopCornerAnim(); stopTopAnim(); }
      else { startCornerAnim(); startTopAnim(); }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onScrollOrResize = () => { if (needsFixedTop) syncFixedTopRect(); };
    if (needsFixedTop) {
      window.addEventListener('scroll', onScrollOrResize, true);
      window.addEventListener('resize', onScrollOrResize, true);
    }

    ensureCornerDom();
    ensureTopDom(true);

    activeMounts.set(hostEl, {
      refresh() {
        const themeChanged = currentThemeId !== globalCfg.theme;
        if (themeChanged) {
          currentThemeId = globalCfg.theme;
          topEngine = createTopEngine(currentThemeId);
          curGrow = reducedMotion ? 1 : Math.min(curGrow, 0.25);
        }
        ensureCornerDom();
        ensureTopDom(themeChanged);
        drawCornerNow();
        startCornerAnim();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        stopCornerAnim();
        stopTopAnim();
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        if (needsFixedTop) {
          window.removeEventListener('scroll', onScrollOrResize, true);
          window.removeEventListener('resize', onScrollOrResize, true);
        }
        for (const fn of inputCleanup) fn();
        cornerWrap?.remove();
        topWrap?.remove();
        if (restorePosition) {
          hostEl.style.position = hostEl.dataset.agHolidayOrigPos || '';
          delete hostEl.dataset.agHolidayOrigPos;
        }
        activeMounts.delete(hostEl);
      },
    });
  }

  // ============================================================================
  // 6. 站点智能识别与挂载
  // ============================================================================
  const SITE_RULES = [
    {
      match: /127\.0\.0\.1|localhost/,
      host: '#antigravity\\.agentSidePanelInputBox',
      input: '#antigravity\\.agentSidePanelInputBox [contenteditable="true"], #antigravity\\.agentSidePanelInputBox textarea',
    },
    {
      match: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/,
      host: 'form[data-type="composer"] [class*="rounded"], form .bg-token-bg-primary, form .rounded-3xl, form .rounded-\\[26px\\]',
      input: '#prompt-textarea, textarea, [contenteditable="true"]',
    },
    {
      match: /(^|\.)claude\.ai$/,
      host: 'fieldset > div, [data-testid="chat-input-ssr"], .ProseMirror',
      input: '.ProseMirror, [contenteditable="true"], textarea',
      climbToCard: true,
    },
    {
      match: /(^|\.)gemini\.google\.com$/,
      host: '.input-area-container, .text-input-field, rich-textarea',
      input: 'rich-textarea [contenteditable="true"], .ql-editor, textarea',
      climbToCard: true,
    },
    {
      match: /(^|\.)deepseek\.com$/,
      host: '#chat-input',
      input: '#chat-input, textarea',
      climbToCard: true,
    },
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
      if (rect.width >= 240 && rect.height >= 42 && (radius >= 8 || (hasBorder && hasBg))) best = cur;
      cur = cur.parentElement;
      depth++;
    }
    return best;
  }

  function scanAndMount() {
    for (const [el, ctrl] of activeMounts.entries()) {
      if (!el.isConnected) ctrl.destroy();
    }
    if (!isSiteEnabled()) return;
    if (globalCfg.theme === 'snow' && document.querySelector('[data-testid="holiday-snow-overlay"]')) return;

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

    const inputs = [...document.querySelectorAll('textarea, [contenteditable="true"][role="textbox"], [contenteditable="true"]')];
    let bestInput = null, bestScore = -1;
    for (const el of inputs) {
      if (!isVisibleLarge(el, 240, 30)) continue;
      if (el.closest('pre, code, .monaco-editor, .CodeMirror, .cm-editor')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height > 320) continue;
      const score = rect.width + (rect.top > window.innerHeight * 0.4 ? 300 : 0);
      if (score > bestScore) { bestScore = score; bestInput = el; }
    }
    if (bestInput) {
      const card = findCardContainer(bestInput);
      if (card && isVisibleLarge(card, 240, 38)) mountHolidayEffect(card, bestInput);
    }
  }

  function destroyAll() {
    for (const ctrl of [...activeMounts.values()]) ctrl.destroy();
  }

  function refreshAll() {
    if (!isSiteEnabled()) { destroyAll(); return; }
    for (const ctrl of activeMounts.values()) ctrl.refresh();
    scanAndMount();
  }

  // ============================================================================
  // 7. Toast 提示、可视化主题选择面板与手动点选元素
  // ============================================================================
  let toastTimer = null;
  function showToast(text) {
    if (!document.body) return;
    let el = document.getElementById('ag-holiday-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ag-holiday-toast';
      el.style.cssText =
        'position:fixed;top:20px;left:50%;transform:translateX(-50%) translateY(-6px);z-index:2147483647;background:rgba(24,24,27,0.92);color:#f4f4f5;border:1px solid rgba(255,255,255,0.18);border-radius:8px;padding:8px 16px;font-size:13px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,0.45);opacity:0;transition:opacity 140ms ease,transform 140ms ease;pointer-events:none;user-select:none;backdrop-filter:blur(8px);';
      document.body.appendChild(el);
    }
    el.textContent = text;
    if (toastTimer) clearTimeout(toastTimer);
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%) translateY(0)';
    });
    toastTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-50%) translateY(-6px)';
    }, 1800);
  }

  function setTheme(themeId, silent = false) {
    if (!THEMES.some((t) => t.id === themeId)) return;
    globalCfg.theme = themeId;
    gmSet(STORAGE_KEY_GLOBAL, globalCfg);
    refreshAll();
    rebuildMenu();
    if (!silent) {
      const meta = getThemeMeta(themeId);
      showToast(`${meta.icon} 已切换特效主题：${meta.name} (Alt + S)`);
    }
  }

  function cycleTheme() {
    const idx = THEMES.findIndex((t) => t.id === globalCfg.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    setTheme(next.id, false);
  }

  function openThemePanel() {
    const existing = document.getElementById('ag-holiday-panel-backdrop');
    if (existing) { existing.remove(); return; }

    const backdrop = document.createElement('div');
    backdrop.id = 'ag-holiday-panel-backdrop';
    backdrop.style.cssText =
      'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;';

    const panel = document.createElement('div');
    panel.style.cssText =
      'width:660px;max-width:94vw;max-height:84vh;overflow-y:auto;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);border-radius:12px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,0.55);';

    function renderPanel() {
      const colorLabel = { auto: '自动配色', dark: '强制深色', light: '强制浅色' }[globalCfg.colorMode];
      panel.innerHTML = '';

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;';
      const title = document.createElement('div');
      title.textContent = 'Antigravity 氛围特效主题 (Alt + S 切换)';
      title.style.cssText = 'font-size:14px;font-weight:600;';
      const closeBtn = document.createElement('button');
      closeBtn.textContent = '✕';
      closeBtn.style.cssText = 'background:transparent;border:none;color:#a1a1aa;font-size:15px;cursor:pointer;padding:2px 6px;';
      closeBtn.onclick = () => backdrop.remove();
      header.append(title, closeBtn);

      const grid = document.createElement('div');
      grid.style.cssText = 'display:flex;flex-direction:column;gap:10px;margin-bottom:12px;';
      const cats = [...new Set(THEMES.map((t) => t.cat || '其他'))];
      for (const cat of cats) {
        const secTitle = document.createElement('div');
        secTitle.textContent = cat;
        secTitle.style.cssText = 'font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.04em;margin-top:2px;';
        const catGrid = document.createElement('div');
        catGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;';
        for (const t of THEMES.filter((item) => (item.cat || '其他') === cat)) {
          const active = globalCfg.theme === t.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.style.cssText = `text-align:left;padding:8px 10px;border-radius:8px;cursor:pointer;border:1px solid ${
            active ? '#60a5fa' : 'rgba(255,255,255,0.1)'
          };background:${active ? 'rgba(96,165,250,0.16)' : 'rgba(255,255,255,0.03)'};color:#f4f4f5;transition:background 120ms;`;
          btn.innerHTML = `<div style="font-size:13px;font-weight:600;margin-bottom:2px;">${t.icon} ${t.name}</div><div style="font-size:11px;color:#a1a1aa;line-height:1.35;">${t.desc}</div>`;
          btn.onclick = () => {
            setTheme(t.id, true);
            renderPanel();
          };
          catGrid.appendChild(btn);
        }
        grid.append(secTitle, catGrid);
      }

      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);';

      const makeToggle = (label, on, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.style.cssText = `font-size:12px;padding:5px 10px;border-radius:6px;cursor:pointer;border:1px solid ${
          on ? 'rgba(96,165,250,0.6)' : 'rgba(255,255,255,0.14)'
        };background:${on ? 'rgba(96,165,250,0.18)' : 'rgba(255,255,255,0.05)'};color:#f4f4f5;`;
        b.onclick = () => { onClick(); renderPanel(); };
        return b;
      };

      controls.append(
        makeToggle(`${isSiteEnabled() ? '✅' : '⬜'} 本站启用`, isSiteEnabled(), () => {
          siteCfg.enabled = !isSiteEnabled();
          gmSet(STORAGE_KEY_SITE, siteCfg);
          refreshAll();
          rebuildMenu();
        }),
        makeToggle(`${globalCfg.enableTop ? '✅' : '⬜'} 顶部动效`, globalCfg.enableTop, () => {
          globalCfg.enableTop = !globalCfg.enableTop;
          gmSet(STORAGE_KEY_GLOBAL, globalCfg);
          refreshAll();
          rebuildMenu();
        }),
        makeToggle(`${globalCfg.enableCorner ? '✅' : '⬜'} 角落纹理`, globalCfg.enableCorner, () => {
          globalCfg.enableCorner = !globalCfg.enableCorner;
          gmSet(STORAGE_KEY_GLOBAL, globalCfg);
          refreshAll();
          rebuildMenu();
        }),
        makeToggle(`🎨 ${colorLabel}`, true, () => {
          const order = ['auto', 'dark', 'light'];
          globalCfg.colorMode = order[(order.indexOf(globalCfg.colorMode) + 1) % order.length];
          gmSet(STORAGE_KEY_GLOBAL, globalCfg);
          refreshAll();
          rebuildMenu();
        }),
        makeToggle('🎯 手动点选元素', false, () => {
          backdrop.remove();
          startElementPicker();
        })
      );

      panel.append(header, grid, controls);
    }

    renderPanel();
    backdrop.appendChild(panel);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.remove(); });
    document.body.appendChild(backdrop);
  }

  function buildCssPath(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body && parts.length < 5) {
      let seg = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift(`#${CSS.escape(cur.id)}`); break; }
      const parent = cur.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter((c) => c.tagName === cur.tagName);
        if (siblings.length > 1) seg += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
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
    tip.textContent = '点击任意输入框/卡片挂载特效（按 Esc 取消）';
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
        siteCfg.customSelector = buildCssPath(target);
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
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); cleanup(); } }
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  }

  // ============================================================================
  // 8. 油猴菜单、快捷键（Alt + S）与 DOM 观察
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
    const curMeta = getThemeMeta();
    const colorLabel = { auto: '自动检测', dark: '强制深色', light: '强制浅色' }[globalCfg.colorMode] || '自动检测';

    menuIds.push(
      GM_registerMenuCommand(`🎛️ 打开主题选择面板（当前：${curMeta.icon} ${curMeta.name}）`, () => {
        openThemePanel();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`🔀 切换下一个主题 (Alt + S)`, () => {
        cycleTheme();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`${isSiteEnabled() ? '✅' : '⬜'} 当前站点启用特效`, () => {
        siteCfg.enabled = !isSiteEnabled();
        gmSet(STORAGE_KEY_SITE, siteCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand(`🎨 配色模式：${colorLabel}（点击切换）`, () => {
        const order = ['auto', 'dark', 'light'];
        globalCfg.colorMode = order[(order.indexOf(globalCfg.colorMode) + 1) % order.length];
        gmSet(STORAGE_KEY_GLOBAL, globalCfg);
        refreshAll();
        rebuildMenu();
      })
    );
    menuIds.push(
      GM_registerMenuCommand('🎯 手动点选页面元素挂载', () => {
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

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS')) {
        e.preventDefault();
        e.stopPropagation();
        cycleTheme();
      }
    },
    true
  );

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = null; scanAndMount(); }, 350);
  }

  const domObserver = new MutationObserver(() => { if (isSiteEnabled()) scheduleScan(); });

  if (document.body) {
    domObserver.observe(document.body, { childList: true, subtree: true });
    rebuildMenu();
    scanAndMount();
  }
})();
