(() => {
  if (typeof window === 'undefined') return;
  const fingerprint = window.__antigravityZhPatchRequestedFingerprint || 'app-2.38.0-20261207-r35';
  if (window.__antigravityZhPatchInstalled === true && window.__observedDocument === document && window.__antigravityZhPatchFingerprint === fingerprint) return;
  const updating = window.__antigravityZhPatchInstalled === true && window.__observedDocument === document;
  if (typeof window.__antigravityZhPatchCleanup === 'function') window.__antigravityZhPatchCleanup();
  window.__antigravityZhPatchInstalled = true;
  window.__observedDocument = document;
  window.__antigravityZhPatchFingerprint = fingerprint;
  let observer;
  let cancelled = false;
  let flushScheduler;
  let removeToggleUI = null;
  let removePreferenceSync = null;
  let closeHansModal = null;
  let hansThemeStyle = null;
  let ideNlsChanges = [];
  window.__antigravityZhPatchCleanup = () => {
    cancelled = true;
    observer?.disconnect();
    window.removeEventListener('DOMContentLoaded', run);
    flushScheduler?.cancel();
    for (const [id, entry] of pendingBridgeCalls) {
      clearTimeout(entry.timer);
      entry.resolve({ ok: false, cancelled: true, error: '汉化实例已清理' });
      pendingBridgeCalls.delete(id);
    }
    restoreIdeNlsMessages();
    removePreferenceSync?.();
    closeHansModal?.();
    removeToggleUI?.();
    hansThemeStyle?.remove();
    if (window.__antigravityZhSetLang === setLang) delete window.__antigravityZhSetLang;
    if (window.__antigravityZhExitAndRestore === exitAndRestore) delete window.__antigravityZhExitAndRestore;
    if (window.__antigravityHansBridgeResolve === resolveBridgeCall) delete window.__antigravityHansBridgeResolve;
  };

  // ===== 中英切换：记录每个被改写节点的原文，切回英文时按原样还原 =====
  // WeakMap 挂在 window 上，词库热更新后新实例仍能还原旧实例翻译过的节点。
  const LANG_KEY = 'antigravityHansLang';
  const POS_KEY = 'antigravityHansTogglePos';
  const ENTRY_POS_KEY = 'antigravityHansEntryPos';
  const RELEASES_URL = 'https://github.com/yuexps/Antigravity-Hans/releases';
  const originals = window.__antigravityZhOriginals ||
    (window.__antigravityZhOriginals = { texts: new WeakMap(), attrs: new WeakMap() });

  // 偏好持久化（localStorage）
  function loadPref(key) {
    try { return window.localStorage?.getItem(key) ?? null; } catch (_e) { return null; } // data: 页面无 localStorage
  }
  function savePref(key, value) {
    try { window.localStorage?.setItem(key, value); } catch (_e) { /* ignore */ }
  }

  function readEntryPos(value) {
    return value === 'floating' || value === 'titlebar' ? value : null;
  }

  let lang = loadPref(LANG_KEY) === 'en' ? 'en' : 'zh';
  let entryPos = readEntryPos(window.__antigravityHansEntryPos) ?? readEntryPos(loadPref(ENTRY_POS_KEY)) ?? 'titlebar';
  if (originals.docLang === undefined) originals.docLang = null;

  // 自定义翻译名单（由启动器从 custom-translations.txt 注入）：[[原文, 译文], ...]
  // 整段文本与原文一致（忽略大小写和首尾空白）时优先使用；译文为空表示保留英文原文。
  const customTranslations = new Map();
  for (const item of Array.isArray(window.__antigravityZhCustom) ? window.__antigravityZhCustom : []) {
    if (!Array.isArray(item)) continue;
    const key = String(item[0] ?? '').trim().toLowerCase();
    const target = String(item[1] ?? '').trim();
    if (!key) continue;
    customTranslations.set(key, target);
  }

  // 内置预设「选项名保留英文」：默认关闭，可在悬浮按钮菜单（双击或右键）中勾选。
  // 仅包含选项名 / 档位名，说明文字照常汉化；custom-translations.txt 的个人规则优先于预设。
  const ENGLISH_LABELS_KEY = 'antigravityHansEnglishLabels';
  const englishLabelsPreset = new Set([
    // 对话权限预设菜单
    'This Conversation', 'Request Review', 'Default', 'Auto', 'Turbo',
    // 模型推理强度档位
    'Extra High', 'High', 'Medium', 'Low',
    // 模型选择器选项
    'Orchestrator',
  ].map((item) => item.toLowerCase()));
  let englishLabels = loadPref(ENGLISH_LABELS_KEY) === '1';

  // 写入译文并记录原文。若节点当前值不是上次写入的译文，说明应用自己更新了文本，以当前值为新原文。
  function writeText(node, value) {
    const prev = node.nodeValue;
    const record = originals.texts.get(node);
    if (record && record.zh === prev) record.zh = value;
    else originals.texts.set(node, { orig: prev, zh: value });
    node.nodeValue = value;
  }

  function writeAttr(element, name, value) {
    const prev = element.getAttribute(name);
    let map = originals.attrs.get(element);
    if (!map) originals.attrs.set(element, (map = new Map()));
    const record = map.get(name);
    if (record && record.zh === prev) record.zh = value;
    else map.set(name, { orig: prev, zh: value });
    element.setAttribute(name, value);
  }

  function restoreTrackedNode(node) {
    const text = originals.texts.get(node);
    if (text) {
      // 仅还原仍是本脚本译文的节点；已被应用改写的内容保持不动。
      if (node.nodeValue === text.zh) node.nodeValue = text.orig;
      originals.texts.delete(node);
    }
    const attrs = originals.attrs.get(node);
    if (attrs) {
      for (const [name, record] of attrs) {
        if (node.getAttribute(name) === record.zh) node.setAttribute(name, record.orig);
      }
      originals.attrs.delete(node);
    }
    node.__zh_patched = false;
  }

  function restoreOriginals() {
    const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      restoreTrackedNode(node);
    }
  }

  /*
   * Visual Studio Code Localization Packs
   * Copyright (c) Microsoft Corporation. All rights reserved.
   * MIT License
   *
   * Permission is hereby granted, free of charge, to any person obtaining a copy
   * of this software and associated documentation files (the "Software"), to deal
   * in the Software without restriction, including without limitation the rights
   * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   * copies of the Software, and to permit persons to whom the Software is
   * furnished to do so, subject to the following conditions:
   *
   * The above copyright notice and this permission notice shall be included in all
   * copies or substantial portions of the Software.
   *
   * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   * SOFTWARE.
   */
  // VS Code localization data: microsoft/vscode-loc commit 1f1da543, MIT; additional Antigravity translations.
  // 格式：[索引, 原文, 译文]
  const ideNlsSupplement = [
    /* __IDE_NLS_ENTRIES__ */
  ];

  // 仅在已验证的 IDE 2.6.0-2.8.0 工作台布局下补充未翻译的原生 NLS 条目
  function applyIdeNlsMessages() {
    if (!window.location?.pathname?.endsWith('workbench.html') ||
      typeof window._VSCODE_NLS_LANGUAGE !== 'string' ||
      window._VSCODE_NLS_LANGUAGE.toLowerCase() !== 'zh-cn') return;
    const messages = window._VSCODE_NLS_MESSAGES;
    if (!Array.isArray(messages) || messages.length !== 16558 ||
      messages[3864] !== 'Used to represent onboardingsteps which have not been completed' ||
      messages[3865] !== 'Used to represent onboarding steps which have been completed' ||
      messages[3866] !== 'Code with Agent') return;
    for (const [index, original, translated] of ideNlsSupplement) {
      if (messages[index] !== original) continue;
      const custom = customTranslations.get(original.trim().toLowerCase());
      const replacement = custom === undefined ? translated : (custom || original);
      if (replacement === original) continue;
      try {
        messages[index] = replacement;
        if (messages[index] === replacement) ideNlsChanges.push({ messages, index, original, translated: replacement });
      } catch (_e) { /* Some workbenches may expose read-only localization data. */ }
    }
  }

  function restoreIdeNlsMessages() {
    for (const { messages, index, original, translated } of ideNlsChanges) {
      try { if (messages[index] === translated) messages[index] = original; } catch (_e) { /* ignore */ }
    }
    ideNlsChanges = [];
  }

  const phrases = new Map([
    /* __PHRASES_ENTRIES__ */
  ]);

  // 根据长度倒序排序
  /* __RULES_MODULE__ */

  function translateNode(root) {
    if (!root) return;
    if (shouldSkipSubtree(root)) {
      if (!isProtectedRenderedContent(root)) return;
      restoreTrackedNode(root);
      // 正文容器可能在挂载后取得身份，继续遍历并还原已有误译。
      if (root.nodeType === Node.TEXT_NODE) return;
    }
    if (root.nodeType === Node.TEXT_NODE) {
      if (shouldSkip(root)) return;
      if (!isInAntigravityContainer(root)) return;
      if (root.__zh_patched) return;
      const val = root.nodeValue || '';
      const translated = translateTextValue(root);
      if (translated !== val) writeText(root, translated);
      root.__zh_patched = true;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) {
      if (!root.__zh_patched && !shouldSkip(root)) {
        // 节点可能先被插入、后被 React/Vue 补上容器 class。未处于目标容器时
        // 不能标记为已处理，否则后续容器就绪后不会再翻译它的子树。
        if (isInAntigravityContainer(root)) {
          translateElement(root);
          root.__zh_patched = true;
        }
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (shouldSkip(node)) {
        if (isProtectedRenderedContent(node)) restoreTrackedNode(node);
        continue;
      }
      if (node.__zh_patched) continue;
      if (node.nodeType === Node.TEXT_NODE) {
        if (!isInAntigravityContainer(node)) continue;
        const val = node.nodeValue || '';
        const translated = translateTextValue(node);
        if (translated !== val) writeText(node, translated);
        node.__zh_patched = true;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (!isInAntigravityContainer(node)) continue;
        translateElement(node);
        node.__zh_patched = true;
      }
    }
  }

  // 同步微任务即时处理调度器：消除 setTimeout(0) 宏任务延迟，避免 DOM 挂载与浏览器绘制之间的闪烁
  function createFlushScheduler(flush) {
    let isCancelled = false;
    const cancel = () => {
      isCancelled = true;
    };
    const schedule = (newNodes, newElements) => {
      if (isCancelled) return;
      const batchNodes = [...new Set(newNodes)];
      const batchElements = [...new Set(newElements)];
      flush(batchNodes, batchElements);
    };
    return { schedule, cancel };
  }

  function applyChinese(resetMarks) {
    if (originals.docLang === null) originals.docLang = document.documentElement.lang || '';
    document.documentElement.lang = 'zh-CN';
    if (resetMarks) {
      // 更新规则时恢复旧版误译的名称，再跳过这些节点。
      restoreProtectedCustomizationNames();
      const stale = document.createTreeWalker(document, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let node = stale.nextNode(); node; node = stale.nextNode()) node.__zh_patched = false;
    }
    translateNode(document);
  }

  function setLang(next, persist = true) {
    next = next === 'en' ? 'en' : 'zh';
    if (cancelled || next === lang) return;
    lang = next;
    if (persist) savePref(LANG_KEY, next);
    if (next === 'en') {
      flushScheduler?.cancel();
      restoreIdeNlsMessages();
      restoreOriginals();
      if (originals.docLang !== null) document.documentElement.lang = originals.docLang;
    } else {
      applyIdeNlsMessages();
      applyChinese(true);
    }
    updateToggleUI();
    broadcastPreferenceState();
  }

  // 开关「选项名保留英文」预设；中文状态下先还原再按新规则重译，英文状态下仅记录偏好
  function setEnglishLabels(next, persist = true) {
    next = !!next;
    if (cancelled || next === englishLabels) return;
    englishLabels = next;
    if (persist) savePref(ENGLISH_LABELS_KEY, next ? '1' : '0');
    if (lang === 'zh') {
      flushScheduler?.cancel();
      restoreOriginals();
      applyChinese(true);
    }
    updateToggleUI();
    broadcastPreferenceState();
  }

  // IDE 智能体面板的注入路由（与主进程、桥接注入白名单一致），用于识别需要跟随工作台语言偏好的子帧。
  const ideAgentStaticRoutes = new Set([
    '/', '/settings-standalone', '/terminal-standalone', '/history', '/multi', '/new-project', '/artifact',
  ]);
  const ideAgentDynamicRouteRe = /^(?:\/c\/[A-Za-z0-9_-]+|\/forked\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+|\/view\/[A-Za-z0-9_-]+|\/battle\/[A-Za-z0-9_-]+|\/sidecars\/(?:triggers\/)?[A-Za-z0-9._-]+|\/customizations(?:\/browse|\/(?:plugins|sidecars)\/[A-Za-z0-9._-]+|\/marketplaces\/[A-Za-z0-9._-]+\/(?:plugins|skills|bundles)\/[A-Za-z0-9._-]+)?)$/;

  function isIdeAgentRoute(pathname) {
    if (ideAgentStaticRoutes.has(pathname)) return true;
    return !pathname.includes('..') && ideAgentDynamicRouteRe.test(pathname);
  }

  // IDE 的智能体 iframe 与工作台属于不同来源，不能依赖跨来源 storage 事件。
  // 父窗口只响应本机 iframe 的状态请求；子页面只接受来自顶层窗口的状态。
  const preferencePeers = new Map();
  const preferenceRequest = 'antigravity-hans-preferences-request';
  const preferenceState = 'antigravity-hans-preferences-state';
  function sendPreferenceState(peer, origin) {
    try {
      if (peer.closed) { preferencePeers.delete(peer); return; }
      peer.postMessage({ type: preferenceState, lang, englishLabels }, origin);
    }
    catch (_e) { preferencePeers.delete(peer); }
  }
  function broadcastPreferenceState() {
    for (const [peer, origin] of preferencePeers) sendPreferenceState(peer, origin);
  }
  function startPreferenceSync() {
    let topWindow;
    try { topWindow = window.top; } catch (_e) { /* unavailable in restricted frames */ }
    const isFrame = !!topWindow && topWindow !== window;
    const isWorkbench = !isFrame && /\/(?:workbench|workbench-jetski-agent)\.html$/.test(window.location?.pathname || '');
    const isAgentFrame = isFrame && window.location?.protocol === 'http:' &&
      window.location?.hostname === '127.0.0.1' && isIdeAgentRoute(window.location?.pathname || '');
    const onStorage = (e) => {
      if (e.key === LANG_KEY) setLang(e.newValue, false);
      else if (e.key === ENGLISH_LABELS_KEY) setEnglishLabels(e.newValue === '1', false);
      else if (e.key === ENTRY_POS_KEY) setEntryPos(e.newValue, false);
    };
    const onMessage = (e) => {
      const data = e.data;
      if (!data || typeof data !== 'object') return;
      if (isAgentFrame && e.source === topWindow &&
        (e.origin === 'vscode-file://vscode-app' || e.origin === 'null') && data.type === preferenceState &&
        (data.lang === 'en' || data.lang === 'zh') && typeof data.englishLabels === 'boolean') {
        setLang(data.lang, false);
        setEnglishLabels(data.englishLabels, false);
      } else if (!isFrame && data.type === preferenceRequest && e.source &&
        ((isWorkbench && isValidLoopbackOrigin(e.origin)) ||
          /^plugin:\/\/swarm--swarm_board-[a-z0-9]{1,16}$/i.test(e.origin))) {
        for (const peer of preferencePeers.keys()) {
          try { if (peer.closed) preferencePeers.delete(peer); } catch (_e) { preferencePeers.delete(peer); }
        }
        if (preferencePeers.size < 100 || preferencePeers.has(e.source)) {
          preferencePeers.set(e.source, e.origin);
          sendPreferenceState(e.source, e.origin);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('message', onMessage);
    let timer = null;
    if (isAgentFrame) {
      const requestState = () => {
        try { topWindow.postMessage({ type: preferenceRequest }, '*'); } catch (_e) { /* parent unavailable */ }
      };
      requestState();
      // 重发请求以覆盖父窗口稍后注入或重载的情况。
      timer = setInterval(requestState, 3000);
    }
    removePreferenceSync = () => {
      if (timer !== null) clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('message', onMessage);
      preferencePeers.clear();
    };
  }

  function isValidLoopbackOrigin(origin) {
    const match = typeof origin === 'string' && origin.match(/^http:\/\/127\.0\.0\.1:(\d{1,5})$/);
    if (!match) return false;
    const port = Number(match[1]);
    return port >= 1 && port <= 65535;
  }

  // ===== 受控本机桥接（仅发起预定义操作，不传任意命令/路径/URL） =====
  const pendingBridgeCalls = new Map();
  let bridgeCallSeq = 0;

  function resolveBridgeCall(id, result) {
    const entry = pendingBridgeCalls.get(id);
    if (!entry) return;
    pendingBridgeCalls.delete(id);
    clearTimeout(entry.timer);
    entry.resolve(result || { ok: false, error: '空响应' });
  }
  window.__antigravityHansBridgeResolve = resolveBridgeCall;

  function hasBridge() {
    return typeof window.__antigravityHansBridge === 'function';
  }

  // 页面重新导航后 binding 仍在，但初始化标志会丢失；用一次探测恢复模式与版本。
  let bridgeProbed = false;
  async function probeBridge() {
    if (window.__antigravityHansBridgeAvailable === true || bridgeProbed || cancelled || !hasBridge()) return;
    bridgeProbed = true;
    const res = await callBridge('getStatus', 2000);
    if (cancelled) return;
    if (res.ok) {
      window.__antigravityHansBridgeAvailable = true;
      if (res.version) window.__antigravityHansVersion = res.version;
      if (!window.__antigravityHansEntryPos && res.entryPosition) window.__antigravityHansEntryPos = res.entryPosition;
      syncBridgeEntryChoice();
      updateToggleUI();
    } else {
      bridgeProbed = false;
    }
  }

  function callBridge(action, timeoutMs = 10000) {
    if (!hasBridge()) {
      return Promise.resolve({ ok: false, staticMode: true, error: '当前处于静态补丁模式或未连接后台 Hans 进程' });
    }
    const id = 'hans_' + (++bridgeCallSeq) + '_' + Date.now();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingBridgeCalls.delete(id);
        resolve({ ok: false, error: '本机响应超时，请确认 Hans 进程仍在运行' });
      }, timeoutMs);
      pendingBridgeCalls.set(id, { resolve, timer });
      try {
        window.__antigravityHansBridge(JSON.stringify({ id, action }));
      } catch (err) {
        clearTimeout(timer);
        pendingBridgeCalls.delete(id);
        resolve({ ok: false, error: String(err?.message || err || '调用本机桥接失败') });
      }
    });
  }

  function exitAndRestore() {
    flushScheduler?.cancel();
    restoreIdeNlsMessages();
    restoreOriginals();
    if (originals.docLang !== null) document.documentElement.lang = originals.docLang;
    window.__antigravityZhPatchCleanup?.();
    window.__antigravityZhPatchInstalled = false;
    delete window.__antigravityZhPatchFingerprint;
  }

  // Material Symbols Outlined (wght=300, opsz=24, Apache-2.0)，与 Antigravity 原生图标同源同线宽。
  const HANS_SVG_NS = 'http://www.w3.org/2000/svg';
  const HANS_ICON_TRANSLATE = 'm476-100 178.15-460h62.46l178.16 460h-63.62l-45.3-122H584.92l-45.31 122H476ZM160.38-217.69l-42.15-42.16 198.92-199.3q-34.61-35-65.8-83.08Q220.15-590.31 200-640h63.61q17.31 36.31 42.12 72.62 24.81 36.3 53.58 66.07 42.61-43 80.61-104.42T493.62-720H67.69v-60H330v-64.61h60V-780h262.31v60h-97.93q-19.46 67.38-62.03 140.88-42.58 73.5-90.89 121.2l98.69 101.07-22.69 61.62-118.15-121.16-198.93 198.7Zm443.77-57.39h162.46l-81.23-218.23-81.23 218.23Z';
  const HANS_ICON_CHECK = 'M382-253.85 168.62-467.23 211.38-510 382-339.38 748.62-706l42.76 42.77L382-253.85Z';
  const HANS_ICON_CLOSE = 'M256-213.85 213.85-256l224-224-224-224L256-746.15l224 224 224-224L746.15-704l-224 224 224 224L704-213.85l-224-224-224 224Z';

  function createHansIcon(pathData, size = 18) {
    const svg = typeof document.createElementNS === 'function'
      ? document.createElementNS(HANS_SVG_NS, 'svg')
      : document.createElement('svg');
    svg.setAttribute('viewBox', '0 -960 960 960');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    Object.assign(svg.style, { display: 'block', flexShrink: '0', pointerEvents: 'none' });
    const path = typeof document.createElementNS === 'function'
      ? document.createElementNS(HANS_SVG_NS, 'path')
      : document.createElement('path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  const hansThemeCSS = `
    @keyframes agyHansMenuIn {
      from { opacity: 0; transform: translateY(-3px) scale(0.985); }
      to { opacity: 1; transform: none; }
    }
    @keyframes agyHansModalIn {
      from { opacity: 0; transform: translateY(4px) scale(0.985); }
      to { opacity: 1; transform: none; }
    }
    @keyframes agyHansTooltipIn {
      from { opacity: 0; transform: translateY(-2px); }
      to { opacity: 1; transform: none; }
    }
    [data-agy-hans-ui] {
      color-scheme: light dark;
      --hans-surface: var(--vscode-menu-background, var(--card, var(--background, light-dark(#fff, #202124))));
      --hans-text: var(--vscode-menu-foreground, var(--foreground, light-dark(#17171a, #e8eaed)));
      --hans-secondary-text: var(--vscode-icon-foreground, var(--secondary-foreground, var(--hans-text)));
      --hans-icon: var(--vscode-icon-foreground, var(--secondary-foreground, var(--hans-muted)));
      --hans-muted: var(--vscode-descriptionForeground, var(--muted-foreground, light-dark(#5f6368, #9aa0a6)));
      --hans-border: var(--vscode-menu-border, var(--border, light-dark(#e2e3e8, #3c4043)));
      --hans-hover: var(--vscode-list-hoverBackground, var(--secondary, light-dark(#eeeef1, #35363a)));
      --hans-primary: var(--vscode-button-background, var(--primary, light-dark(#1a73e8, #a8c7fa)));
      --hans-primary-fg: var(--vscode-button-foreground, var(--primary-foreground, light-dark(#ffffff, #17171a)));
      --hans-focus: var(--vscode-focusBorder, var(--ring, var(--link, light-dark(#1a73e8, #a8c7fa))));
      --hans-selected: var(--vscode-textLink-foreground, var(--link, light-dark(#1a73e8, #a8c7fa)));
      --hans-danger: var(--vscode-errorForeground, var(--error, light-dark(#d93025, #f28b82)));
      --hans-success: var(--success, light-dark(#188038, #81c995));
      --hans-warning: var(--warning, light-dark(#b06000, #fdd663));
      --hans-switch-off: light-dark(rgba(0, 0, 0, 0.16), rgba(255, 255, 255, 0.2));
      --hans-switch-thumb: #ffffff;
      --hans-shadow: 0 6px 20px -4px rgba(0, 0, 0, 0.14), 0 2px 6px -1px rgba(0, 0, 0, 0.06);
      --hans-modal-shadow: 0 18px 48px -8px rgba(0, 0, 0, 0.22), 0 4px 12px -2px rgba(0, 0, 0, 0.08);
      --hans-tooltip-shadow: 0 4px 12px -2px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.06);
    }
    [data-agy-hans-ui][data-agy-hans-scheme="dark"],
    .theme-dark [data-agy-hans-ui], .vs-dark [data-agy-hans-ui], .hc-black [data-agy-hans-ui] {
      color-scheme: dark;
      --hans-switch-off: rgba(255, 255, 255, 0.2);
      --hans-shadow: 0 10px 28px -4px rgba(0, 0, 0, 0.48), 0 2px 8px -2px rgba(0, 0, 0, 0.28);
      --hans-modal-shadow: 0 20px 52px -8px rgba(0, 0, 0, 0.62), 0 4px 14px -2px rgba(0, 0, 0, 0.36);
      --hans-tooltip-shadow: 0 6px 16px -2px rgba(0, 0, 0, 0.45), 0 2px 4px rgba(0, 0, 0, 0.25);
    }
    [data-agy-hans-ui][data-agy-hans-scheme="light"],
    .theme-light [data-agy-hans-ui], .vs [data-agy-hans-ui], .hc-light [data-agy-hans-ui] {
      color-scheme: light;
    }
    [data-hans-titlebar] {
      background: transparent;
      color: var(--agy-hans-fg, var(--hans-icon));
      transition: background-color 150ms ease, color 150ms ease;
    }
    [data-hans-titlebar]:hover,
    [data-hans-titlebar][aria-expanded="true"],
    [data-agy-hans-titlebar]:hover,
    [data-agy-hans-titlebar][aria-expanded="true"] {
      background-color: var(--agy-hans-hover-bg, var(--hans-hover)) !important;
      color: var(--agy-hans-hover-fg, var(--hans-text)) !important;
    }
    [data-agy-hans-ui][role="menu"] {
      animation: agyHansMenuIn 120ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    [data-agy-hans-ui] [role="dialog"] {
      animation: agyHansModalIn 140ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    [data-agy-hans-ui][role="tooltip"] {
      animation: agyHansTooltipIn 100ms ease-out;
    }
    [data-agy-hans-ui] [data-hans-menu-row] {
      color: var(--hans-secondary-text);
      transition: background-color 120ms ease, color 120ms ease;
    }
    [data-agy-hans-ui] [data-hans-menu-row]:hover,
    [data-agy-hans-ui] [data-hans-menu-row]:focus-visible {
      background: var(--hans-hover);
      color: var(--hans-text);
    }
    [data-agy-hans-ui] [data-hans-menu-row][aria-checked="true"] {
      color: var(--hans-text);
    }
    [data-agy-hans-ui] [role="menuitemradio"][aria-checked="true"] {
      font-weight: 500;
    }
    [data-agy-hans-ui] [data-hans-menu-row][data-hans-danger="true"] {
      color: var(--hans-danger);
    }
    [data-agy-hans-ui] [data-hans-menu-row][data-hans-danger="true"]:hover,
    [data-agy-hans-ui] [data-hans-menu-row][data-hans-danger="true"]:focus-visible {
      background: color-mix(in srgb, var(--hans-danger) 12%, transparent);
      color: var(--hans-danger);
    }
    [data-agy-hans-ui] [data-hans-switch] {
      width: 28px;
      height: 16px;
      border-radius: 999px;
      padding: 2px;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      flex: 0 0 28px;
      background: var(--hans-switch-off);
      transition: background-color 150ms ease;
    }
    [data-agy-hans-ui] [data-hans-switch][data-checked="true"] {
      background: var(--hans-selected);
    }
    [data-agy-hans-ui] [data-hans-switch-thumb] {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--hans-switch-thumb);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);
      transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    [data-agy-hans-ui] [data-hans-switch][data-checked="true"] [data-hans-switch-thumb] {
      transform: translateX(12px);
      background: var(--hans-primary-fg);
    }
    [data-agy-hans-ui] [data-hans-close] {
      transition: background-color 140ms ease, color 140ms ease;
    }
    [data-agy-hans-ui] [data-hans-close]:hover {
      background: var(--hans-hover);
      color: var(--hans-text);
    }
    [data-agy-hans-ui] [data-hans-btn] {
      transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease, border-color 140ms ease;
    }
    [data-agy-hans-ui] [data-hans-btn="primary"]:hover:not(:disabled) {
      opacity: 0.88;
    }
    [data-agy-hans-ui] [data-hans-btn="secondary"]:hover:not(:disabled) {
      background: var(--hans-hover);
      color: var(--hans-text);
    }
    [data-agy-hans-ui] [data-hans-btn="danger"]:hover:not(:disabled) {
      background: color-mix(in srgb, var(--hans-danger) 18%, transparent);
    }
    [data-agy-hans-ui] [data-hans-menu-row]:focus-visible,
    button[data-agy-hans-ui]:focus-visible,
    [data-agy-hans-ui] button:focus-visible {
      outline: 1.5px solid var(--hans-focus);
      outline-offset: -1.5px;
    }
    @media (prefers-reduced-motion: reduce) {
      [data-agy-hans-ui],
      [data-agy-hans-ui] * {
        animation: none !important;
        transition: none !important;
      }
    }
  `;

  function ensureHansTheme() {
    if (hansThemeStyle?.isConnected || !document.head) return;
    hansThemeStyle = document.createElement('style');
    hansThemeStyle.setAttribute('data-agy-hans-ui', '');
    hansThemeStyle.textContent = hansThemeCSS;
    document.head.appendChild(hansThemeStyle);
  }

  // IDE 的主题变量只定义在 .monaco-workbench 作用域内，挂在 body 上的浮层取不到，这里显式复制到浮层节点。
  const hansThemeTokens = [
    '--vscode-menu-background', '--vscode-menu-foreground', '--vscode-descriptionForeground',
    '--vscode-menu-border', '--vscode-list-hoverBackground', '--vscode-focusBorder',
    '--vscode-textLink-foreground', '--vscode-errorForeground', '--vscode-icon-foreground',
    '--vscode-button-background', '--vscode-button-foreground', '--vscode-toolbar-hoverBackground',
  ];
  const hansThemePalette = {
    light: {
      surface: '#ffffff', text: '#17171a', 'secondary-text': '#4b4b55', icon: '#4b4b55', muted: '#5f6368',
      border: '#e2e3e8', hover: '#eeeef1', primary: '#1a73e8', 'primary-fg': '#ffffff',
      focus: '#1555ad', selected: '#174f9e', danger: '#a32118', success: '#176237', warning: '#794900',
    },
    dark: {
      surface: '#202124', text: '#e8eaed', 'secondary-text': '#c4c7c5', icon: '#c4c7c5', muted: '#9aa0a6',
      border: '#3c4043', hover: '#35363a', primary: '#a8c7fa', 'primary-fg': '#17171a',
      focus: '#a8c7fa', selected: '#a8c7fa', danger: '#f28b82', success: '#81c995', warning: '#fdd663',
    },
  };
  function applyHansThemeTokens(el) {
    if (!el?.style) return;
    const scheme = detectHansColorScheme();
    if (scheme) {
      el.style.colorScheme = scheme;
      el.setAttribute?.('data-agy-hans-scheme', scheme);
    }
    const root = typeof document.querySelector === 'function' ? document.querySelector('.monaco-workbench') : null;
    if (root && typeof getComputedStyle === 'function' && typeof getComputedStyle(root).getPropertyValue === 'function') {
      const computed = getComputedStyle(root);
      let hasSurface = false;
      for (const name of hansThemeTokens) {
        const value = computed.getPropertyValue(name).trim();
        if (!value) continue;
        el.style.setProperty(name, value);
        if (name === '--vscode-menu-background') hasSurface = true;
      }
      if (hasSurface) return;
    }
    // Antigravity 桌面版在 :root / body 暴露原生主题变量（--background / --card / --secondary 等），
    // 直接继承可自动跟随官方浅深色与自定义配色，无需写死内置调色板。
    if (typeof getComputedStyle === 'function') {
      for (const hostEl of [document.documentElement, document.body]) {
        if (!hostEl) continue;
        const computed = getComputedStyle(hostEl);
        const hostBg = typeof computed?.getPropertyValue === 'function'
          ? computed.getPropertyValue('--background').trim()
          : '';
        if (hostBg) return;
      }
    }
    const palette = hansThemePalette[scheme] || hansThemePalette.light;
    for (const [key, value] of Object.entries(palette)) el.style.setProperty(`--hans-${key}`, value);
  }

  // 宿主未暴露 VS Code 主题变量时用内置调色板，避免 light-dark() 按系统偏好猜错亮暗。
  function detectHansColorScheme() {
    const kind = String(document.documentElement?.dataset?.vscodeThemeKind || '');
    if (kind.includes('dark')) return 'dark';
    if (kind.includes('light')) return 'light';
    const probes = [
      typeof document.querySelector === 'function' ? document.querySelector('.monaco-workbench') : null,
      document.body,
      document.documentElement,
    ];
    for (const probe of probes) {
      const classes = probe?.classList;
      if (!classes || typeof classes.contains !== 'function') continue;
      if (['vscode-dark', 'vs-dark', 'theme-dark', 'hc-black', 'dark'].some((name) => classes.contains(name))) return 'dark';
      if (['vscode-light', 'vs', 'theme-light', 'hc-light', 'light'].some((name) => classes.contains(name))) return 'light';
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
    }
    return null;
  }

  function showTransientToast(message) {
    if (!document.body) return;
    ensureHansTheme();
    const toast = document.createElement('div');
    toast.setAttribute('data-agy-hans-ui', '');
    toast.setAttribute('role', 'status');
    applyHansThemeTokens(toast);
    toast.textContent = message;
    Object.assign(toast.style, {
      position: 'fixed', right: '16px', bottom: '16px', zIndex: '2147483647',
      maxWidth: '340px', padding: '10px 14px', borderRadius: '10px',
      background: 'var(--hans-surface)', color: 'var(--hans-text)',
      border: '1px solid var(--hans-border)', boxShadow: 'var(--hans-shadow)',
      fontSize: '12px', lineHeight: '1.5', fontFamily: 'inherit',
    });
    toast.style.setProperty('-webkit-app-region', 'no-drag');
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.remove();
      if (cancelled && !document.querySelector('[data-agy-hans-ui][role="status"]')) hansThemeStyle?.remove();
    }, 4500);
  }

  // ===== 双入口（标题栏原生翻译图标 / 由 nokiy 在 PR #17 贡献的可拖动「中 / EN」悬浮圆钮）与共用菜单 =====
  let toggleButton = null;
  let titlebarButton = null;
  let mountedTitlebar = null;
  let titlebarResizeObserver = null;
  let entrySyncTimer = null;
  let activeEntryMode = null; // 'titlebar' | 'floating' | null
  let activeAnchorMode = null; // 'desktop-nav' | 'desktop' | 'ide' | null
  let activeMenuAlign = 'end'; // 'start' | 'end'
  let fallbackActive = false;
  let optionsMenu = null;
  let refreshMenu = null;
  let activeTriggerEl = null;
  let hansTooltip = null;
  let tooltipTimer = null;
  let tooltipTarget = null;
  let modalOverlay = null;
  let removeFloatingEntry = null;
  let removeTitlebarEntry = null;
  let pendingEntryChoice = null;
  let savingEntryChoice = false;

  function hideHansTooltip() {
    if (tooltipTimer !== null) {
      clearTimeout(tooltipTimer);
      tooltipTimer = null;
    }
    if (tooltipTarget?.getAttribute?.('aria-describedby') === 'agy-hans-tooltip') {
      tooltipTarget.removeAttribute('aria-describedby');
    }
    tooltipTarget = null;
    hansTooltip?.remove();
    hansTooltip = null;
  }

  function populateHansTooltip(tipEl) {
    tipEl.textContent = '';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = '汉化选项';
    const langSpan = document.createElement('span');
    langSpan.textContent = lang === 'zh' ? '中文' : 'English';
    Object.assign(langSpan.style, { marginLeft: '6px', opacity: '0.55' });
    tipEl.append(titleSpan, langSpan);
  }

  function showHansTooltip(btn) {
    if (cancelled || optionsMenu || !btn || !btn.isConnected || !document.body) return;
    hideHansTooltip();
    const tip = document.createElement('div');
    tip.id = 'agy-hans-tooltip';
    tip.setAttribute('data-agy-hans-ui', '');
    tip.setAttribute('role', 'tooltip');
    applyHansThemeTokens(tip);
    populateHansTooltip(tip);
    Object.assign(tip.style, {
      position: 'fixed', zIndex: '2147483647', pointerEvents: 'none', userSelect: 'none',
      whiteSpace: 'nowrap', padding: '4px 8px', borderRadius: '6px',
      background: 'var(--hans-surface)', color: 'var(--hans-secondary-text)',
      border: '1px solid var(--hans-border)', boxShadow: 'var(--hans-tooltip-shadow)',
      fontSize: '12px', fontWeight: '400', lineHeight: '1.4', fontFamily: 'inherit',
    });
    document.body.appendChild(tip);
    const b = btn.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const vw = window.innerWidth || 0;
    const vh = window.innerHeight || 0;
    const left = Math.max(6, Math.min(b.left + (b.width - t.width) / 2, Math.max(6, vw - t.width - 6)));
    let top = b.bottom + 6;
    if (vh > 0 && top + t.height > vh - 6) top = Math.max(6, b.top - t.height - 6);
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    btn.setAttribute('aria-describedby', tip.id);
    hansTooltip = tip;
    tooltipTarget = btn;
  }

  function scheduleHansTooltip(btn, delayMs = 300) {
    hideHansTooltip();
    if (cancelled || optionsMenu || !btn || !btn.isConnected) return;
    tooltipTimer = setTimeout(() => {
      tooltipTimer = null;
      showHansTooltip(btn);
    }, delayMs);
  }

  async function saveEntryChoice() {
    if (savingEntryChoice || !hasBridge()) return;
    savingEntryChoice = true;
    try {
      while (!cancelled && hasBridge() && pendingEntryChoice) {
        const choice = pendingEntryChoice;
        const result = await callBridge(choice === 'floating' ? 'setEntryFloating' : 'setEntryTitlebar');
        if (result.ok) window.__antigravityHansEntryPos = choice;
        if (pendingEntryChoice !== choice) continue;
        if (result.ok) pendingEntryChoice = null;
        else if (!cancelled) showTransientToast('本次已切换，入口位置未保存。可重新选择以重试。');
        break;
      }
    } finally {
      savingEntryChoice = false;
    }
  }

  function syncBridgeEntryChoice() {
    if (pendingEntryChoice) {
      void saveEntryChoice();
      return;
    }
    const storedChoice = readEntryPos(window.__antigravityHansEntryPos);
    if (storedChoice) {
      if (entryPos !== storedChoice) setEntryPos(storedChoice, false);
    } else if (window.__antigravityHansEntryPos === '') {
      pendingEntryChoice = readEntryPos(loadPref(ENTRY_POS_KEY));
      void saveEntryChoice();
    }
  }

  function setEntryPos(next, persist = true) {
    if (cancelled) return;
    entryPos = readEntryPos(next) ?? 'titlebar';
    if (persist) {
      savePref(ENTRY_POS_KEY, entryPos);
      pendingEntryChoice = entryPos;
      void saveEntryChoice();
    }
    const restoreFocus = optionsMenu?.contains(document.activeElement);
    if (optionsMenu) closeOptionsMenu();
    syncEntryUI();
    if (restoreFocus) currentTriggerButton()?.focus?.({ preventScroll: true });
  }

  function currentTriggerButton() {
    return activeEntryMode === 'titlebar' ? titlebarButton : toggleButton;
  }

  function updateToggleUI() {
    refreshMenu?.();
    if (hansTooltip?.isConnected) {
      applyHansThemeTokens(hansTooltip);
      populateHansTooltip(hansTooltip);
    }
    if (toggleButton) {
      applyHansThemeTokens(toggleButton);
      // 按钮与菜单都显示当前语言，提示说明下一次单击的操作。
      const label = lang === 'zh' ? '中' : 'EN';
      if (toggleButton.textContent !== label) toggleButton.textContent = label;
      const tip = (lang === 'zh' ? '当前语言：中文，单击切换为 English' : '当前语言：English，单击切换为中文') + '；双击或右键打开选项（Antigravity-Hans）';
      if (toggleButton.title !== tip) toggleButton.title = tip;
      if (toggleButton.getAttribute('aria-label') !== tip) toggleButton.setAttribute('aria-label', tip);
    }
    if (titlebarButton) {
      applyHansThemeTokens(titlebarButton);
      const tip = '汉化选项（当前：' + (lang === 'zh' ? '中文' : 'English') + '）';
      if (activeAnchorMode === 'ide') {
        titlebarButton.title = tip;
      } else if (titlebarButton.hasAttribute?.('title')) {
        titlebarButton.removeAttribute('title');
      }
      titlebarButton.setAttribute('aria-label', tip);
      titlebarButton.setAttribute('aria-expanded', String(!!optionsMenu));
    }
  }

  function closeOptionsMenu(restoreFocus = false) {
    const trigger = activeTriggerEl || currentTriggerButton();
    optionsMenu?.remove();
    optionsMenu = null;
    refreshMenu = null;
    activeTriggerEl = null;
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger?.focus?.({ preventScroll: true });
  }

  function openHansModal(titleText, buildBody, buildFooter, onClose) {
    hideHansTooltip();
    closeHansModal?.();
    const trigger = currentTriggerButton();
    const backdrop = document.createElement('div');
    backdrop.setAttribute('data-agy-hans-ui', '');
    Object.assign(backdrop.style, {
      position: 'fixed', inset: '0', zIndex: '2147483647',
      background: 'rgba(0,0,0,0.38)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px', fontSize: '13px', lineHeight: '1.5', fontFamily: 'inherit',
    });
    backdrop.style.setProperty('-webkit-app-region', 'no-drag');

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    applyHansThemeTokens(dialog);
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', titleText);
    Object.assign(dialog.style, {
      width: 'min(420px, calc(100vw - 32px))', maxHeight: 'calc(100vh - 48px)', overflowY: 'auto',
      borderRadius: '12px', background: 'var(--hans-surface)', color: 'var(--hans-text)',
      border: '1px solid var(--hans-border)', boxShadow: 'var(--hans-modal-shadow)',
      padding: '18px 20px', userSelect: 'text',
    });

    const header = document.createElement('div');
    Object.assign(header.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' });
    const hTitle = document.createElement('div');
    hTitle.textContent = titleText;
    Object.assign(hTitle.style, { fontSize: '15px', fontWeight: '600', letterSpacing: '-0.01em' });
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('data-hans-close', '');
    closeBtn.setAttribute('aria-label', '关闭');
    Object.assign(closeBtn.style, {
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: '28px', height: '28px', padding: '0', flexShrink: '0',
      background: 'transparent', border: 'none', color: 'var(--hans-muted)', cursor: 'pointer',
      borderRadius: '8px',
    });
    closeBtn.appendChild(createHansIcon(HANS_ICON_CLOSE, 16));
    header.append(hTitle, closeBtn);

    const body = document.createElement('div');
    Object.assign(body.style, { fontSize: '13px', lineHeight: '1.6', color: 'var(--hans-text)' });
    const footer = document.createElement('div');
    Object.assign(footer.style, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px', flexWrap: 'wrap' });

    const makeBtn = (label, primary = false, danger = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      const variant = danger ? 'danger' : primary ? 'primary' : 'secondary';
      b.setAttribute('data-hans-btn', variant);
      Object.assign(b.style, {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        height: '32px', padding: '0 14px', borderRadius: '8px',
        fontSize: '13px', fontWeight: '500', cursor: 'pointer',
        border: danger
          ? '1px solid color-mix(in srgb, var(--hans-danger) 32%, transparent)'
          : primary
            ? '1px solid transparent'
            : '1px solid var(--hans-border)',
        background: danger
          ? 'color-mix(in srgb, var(--hans-danger) 12%, transparent)'
          : primary
            ? 'var(--hans-primary)'
            : 'transparent',
        color: danger
          ? 'var(--hans-danger)'
          : primary
            ? 'var(--hans-primary-fg)'
            : 'var(--hans-secondary-text)',
      });
      return b;
    };

    const close = (restoreFocus = true) => {
      document.removeEventListener('keydown', onModalKey, true);
      backdrop.remove();
      if (modalOverlay === backdrop) {
        modalOverlay = null;
        closeHansModal = null;
      }
      onClose?.();
      if (restoreFocus) trigger?.focus?.({ preventScroll: true });
    };
    const onModalKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      if (e.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button:not([disabled]), a[href]')];
      const first = controls[0];
      const last = controls.at(-1);
      if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    closeBtn.addEventListener('click', () => close(true));
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(true); });
    document.addEventListener('keydown', onModalKey, true);

    buildBody(body, { makeBtn, close });
    buildFooter(footer, { makeBtn, close });

    dialog.append(header, body, footer);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);
    modalOverlay = backdrop;
    closeHansModal = () => close(false);
    closeBtn.focus?.({ preventScroll: true });
  }

  function showCheckUpdateDialog() {
    let footerEl = null;
    let footerApi = null;
    let pollTimer = null;
    let reconnectTimer = null;
    let onBridgeReady = null;
    let waitingReconnect = false;
    const clearPoll = () => {
      if (pollTimer !== null) {
        clearTimeout(pollTimer);
        pollTimer = null;
      }
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (onBridgeReady) {
        window.removeEventListener('antigravity-hans-bridge-ready', onBridgeReady);
        onBridgeReady = null;
      }
      waitingReconnect = false;
    };
    openHansModal('检查汉化更新', (body) => {
      body.textContent = '正在向 GitHub Releases 查询最新稳定版…';
      callBridge('checkUpdate', 10000).then((res) => {
        if (!body.isConnected) return;
        body.textContent = '';
        const ver = res.currentVersion || window.__antigravityHansVersion || '未知';
        const startVersion = res.currentVersion || window.__antigravityHansVersion || '';
        const targetVersion = res.latestVersion || '';
        const line1 = document.createElement('div');
        line1.textContent = '当前版本：' + ver;
        body.appendChild(line1);

        let status = null;
        if (res.staticMode) {
          const note = document.createElement('div');
          note.style.marginTop = '8px';
          note.textContent = '当前为 IDE 静态补丁模式，无后台 Hans 进程，无法自动联网查询。请前往发布页查看最新稳定版：';
          body.appendChild(note);
        } else if (!res.ok) {
          const errDiv = document.createElement('div');
          errDiv.style.marginTop = '8px';
          errDiv.style.color = 'var(--hans-danger)';
          errDiv.textContent = '查询失败：' + (res.error || '未知错误');
          body.appendChild(errDiv);
        } else {
          const line2 = document.createElement('div');
          line2.style.marginTop = '6px';
          line2.textContent = '最新稳定版：' + (res.latestVersion || '未知');
          status = document.createElement('div');
          status.setAttribute('data-hans-update-status', '');
          status.style.marginTop = '8px';
          status.style.color = res.hasUpdate ? 'var(--hans-selected)' : 'var(--hans-success)';
          status.textContent = res.hasUpdate
            ? (res.canSelfUpdate ? '发现新版本，可直接更新（无需重启 Antigravity）。' : '发现新版本，可前往发布页下载更新。')
            : '当前已是最新稳定版。';
          body.append(line2, status);
          if (res.hasUpdate && !res.canSelfUpdate && res.selfUpdateReason) {
            const reason = document.createElement('div');
            reason.style.marginTop = '4px';
            reason.style.fontSize = '12px';
            reason.style.color = 'var(--hans-muted)';
            reason.textContent = res.selfUpdateReason;
            body.appendChild(reason);
          }
        }

        const linkWrap = document.createElement('div');
        linkWrap.style.marginTop = '10px';
        const url = res.releaseUrl || RELEASES_URL;
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = url;
        link.style.color = 'var(--hans-selected)';
        link.style.wordBreak = 'break-all';
        linkWrap.append('发布页：', link);
        body.appendChild(linkWrap);

        if (res.ok && res.hasUpdate && res.canSelfUpdate && footerEl && footerApi && status) {
          const { makeBtn, close } = footerApi;
          footerEl.textContent = '';
          const closeBtn = makeBtn('关闭');
          closeBtn.addEventListener('click', () => { clearPoll(); close(true); });
          const updateBtn = makeBtn('立即更新', true);
          updateBtn.setAttribute('data-hans-update-btn', '');

          const stageLabels = {
            downloading: { btn: '正在下载更新…', text: '正在从官方 Releases 下载新版程序…' },
            verifying: { btn: '正在校验文件…', text: '正在校验安装包 SHA-256 与程序身份…' },
            installing: { btn: '正在替换程序…', text: '正在安全替换本地启动器…' },
            restarting: { btn: '正在热重启新版本…', text: '更新完成，正在热重启汉化监视器（不会重启 Antigravity）…' },
          };
          const MAX_RECONNECT_CHECKS = 30;
          let lastStage = '';
          let reconnectChecks = 0;
          let reconnectInFlight = false;

          const isNewVersionActive = (liveVer) => {
            if (!liveVer) return false;
            if (targetVersion && liveVer === targetVersion) return true;
            return Boolean(startVersion && liveVer !== startVersion);
          };

          const applyStage = (stage) => {
            const info = stageLabels[stage] || stageLabels.downloading;
            lastStage = stage || 'downloading';
            updateBtn.disabled = true;
            updateBtn.textContent = info.btn;
            status.style.color = 'var(--hans-selected)';
            status.textContent = info.text;
          };

          const showUpdateError = (msg) => {
            clearPoll();
            updateBtn.disabled = false;
            updateBtn.textContent = '重试更新';
            status.style.color = 'var(--hans-danger)';
            status.textContent = '自动更新失败：' + (msg || '未知错误') + '，可前往下方发布页手动更新。';
          };

          const finishUpdated = (newVer) => {
            clearPoll();
            window.__antigravityHansVersion = newVer;
            line1.textContent = '当前版本：' + newVer;
            updateBtn.remove();
            status.style.color = 'var(--hans-success)';
            status.textContent = '已更新至 ' + newVer + '，汉化监视器已热重启生效。';
          };

          const checkReconnected = () => {
            if (cancelled || !body.isConnected || !waitingReconnect) { clearPoll(); return; }
            if (reconnectInFlight) return;
            reconnectInFlight = true;
            callBridge('getStatus', 3000).then((live) => {
              reconnectInFlight = false;
              if (cancelled || !body.isConnected || !waitingReconnect) { clearPoll(); return; }
              if (live.ok && isNewVersionActive(live.version)) {
                finishUpdated(live.version);
                return;
              }
              reconnectChecks++;
              if (reconnectChecks >= MAX_RECONNECT_CHECKS) {
                showUpdateError('等待新版监视器重连超时');
                return;
              }
              reconnectTimer = setTimeout(checkReconnected, 500);
            });
          };

          const beginReconnectWait = () => {
            if (pollTimer !== null) {
              clearTimeout(pollTimer);
              pollTimer = null;
            }
            applyStage('restarting');
            if (waitingReconnect) return;
            waitingReconnect = true;
            reconnectChecks = 0;
            onBridgeReady = () => {
              if (cancelled || !body.isConnected || !waitingReconnect) return;
              if (reconnectTimer !== null) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
              }
              checkReconnected();
            };
            window.addEventListener('antigravity-hans-bridge-ready', onBridgeReady);
            reconnectTimer = setTimeout(checkReconnected, 500);
          };

          const pollStatus = () => {
            if (cancelled || !body.isConnected) { clearPoll(); return; }
            callBridge('getUpdateStatus', 10000).then((st) => {
              if (cancelled || !body.isConnected) { clearPoll(); return; }
              if (!st.ok) {
                if (lastStage === 'installing' || lastStage === 'restarting') {
                  beginReconnectWait();
                  return;
                }
                showUpdateError(st.error);
                return;
              }
              if (st.updateState === 'error') {
                showUpdateError(st.error);
                return;
              }
              if (st.updateState === 'upToDate') {
                clearPoll();
                updateBtn.remove();
                status.style.color = 'var(--hans-success)';
                status.textContent = '当前已是最新稳定版。';
                return;
              }
              if (st.updateState === 'restarting') {
                beginReconnectWait();
                return;
              }
              if (!st.updateState) {
                // 若旧进程在轮询间隙已完成重启，新协调器会返回空状态；先核对新桥接版本，避免误回退到 downloading 死循环。
                callBridge('getStatus', 3000).then((live) => {
                  if (cancelled || !body.isConnected) { clearPoll(); return; }
                  if (live.ok && isNewVersionActive(live.version)) {
                    finishUpdated(live.version);
                    return;
                  }
                  if (lastStage === 'installing' || lastStage === 'restarting') {
                    beginReconnectWait();
                    return;
                  }
                  showUpdateError('更新状态已中断');
                });
                return;
              }
              if (!stageLabels[st.updateState]) {
                showUpdateError('收到未知更新状态');
                return;
              }
              applyStage(st.updateState);
              pollTimer = setTimeout(pollStatus, 400);
            });
          };

          updateBtn.addEventListener('click', () => {
            if (updateBtn.disabled) return;
            clearPoll();
            applyStage('downloading');
            callBridge('startUpdate', 15000).then((startRes) => {
              if (cancelled || !body.isConnected) { clearPoll(); return; }
              if (!startRes.ok) {
                showUpdateError(startRes.error);
                return;
              }
              if (startRes.updateState === 'restarting') {
                beginReconnectWait();
                return;
              }
              if (!startRes.updateState || !stageLabels[startRes.updateState]) {
                showUpdateError('更新任务未正常启动');
                return;
              }
              applyStage(startRes.updateState);
              pollTimer = setTimeout(pollStatus, 400);
            });
          });
          footerEl.append(closeBtn, updateBtn);
        }
      });
    }, (footer, api) => {
      footerEl = footer;
      footerApi = api;
      const okBtn = api.makeBtn('关闭', true);
      okBtn.addEventListener('click', () => { clearPoll(); api.close(true); });
      footer.appendChild(okBtn);
    }, clearPoll);
  }

  function showExitInjectionDialog() {
    const isDynamic = hasBridge();
    openHansModal('退出汉化注入', (body) => {
      if (!isDynamic) {
        body.textContent = '当前为 IDE 静态补丁模式，没有运行中的后台 Hans 监视进程。如需还原官方英文界面，请关闭 IDE 后运行 antigravity-hans --patch 并选择「还原官方状态」。';
        return;
      }
      const p1 = document.createElement('div');
      p1.textContent = '将还原当前窗口的原文界面，并停止本次 Antigravity-Hans 后台监视（不会关闭 Antigravity）。';
      const p2 = document.createElement('div');
      p2.style.marginTop = '8px';
      p2.style.opacity = '0.85';
      p2.textContent = '注意：这与仅切换为英文不同——退出后不会再自动汉化新页面；如果还有其他已打开的窗口，可能需要重新打开后才能完全恢复原文。';
      body.append(p1, p2);
    }, (footer, { makeBtn, close }) => {
      if (!isDynamic) {
        const okBtn = makeBtn('知道了', true);
        okBtn.addEventListener('click', () => close(true));
        footer.appendChild(okBtn);
        return;
      }
      const cancelBtn = makeBtn('取消');
      cancelBtn.addEventListener('click', () => close(true));
      const confirmBtn = makeBtn('确认退出注入', false, true);
      confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = '正在退出…';
        const res = await callBridge('exitInjection', 15000);
        if (cancelled || !confirmBtn.isConnected) return;
        if (!res.ok) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = '确认退出注入';
          showTransientToast('退出汉化注入失败：' + (res.error || '未知错误'));
          return;
        }
        close(false);
        exitAndRestore();
        const extra = (res.otherWindowsCount > 0 && res.restoredOtherCount < res.otherWindowsCount)
          ? '；其他已打开的窗口请重新打开以恢复原文。'
          : (res.otherWindowsCount > 0 ? '；若其他窗口仍有残留，请重新打开窗口。' : '。');
        showTransientToast('已退出汉化注入，当前窗口已恢复原文（未关闭 Antigravity）' + extra);
      });
      footer.append(cancelBtn, confirmBtn);
    });
  }

  function showAboutDialog() {
    const versionText = window.__antigravityHansVersion || '未知';
    const isDynamic = hasBridge();
    openHansModal('关于 Antigravity-Hans', (body) => {
      const ver = document.createElement('div');
      ver.textContent = '当前版本：' + versionText + (isDynamic ? '（动态注入模式）' : '（静态补丁模式）');
      ver.style.fontWeight = '600';

      const pros = document.createElement('div');
      pros.style.marginTop = '10px';
      pros.textContent = '动态注入优点：不修改 Antigravity 安装目录文件，随启动器即时生效，应用升级不易损坏，可随时切换中英文或退出恢复。';

      const cons = document.createElement('div');
      cons.style.marginTop = '6px';
      cons.textContent = '动态注入缺点：需要以调试端口启动并保持 Hans 后台监视运行；部分极早期启动画面或受限上下文可能无法覆盖。';

      const tip = document.createElement('div');
      tip.style.marginTop = '10px';
      tip.style.color = 'var(--hans-warning)';
      tip.textContent = '提示：如果将来官方推出中文支持，建议先试用官方中文，再决定是否卸载 Antigravity-Hans。';

      body.append(ver, pros, cons, tip);
    }, (footer, { makeBtn, close }) => {
      const uninstallBtn = makeBtn('卸载 Antigravity-Hans…', false, true);
      uninstallBtn.addEventListener('click', () => {
        close(false);
        showUninstallConfirmStep1();
      });
      const closeBtn = makeBtn('关闭', true);
      closeBtn.addEventListener('click', () => close(true));
      footer.append(uninstallBtn, closeBtn);
    });
  }

  function showUninstallConfirmStep1() {
    const isDynamic = hasBridge();
    openHansModal('卸载 Antigravity-Hans（第 1/2 步）', (body) => {
      if (!isDynamic) {
        body.textContent = '当前为 IDE 静态补丁模式，没有后台 Hans 进程，无法直接定位程序。请先运行 antigravity-hans --patch 选择「还原官方状态」，再手动移除 antigravity-hans 程序文件。';
        return;
      }
      const p1 = document.createElement('div');
      p1.textContent = '本操作不会自动删除任何文件，仅会在系统文件管理器中定位 Antigravity-Hans 程序位置，由您自行移除。';
      const p2 = document.createElement('div');
      p2.style.marginTop = '8px';
      p2.style.color = 'var(--hans-warning)';
      p2.textContent = '若您曾经使用过 IDE 静态补丁，请务必先运行 antigravity-hans --patch 并执行「还原官方状态」，再删除程序。';
      body.append(p1, p2);
    }, (footer, { makeBtn, close }) => {
      if (!isDynamic) {
        const okBtn = makeBtn('知道了', true);
        okBtn.addEventListener('click', () => close(true));
        footer.appendChild(okBtn);
        return;
      }
      const cancelBtn = makeBtn('取消');
      cancelBtn.addEventListener('click', () => close(true));
      const nextBtn = makeBtn('继续卸载', false, true);
      nextBtn.addEventListener('click', () => {
        close(false);
        showUninstallConfirmStep2();
      });
      footer.append(cancelBtn, nextBtn);
    });
  }

  function showUninstallConfirmStep2() {
    openHansModal('确认卸载定位（第 2/2 步）', (body) => {
      const p1 = document.createElement('div');
      p1.textContent = '确认在文件管理器中定位 Antigravity-Hans 程序位置？定位后您可自行将其移至废纸篓或删除。';
      const status = document.createElement('div');
      status.setAttribute('data-hans-uninstall-status', '');
      status.style.marginTop = '8px';
      body.append(p1, status);
    }, (footer, { makeBtn, close }) => {
      const cancelBtn = makeBtn('取消');
      cancelBtn.addEventListener('click', () => close(true));
      const revealBtn = makeBtn('在文件管理器中显示', false, true);
      revealBtn.addEventListener('click', async () => {
        revealBtn.disabled = true;
        revealBtn.textContent = '正在定位…';
        const res = await callBridge('revealUninstall', 6000);
        if (!revealBtn.isConnected) return;
        const statusEl = revealBtn.closest('[role=dialog]')?.querySelector('[data-hans-uninstall-status]');
        if (!res.ok) {
          revealBtn.disabled = false;
          revealBtn.textContent = '在文件管理器中显示';
          if (statusEl) {
            statusEl.style.color = 'var(--hans-danger)';
            statusEl.textContent = '定位失败：' + (res.error || '未知错误');
          }
          return;
        }
        close(true);
        showTransientToast('已在文件管理器中定位 Hans 程序，请自行移除。');
      });
      footer.append(cancelBtn, revealBtn);
    });
  }

  function openOptionsMenu(triggerEl, focusCurrent = false) {
    hideHansTooltip();
    const trigger = triggerEl || currentTriggerButton();
    if (!trigger) return;
    if (optionsMenu) { closeOptionsMenu(); return; }
    activeTriggerEl = trigger;
    const menu = document.createElement('div');
    menu.setAttribute('data-agy-hans-ui', '');
    menu.setAttribute('role', 'menu');
    applyHansThemeTokens(menu);
    menu.setAttribute('aria-label', '汉化选项');
    menu.tabIndex = -1;
    Object.assign(menu.style, {
      position: 'fixed', zIndex: '2147483647', maxWidth: 'min(288px, calc(100vw - 12px))', padding: '4px',
      borderRadius: '10px', background: 'var(--hans-surface)', color: 'var(--hans-text)',
      border: '1px solid var(--hans-border)', boxSizing: 'border-box',
      minWidth: 'min(232px, calc(100vw - 12px))', maxHeight: 'calc(100vh - 12px)',
      overflowX: 'hidden', overflowY: 'auto',
      boxShadow: 'var(--hans-shadow)', display: 'flex', flexDirection: 'column', gap: '1px',
      fontSize: '13px', lineHeight: '1.4', fontFamily: 'inherit', userSelect: 'none',
    });
    menu.style.setProperty('-webkit-app-region', 'no-drag');
    // 点击菜单空白（非条目）区域关闭菜单，但允许点击或拖动右侧滚动条。
    menu.addEventListener('pointerdown', (e) => {
      if (e.target === menu && menu.scrollHeight > menu.clientHeight &&
        typeof e.offsetX === 'number' && e.offsetX >= menu.clientWidth) return;
      if (!e.target?.closest?.('[data-hans-menu-row]')) closeOptionsMenu();
    }, true);
    // 鼠标悬停时退出键盘条目焦点，避免同时出现两行高亮。
    menu.addEventListener('pointermove', () => {
      if (document.activeElement && document.activeElement !== menu && menu.contains(document.activeElement)) {
        menu.focus?.({ preventScroll: true });
      }
    });

    const rows = [];
    const makeRow = (role, onSelect, opts = {}) => {
      const row = document.createElement('div');
      row.setAttribute('role', role);
      row.setAttribute('data-hans-menu-row', '');
      row.tabIndex = -1;
      Object.assign(row.style, {
        display: 'flex', alignItems: opts.multiline ? 'flex-start' : 'center', justifyContent: 'space-between',
        gap: '10px', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', outline: 'none',
      });
      const body = document.createElement('span');
      Object.assign(body.style, { flex: '1 1 auto', minWidth: '0' });
      row.appendChild(body);
      let mark = null;
      if (opts.checkIcon) {
        mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.setAttribute('data-hans-check', '');
        Object.assign(mark.style, {
          width: '14px', height: '14px', flex: '0 0 14px',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--hans-text)', marginTop: opts.multiline ? '2px' : '0',
          opacity: '0', transition: 'opacity 120ms ease',
        });
        mark.appendChild(createHansIcon(HANS_ICON_CHECK, 14));
        row.appendChild(mark);
      } else if (opts.toggleSwitch) {
        mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.setAttribute('data-hans-switch', '');
        mark.setAttribute('data-checked', 'false');
        if (opts.multiline) mark.style.marginTop = '2px';
        const thumb = document.createElement('span');
        thumb.setAttribute('data-hans-switch-thumb', '');
        mark.appendChild(thumb);
        row.appendChild(mark);
      }
      row.addEventListener('click', (e) => { e.stopPropagation(); onSelect(); });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onSelect(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); const i = rows.indexOf(row); rows[(i + 1) % rows.length]?.focus?.({ preventScroll: true }); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const i = rows.indexOf(row); rows[(i - 1 + rows.length) % rows.length]?.focus?.({ preventScroll: true }); }
        else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); rows[0]?.focus?.({ preventScroll: true }); }
        else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); rows[rows.length - 1]?.focus?.({ preventScroll: true }); }
      });
      rows.push(row);
      return { row, mark, body };
    };
    const makeDivider = () => {
      const divider = document.createElement('div');
      Object.assign(divider.style, { height: '1px', margin: '3px -4px', background: 'var(--hans-border)', flexShrink: '0' });
      return divider;
    };
    const makeHint = (text) => {
      const el = document.createElement('div');
      el.textContent = text;
      Object.assign(el.style, { fontSize: '11px', lineHeight: '1.35', color: 'var(--hans-muted)', marginTop: '2px', fontWeight: '400' });
      return el;
    };

    const makeGroup = (label, ...items) => {
      const group = document.createElement('div');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      Object.assign(group.style, { display: 'flex', flexDirection: 'column', gap: '1px' });
      const heading = document.createElement('div');
      heading.setAttribute('aria-hidden', 'true');
      heading.textContent = label;
      Object.assign(heading.style, { padding: '5px 8px 3px', color: 'var(--hans-muted)', fontSize: '11px', fontWeight: '500' });
      group.append(heading, ...items);
      return group;
    };
    const selectLanguage = (next) => {
      closeOptionsMenu(true);
      setLang(next);
    };
    const zh = makeRow('menuitemradio', () => selectLanguage('zh'), { checkIcon: true });
    zh.body.textContent = '中文';
    const en = makeRow('menuitemradio', () => selectLanguage('en'), { checkIcon: true });
    en.body.textContent = 'English';

    const labels = makeRow('menuitemcheckbox', () => setEnglishLabels(!englishLabels), { toggleSwitch: true, multiline: true });
    const labelsTitle = document.createElement('div');
    labelsTitle.textContent = '选项名保留英文';
    labels.body.append(labelsTitle, makeHint('权限模式与模型档位保持英文'));

    const posTitlebar = makeRow('menuitemradio', () => setEntryPos('titlebar'), { checkIcon: true, multiline: true });
    const posTitlebarLabel = document.createElement('div');
    posTitlebarLabel.textContent = '标题栏图标';
    const posTitlebarHint = document.createElement('div');
    Object.assign(posTitlebarHint.style, { fontSize: '11px', lineHeight: '1.35', color: 'var(--hans-muted)', marginTop: '2px', fontWeight: '400' });
    posTitlebar.body.append(posTitlebarLabel, posTitlebarHint);

    const posFloating = makeRow('menuitemradio', () => setEntryPos('floating'), { checkIcon: true });
    posFloating.body.textContent = '悬浮圆钮（中 / EN）';

    const checkUpdateRow = makeRow('menuitem', () => { closeOptionsMenu(); showCheckUpdateDialog(); });
    const updateLabel = document.createElement('span');
    updateLabel.textContent = '检查汉化更新';
    const updateVersion = document.createElement('span');
    Object.assign(updateVersion.style, { marginLeft: 'auto', paddingLeft: '12px', fontSize: '11px', color: 'var(--hans-muted)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' });
    Object.assign(checkUpdateRow.body.style, { display: 'flex', alignItems: 'center', flex: '1 1 auto', minWidth: '0' });
    checkUpdateRow.body.append(updateLabel, updateVersion);

    const aboutRow = makeRow('menuitem', () => { closeOptionsMenu(); showAboutDialog(); });
    aboutRow.body.textContent = '关于 Antigravity-Hans';

    const exitRow = makeRow('menuitem', () => { closeOptionsMenu(); showExitInjectionDialog(); });
    exitRow.row.setAttribute('data-hans-danger', 'true');
    exitRow.body.textContent = '退出汉化注入';

    menu.append(
      makeGroup('界面语言', zh.row, en.row),
      makeDivider(),
      labels.row,
      makeDivider(),
      makeGroup('入口位置', posTitlebar.row, posFloating.row),
      makeDivider(),
      checkUpdateRow.row,
      aboutRow.row,
      makeDivider(),
      exitRow.row,
    );

    const setRadioState = (item, checked) => {
      item.row.setAttribute('aria-checked', String(checked));
      if (item.mark) {
        item.mark.style.opacity = checked ? '1' : '0';
        item.mark.setAttribute('data-checked', String(checked));
      }
    };

    refreshMenu = () => {
      setRadioState(zh, lang === 'zh');
      setRadioState(en, lang === 'en');
      labels.row.setAttribute('aria-checked', String(englishLabels));
      labels.mark?.setAttribute('data-checked', String(englishLabels));
      setRadioState(posTitlebar, entryPos === 'titlebar');
      setRadioState(posFloating, entryPos === 'floating');
      posTitlebarHint.textContent = (entryPos === 'titlebar' && fallbackActive) ? '当前窗口较窄或无可用工具栏，已自动改用圆钮' : '';
      posTitlebarHint.hidden = !posTitlebarHint.textContent;
      updateVersion.textContent = window.__antigravityHansVersion || '';
    };
    refreshMenu();

    document.body.appendChild(menu);
    optionsMenu = menu;
    trigger.setAttribute('aria-expanded', 'true');
    positionOptionsMenu();
    const selectedLanguage = lang === 'zh' ? zh.row : en.row;
    menu.addEventListener('keydown', (e) => {
      if (e.target !== menu || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      selectedLanguage.focus?.({ preventScroll: true });
    });
    if (focusCurrent) selectedLanguage.focus?.({ preventScroll: true });
    else menu.focus?.({ preventScroll: true });
  }

  // 根据当前入口位置与所在象限自动对齐菜单，并限制在可见区域内
  function positionOptionsMenu() {
    const trigger = activeTriggerEl || currentTriggerButton();
    if (!optionsMenu || !trigger) return;
    const b = trigger.getBoundingClientRect();
    const m = optionsMenu.getBoundingClientRect();
    const vw = window.innerWidth || 0;
    const vh = window.innerHeight || 0;
    const align = activeEntryMode === 'titlebar'
      ? activeMenuAlign
      : ((b.left + b.right) / 2 < vw / 2 ? 'start' : 'end');
    let left = align === 'start' ? b.left : (b.right - m.width);
    let top = activeEntryMode === 'titlebar' ? (b.bottom + 6) : (b.top - m.height - 8);
    if (top < 6) top = b.bottom + 6;
    if (vh > 0 && top + m.height > vh - 6) top = Math.max(6, b.top - m.height - 6);
    left = Math.max(6, Math.min(left, Math.max(6, vw - m.width - 6)));
    top = Math.max(6, Math.min(top, Math.max(6, vh - m.height - 6)));
    optionsMenu.style.left = Math.round(left) + 'px';
    optionsMenu.style.top = Math.round(top) + 'px';
  }

  function isElementVisible(el, allowZeroHeight = false) {
    if (!el || !el.isConnected) return false;
    const st = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(el) : null;
    if (st && (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0)) return false;
    const r = el.getBoundingClientRect?.();
    return !!r && r.width > 0 && (r.height > 0 || (allowZeroHeight && r.height === 0));
  }

  function rectsOverlap(a, b) {
    return a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  // 探测 Antigravity 桌面版左上角全局导航工具簇（切换侧边栏 / 后退 / 前进 / 搜索对话）。
  // 该容器位于外层壳，三端与新版标题栏通用，且 Antigravity 自带 ResizeObserver 自动推进右侧标题避让。
  function findDesktopNavAnchor(vw) {
    if (typeof document.querySelectorAll !== 'function') return null;
    const navSelectors = [
      '[data-testid="sidebar-search-button"]',
      '[data-testid="sidebar-toggle"]',
    ];
    for (const selector of navSelectors) {
      const nodes = [...document.querySelectorAll(selector)];
      for (const el of nodes) {
        if (!el || el.closest?.('[data-agy-hans-ui]') || el.closest?.('[role="dialog"], [data-testid="pane-titlebar-toolbar"]')) continue;
        if (!isElementVisible(el)) continue;
        const r = el.getBoundingClientRect();
        // 仅认左上角全局导航簇（Windows 顶栏下方 top 约 36px，macOS 约 6px，新版标题栏约 11px），
        // 排除右侧辅助侧栏内同名的 sidebar-toggle 按钮。
        if (r.top < 0 || r.top > 56 || r.height < 18 || r.height > 44) continue;
        if (r.left < 0 || r.left > Math.min(360, vw * 0.5)) continue;
        const actionGroup = el.parentElement;
        if (!actionGroup || actionGroup === document.body || !isElementVisible(actionGroup)) continue;
        const groupRect = actionGroup.getBoundingClientRect();
        if (groupRect.top < 0 || groupRect.top > 56 || groupRect.height > 64) continue;
        if (groupRect.left > Math.min(360, vw * 0.5)) continue;

        const parent = actionGroup.parentElement;
        const parentRect = parent && parent !== document.body && isElementVisible(parent) ? parent.getBoundingClientRect() : null;
        const isOuterCluster = !!(parent && parentRect &&
          parentRect.top >= 0 && parentRect.top <= 48 &&
          parentRect.height >= 24 && parentRect.height <= 64 &&
          parentRect.left >= 0 && parentRect.left <= 24 &&
          parentRect.width > 0 && parentRect.width <= Math.min(420, vw * 0.6));
        const clusterEl = isOuterCluster ? parent : actionGroup;
        const clusterRect = isOuterCluster ? parentRect : groupRect;
        const mountedWidth = (titlebarButton && titlebarButton.isConnected && actionGroup.contains?.(titlebarButton))
          ? ((titlebarButton.getBoundingClientRect?.()?.width || 28) + 4)
          : 0;
        if (clusterRect.right - mountedWidth + 32 > vw - 160) continue;
        const siblingRadius = typeof window.getComputedStyle === 'function'
          ? (window.getComputedStyle(el)?.borderRadius || '').trim()
          : '';
        return {
          container: actionGroup,
          insertBefore: null,
          titlebarEl: clusterEl,
          mode: 'desktop-nav',
          menuAlign: 'start',
          buttonRadius: siblingRadius && siblingRadius !== '0px' ? siblingRadius : '8px',
        };
      }
    }
    return null;
  }

  // 探测 Antigravity 桌面版 / IDE 可靠标题栏锚点；窄窗口、全屏隐藏或工具栏不可用时返回 null 以回退圆钮。
  function findTitlebarAnchor() {
    if (!document.body) return null;
    if (/^data:/i.test(window.location?.href || '')) return null;
    try { if (window.top !== window) return null; } catch (_e) { return null; }

    const vw = window.innerWidth || 0;
    if (vw < 640) return null;

    // 优先挂入桌面版左上角全局导航栏（紧邻「切换侧边栏 / 后退 / 前进 / 搜索对话」）
    const desktopNav = findDesktopNavAnchor(vw);
    if (desktopNav) return desktopNav;

    const minClearance = 40;
    // 空隙按实际插入容器的左缘计算；若按钮已挂在当前容器内，补回按钮自身宽度消除挂载前后临界闪烁。
    const hasClearance = (container, leftPart, fallbackWidth = 28) => {
      if (!container || !leftPart || !isElementVisible(leftPart)) return true;
      const mountedWidth = (titlebarButton && titlebarButton.isConnected && container.contains?.(titlebarButton))
        ? ((titlebarButton.getBoundingClientRect?.()?.width || fallbackWidth) + 4)
        : 0;
      return (container.getBoundingClientRect().left - leftPart.getBoundingClientRect().right + mountedWidth) >= minClearance;
    };
    const candidates = typeof document.querySelectorAll === 'function'
      ? [...document.querySelectorAll('[class*="@container/titlebar"], [class*="titlebar"], .part.titlebar')]
      : [];

    for (const tb of candidates) {
      if (!tb || tb.closest?.('[data-agy-hans-ui]')) continue;
      if (!isElementVisible(tb)) continue;
      const tbRect = tb.getBoundingClientRect();
      // Windows 桌面版顶部带有约 30px 窗内菜单栏，标题栏 top 位于菜单栏下方
      if (tbRect.top < 0 || tbRect.top > 48 || tbRect.height < 24 || tbRect.height > 56 || tbRect.width < 300) continue;
      const maxBottom = Math.max(64, tbRect.bottom + 8);

      // IDE 工作台标题栏
      const ideRight = tb.querySelector?.('.titlebar-right');
      if (ideRight && isElementVisible(ideRight)) {
        const rightRect = ideRight.getBoundingClientRect();
        if (rightRect.top < 0 || rightRect.bottom > maxBottom || rightRect.right > vw + 2) continue;
        const leftPart = tb.querySelector?.('.titlebar-center') || tb.querySelector?.('.titlebar-left');
        const actionContainer = ideRight.querySelector?.('.action-toolbar-container');
        if (actionContainer && isElementVisible(actionContainer)) {
          if (!hasClearance(actionContainer, leftPart, 22)) continue;
          return { container: actionContainer, insertBefore: actionContainer.firstElementChild || null, titlebarEl: tb, leftEl: leftPart, mode: 'ide', menuAlign: 'end' };
        }
        if (!hasClearance(ideRight, leftPart, 22)) continue;
        const winControls = ideRight.querySelector?.('.window-controls-container');
        return { container: ideRight, insertBefore: (winControls?.parentElement === ideRight ? winControls : ideRight.firstElementChild) || null, titlebarEl: tb, leftEl: leftPart, winControlsEl: winControls, mode: 'ide', menuAlign: 'end' };
      }

      // 兼容无左上角导航簇的桌面视图（@container/titlebar 右侧动作区兜底）
      const rightEl = tb.querySelector?.('[class*="justify-end"]') || tb.lastElementChild;
      // 插件详情没有原生操作时，右侧容器高度为 0；插入按钮后再验证实际布局。
      if (!isElementVisible(rightEl, true)) continue;
      const rightRect = rightEl.getBoundingClientRect();
      if (rightRect.top < 0 || rightRect.bottom > maxBottom || rightRect.right > vw + 2) continue;
      const leftEl = tb.firstElementChild && tb.firstElementChild !== rightEl ? tb.firstElementChild : null;
      const actionGroup = rightEl.querySelector?.('.flex.items-center') || rightEl;
      if (!hasClearance(actionGroup, leftEl, 28)) continue;
      return { container: actionGroup, insertBefore: actionGroup.firstElementChild || null, titlebarEl: tb, leftEl, mode: 'desktop', menuAlign: 'end' };
    }
    return null;
  }

  function verifyTitlebarButtonGeometry(btn, anchor) {
    if (!btn || !btn.isConnected) return false;
    const r = btn.getBoundingClientRect?.();
    const visibility = window.getComputedStyle?.(btn)?.visibility;
    const tbRect = anchor?.titlebarEl?.getBoundingClientRect?.();
    const maxBottom = tbRect ? Math.max(64, tbRect.bottom + 8) : 64;
    const minSize = anchor?.mode === 'ide' ? 20 : 24;
    const minLeft = anchor?.mode === 'desktop-nav' ? 4 : 70;
    if (visibility === 'hidden' || !r || r.width < minSize || r.height < minSize || r.top < 0 || r.bottom > maxBottom) return false;
    if (r.left < minLeft || r.right > (window.innerWidth || 0) - 4) return false;
    if (anchor?.leftEl && isElementVisible(anchor.leftEl) && rectsOverlap(r, anchor.leftEl.getBoundingClientRect())) return false;
    if (anchor?.winControlsEl && isElementVisible(anchor.winControlsEl) && rectsOverlap(r, anchor.winControlsEl.getBoundingClientRect())) return false;
    return true;
  }

  function unmountTitlebarButton() {
    hideHansTooltip();
    removeTitlebarEntry?.();
    removeTitlebarEntry = null;
    mountedTitlebar = null;
    activeAnchorMode = null;
    titlebarResizeObserver?.disconnect();
    titlebarResizeObserver = null;
  }

  function unmountFloatingButton() {
    removeFloatingEntry?.();
    removeFloatingEntry = null;
  }

  function mountTitlebarButton(anchor) {
    if (!anchor || !anchor.container) return false;
    if (titlebarButton && titlebarButton.isConnected && titlebarButton.parentElement === anchor.container && activeAnchorMode === anchor.mode) {
      activeMenuAlign = anchor.menuAlign || 'end';
      if (verifyTitlebarButtonGeometry(titlebarButton, anchor)) return true;
      unmountTitlebarButton();
      return false;
    }
    unmountTitlebarButton();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-hans-titlebar', '');
    btn.setAttribute('data-agy-hans-ui', '');
    btn.setAttribute('data-agy-hans-titlebar', '');
    btn.setAttribute('data-hans-anchor', anchor.mode);
    applyHansThemeTokens(btn);
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');

    // 严格对齐宿主原生图标按钮规格：
    // - 桌面版：28×28px、圆角 8px、无边框透明底、18×18 Material Symbols wght300 单色图标
    // - IDE：22×22px、圆角 5px、无边框透明底、16×16 单色图标
    const isIdeEntry = anchor.mode === 'ide';
    const sizePx = isIdeEntry ? '22px' : '28px';
    const desktopRadius = anchor.buttonRadius || '8px';
    Object.assign(btn.style, {
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: sizePx, height: sizePx, padding: '0',
      margin: isIdeEntry ? '0 2px 0 0' : '0',
      borderRadius: isIdeEntry ? '5px' : desktopRadius,
      border: 'none', background: 'transparent',
      alignSelf: isIdeEntry ? 'center' : 'auto',
      cursor: 'pointer', userSelect: 'none', flexShrink: '0',
    });
    btn.style.setProperty('-webkit-app-region', 'no-drag');
    if (isIdeEntry) {
      btn.style.setProperty('--agy-hans-fg', 'inherit');
      btn.style.setProperty('--agy-hans-hover-fg', 'inherit');
      btn.style.setProperty('--agy-hans-hover-bg', 'var(--vscode-toolbar-hoverBackground, rgba(90,93,94,0.31))');
    } else {
      btn.style.setProperty('--agy-hans-fg', 'var(--hans-icon)');
      btn.style.setProperty('--agy-hans-hover-fg', 'var(--hans-text)');
      btn.style.setProperty('--agy-hans-hover-bg', 'var(--hans-hover)');
    }
    btn.appendChild(createHansIcon(HANS_ICON_TRANSLATE, isIdeEntry ? 16 : 18));

    const onClick = (e) => {
      e.stopPropagation();
      hideHansTooltip();
      openOptionsMenu(btn, e.detail === 0);
    };
    const onKeyDown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        hideHansTooltip();
        if (!optionsMenu) openOptionsMenu(btn, true);
      }
    };
    const onPointerEnter = () => { if (!isIdeEntry) scheduleHansTooltip(btn, 300); };
    const onPointerLeave = () => { if (!isIdeEntry) hideHansTooltip(); };
    const onPointerDown = () => { if (!isIdeEntry) hideHansTooltip(); };
    const onBlur = () => { if (!isIdeEntry) hideHansTooltip(); };

    btn.addEventListener('click', onClick);
    btn.addEventListener('keydown', onKeyDown);
    if (!isIdeEntry) {
      btn.addEventListener('pointerenter', onPointerEnter);
      btn.addEventListener('pointerleave', onPointerLeave);
      btn.addEventListener('pointerdown', onPointerDown);
      btn.addEventListener('blur', onBlur);
    }

    const ref = anchor.insertBefore;
    anchor.container.insertBefore(btn, ref?.parentElement === anchor.container ? ref : null);
    titlebarButton = btn;
    activeAnchorMode = anchor.mode;
    activeMenuAlign = anchor.menuAlign || 'end';
    if (!verifyTitlebarButtonGeometry(btn, anchor)) {
      btn.remove();
      titlebarButton = null;
      activeAnchorMode = null;
      return false;
    }
    mountedTitlebar = anchor.titlebarEl;
    if (typeof ResizeObserver === 'function') {
      titlebarResizeObserver = new ResizeObserver(() => {
        if (!cancelled && mountedTitlebar === anchor.titlebarEl) syncEntryUI();
      });
      titlebarResizeObserver.observe(mountedTitlebar);
      titlebarResizeObserver.observe(btn);
    }
    removeTitlebarEntry = () => {
      hideHansTooltip();
      if (activeTriggerEl === btn) closeOptionsMenu();
      btn.remove();
      titlebarButton = null;
    };
    return true;
  }

  function mountFloatingButton() {
    if (toggleButton && toggleButton.isConnected) return true;
    unmountFloatingButton();
    if (!document.body) return false;
    if (/^data:/i.test(window.location?.href || '')) return false; // 启动闪屏页不放按钮
    try { if (window.top !== window) return false; } catch (_e) { return false; } // 仅顶层窗口

    const SIZE = 30;
    const DOUBLE_CLICK_MS = 250;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agy-hans-ui', '');
    applyHansThemeTokens(btn);
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    Object.assign(btn.style, {
      position: 'fixed', zIndex: '2147483647', width: SIZE + 'px', height: SIZE + 'px',
      padding: '0', margin: '0', borderRadius: '50%', border: '1px solid var(--hans-border)',
      background: 'var(--hans-surface)', color: 'var(--hans-text)',
      fontSize: '12px', fontWeight: '600', lineHeight: '1', fontFamily: 'inherit',
      cursor: 'pointer', opacity: '0.92', userSelect: 'none', touchAction: 'none',
      boxShadow: 'var(--hans-shadow)', transition: 'opacity .15s', webkitAppRegion: 'no-drag',
    });
    btn.style.setProperty('-webkit-app-region', 'no-drag');

    const clamp = (v, max) => Math.max(4, Math.min(v, max - SIZE - 4));
    const placeAt = (left, top) => {
      // 窗口最小化时 innerWidth/innerHeight 为 0，忽略此次布局防止按钮永久瞬移到左上角。
      if ((window.innerWidth || 0) < SIZE + 8 || (window.innerHeight || 0) < SIZE + 8) return;
      btn.style.left = clamp(left, window.innerWidth) + 'px';
      btn.style.top = clamp(top, window.innerHeight) + 'px';
      btn.style.right = btn.style.bottom = 'auto';
    };
    let saved = null;
    try { saved = JSON.parse(loadPref(POS_KEY) || 'null'); } catch (_e) { /* ignore */ }
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) placeAt(saved.left, saved.top);
    else placeAt(window.innerWidth - SIZE - 16, window.innerHeight - SIZE - 72);

    // 单击延迟到确认不是双击后再切换语言；第二次点击则打开选项菜单
    let tapTimer = null;
    const toggleLang = () => setLang(lang === 'zh' ? 'en' : 'zh');
    const onTap = () => {
      if (tapTimer !== null) {
        clearTimeout(tapTimer);
        tapTimer = null;
        openOptionsMenu(btn);
        return;
      }
      tapTimer = setTimeout(() => { tapTimer = null; closeOptionsMenu(); toggleLang(); }, DOUBLE_CLICK_MS);
    };

    const onEnter = () => { btn.style.opacity = '1'; };
    const onLeave = () => { if (!drag) btn.style.opacity = '0.92'; };
    let drag = null;
    const onDown = (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const rect = btn.getBoundingClientRect();
      drag = { dx: e.clientX - rect.left, dy: e.clientY - rect.top, sx: e.clientX, sy: e.clientY, moved: false };
      try { btn.setPointerCapture(e.pointerId); } catch (_e) { /* ignore */ }
    };
    const onMove = (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
      drag.moved = true;
      closeOptionsMenu();
      placeAt(e.clientX - drag.dx, e.clientY - drag.dy);
    };
    const onUp = (e) => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      try { btn.releasePointerCapture(e.pointerId); } catch (_e) { /* ignore */ }
      e.stopPropagation();
      if (moved) {
        savePref(POS_KEY, JSON.stringify({ left: parseFloat(btn.style.left), top: parseFloat(btn.style.top) }));
      } else {
        onTap();
      }
    };
    // 键盘（Enter / 空格）触发的 click 的 detail 为 0：立即切换；鼠标点击已在 pointerup 中处理
    const onClick = (e) => { e.stopPropagation(); if (e.detail === 0) toggleLang(); };
    // 右键或键盘菜单键：直接打开选项菜单
    const onContextMenu = (e) => { e.preventDefault(); e.stopPropagation(); openOptionsMenu(btn); };
    const onResize = () => {
      placeAt(parseFloat(btn.style.left), parseFloat(btn.style.top));
      if (activeTriggerEl === btn) positionOptionsMenu();
    };
    const onKeyDown = (e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      e.stopPropagation();
      if (!optionsMenu) openOptionsMenu(btn, true);
    };

    btn.addEventListener('pointerenter', onEnter);
    btn.addEventListener('pointerleave', onLeave);
    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointermove', onMove);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('lostpointercapture', () => { drag = null; });
    btn.addEventListener('keydown', onKeyDown);
    btn.addEventListener('click', onClick);
    btn.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('resize', onResize);

    document.body.appendChild(btn);
    toggleButton = btn;
    removeFloatingEntry = () => {
      if (tapTimer !== null) clearTimeout(tapTimer);
      window.removeEventListener('resize', onResize);
      if (activeTriggerEl === btn) closeOptionsMenu();
      btn.remove();
      toggleButton = null;
    };
    return true;
  }

  function syncEntryUI() {
    if (cancelled || !document.body) return;
    if (/^data:/i.test(window.location?.href || '')) return;
    try { if (window.top !== window) return; } catch (_e) { return; }

    if (entryPos === 'titlebar') {
      const anchor = findTitlebarAnchor();
      if (anchor && mountTitlebarButton(anchor)) {
        unmountFloatingButton();
        activeEntryMode = 'titlebar';
        fallbackActive = false;
        updateToggleUI();
        return;
      }
      unmountTitlebarButton();
      fallbackActive = true;
    } else {
      unmountTitlebarButton();
      fallbackActive = false;
    }

    if (mountFloatingButton()) {
      activeEntryMode = 'floating';
      updateToggleUI();
    }
  }

  function scheduleEntrySync(mutations) {
    if (!removeToggleUI || entrySyncTimer !== null) return;
    const entryDetached = (titlebarButton && !titlebarButton.isConnected) ||
      (toggleButton && !toggleButton.isConnected);
    if (!entryDetached) {
      if (entryPos !== 'titlebar') return;
      // 只有宿主结构变化才重试；失败的插入和圆钮自身更新会产生自己的变更通知。
      const hostChanged = mutations.some((mutation) => {
        if (mutation.target.closest?.('[data-agy-hans-ui]')) return false;
        if (mutation.type === 'attributes') {
          if (!['class', 'id', 'hidden'].includes(mutation.attributeName)) return false;
          return !mountedTitlebar || mountedTitlebar.contains(mutation.target) ||
            mutation.target.contains?.(mountedTitlebar);
        }
        if (mutation.type !== 'childList') return false;
        const isHostElement = (node) => node.nodeType === Node.ELEMENT_NODE &&
          node.getAttribute?.('data-agy-hans-ui') == null;
        if (mountedTitlebar && !mountedTitlebar.contains(mutation.target)) {
          if (activeAnchorMode !== 'desktop' && activeAnchorMode !== 'desktop-nav') return false;
          if (mutation.target.closest?.('[data-markdown-root], [data-testid="conversation-view"]')) return false;
          return Array.prototype.some.call(mutation.addedNodes, (node) =>
            isHostElement(node) && (
              node.matches?.('[data-testid="sidebar-search-button"], [data-testid="sidebar-toggle"]') ||
              !!node.querySelector?.('[data-testid="sidebar-search-button"], [data-testid="sidebar-toggle"]')
            ));
        }
        return Array.prototype.some.call(mutation.addedNodes, isHostElement) ||
          Array.prototype.some.call(mutation.removedNodes, isHostElement);
      });
      if (!hostChanged) return;
    }
    entrySyncTimer = setTimeout(() => {
      entrySyncTimer = null;
      syncEntryUI();
    }, 50);
  }

  function mountToggleUI() {
    if (removeToggleUI || !document.body) return;
    if (/^data:/i.test(window.location?.href || '')) return;
    try { if (window.top !== window) return; } catch (_e) { return; }

    ensureHansTheme();
    const onDocPointerDown = (e) => {
      const trigger = activeTriggerEl || currentTriggerButton();
      const inTrigger = trigger && (e.target === trigger || trigger.contains?.(e.target));
      if (optionsMenu && !optionsMenu.contains(e.target) && !inTrigger) closeOptionsMenu();
    };
    // 点击智能体侧栏等跨域子帧不会触发本页 pointerdown，窗口失焦时同样收起菜单与悬浮提示。
    const onWindowBlur = () => {
      hideHansTooltip();
      closeOptionsMenu();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Tab' && optionsMenu) closeOptionsMenu(true);
      if (e.key === 'Escape') {
        hideHansTooltip();
        if (optionsMenu) {
          e.preventDefault();
          e.stopPropagation();
          closeOptionsMenu(true);
        }
      }
    };
    const onViewportChange = () => {
      hideHansTooltip();
      syncEntryUI();
      positionOptionsMenu();
    };
    const onBridgeReady = () => {
      syncBridgeEntryChoice();
      updateToggleUI();
    };

    window.addEventListener('resize', onViewportChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onViewportChange);
    document.addEventListener('pointerdown', onDocPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('antigravity-hans-bridge-ready', onBridgeReady);

    syncEntryUI();

    removeToggleUI = () => {
      if (entrySyncTimer !== null) clearTimeout(entrySyncTimer);
      entrySyncTimer = null;
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onViewportChange);
      document.removeEventListener('pointerdown', onDocPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('antigravity-hans-bridge-ready', onBridgeReady);
      hideHansTooltip();
      closeOptionsMenu();
      unmountTitlebarButton();
      unmountFloatingButton();
      hansThemeStyle?.remove();
      hansThemeStyle = null;
      activeEntryMode = null;
      activeAnchorMode = null;
      removeToggleUI = null;
    };
    if (hasBridge()) void probeBridge();
  }

  function run() {
    if (cancelled) return;
    if (updating) restoreOriginals();
    if (lang === 'zh') {
      applyIdeNlsMessages();
      applyChinese(updating);
    }
    // 控制台可用：__antigravityZhSetLang('en') / __antigravityZhSetLang('zh')
    window.__antigravityZhSetLang = setLang;
    window.__antigravityZhExitAndRestore = exitAndRestore;
    startPreferenceSync();

    flushScheduler = createFlushScheduler((batchNodes, batchElements) => {
      if (cancelled || lang !== 'zh') return;
      for (const node of batchNodes) translateNode(node);
      for (const element of batchElements) translateElement(element);
    });

    observer = new MutationObserver((mutations) => {
      scheduleEntrySync(mutations);
      if (lang !== 'zh') return;
      const nodesToTranslate = [];
      const elementsToTranslate = [];

      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          const target = mutation.target;
          // 若为本脚本刚刚写入的译文，直接跳过，避免重复处理
          const textRecord = originals.texts.get(target);
          if (textRecord && target.nodeValue === textRecord.zh) continue;
          target.__zh_patched = false;
          const parent = target.parentElement;
          const welcome = parent?.closest?.('[data-testid="coordinator-welcome"]');
          if (welcome) {
            welcome.__zh_patched = false;
            nodesToTranslate.push(welcome);
            continue;
          }
          const description = parent?.closest?.('[data-testid="menu-option-description"]');
          if (description?.closest?.('[data-mention-menu]')) {
            description.__zh_patched = false;
            nodesToTranslate.push(description);
          } else {
            const cardDescription = parent?.closest?.('[data-testid="customization-card"] .text-sm.text-muted-foreground.truncate');
            if (cardDescription) {
              cardDescription.__zh_patched = false;
              nodesToTranslate.push(cardDescription);
            } else if (parent && (projectDeletionParts(parent) || automationManagedParts(parent))) {
              parent.__zh_patched = false;
              nodesToTranslate.push(parent);
            } else {
              nodesToTranslate.push(target);
            }
          }
        } else if (mutation.type === 'attributes') {
          const target = mutation.target;
          // 若为本脚本刚刚写入的属性译文，直接跳过
          const attrRecord = originals.attrs.get(target)?.get(mutation.attributeName);
          if (attrRecord && target.getAttribute(mutation.attributeName) === attrRecord.zh) continue;
          target.__zh_patched = false;
          // 容器身份变化时要重新扫描整个子树；仅翻译属性本身会漏掉此前
          // 因未命中白名单而尚未处理的 Settings 子节点。
          if (mutation.attributeName === 'class' || mutation.attributeName === 'id' ||
            mutation.attributeName === 'role' || mutation.attributeName === 'data-testid' ||
            mutation.attributeName === 'data-markdown-root' || mutation.attributeName === 'data-print-root' ||
            mutation.attributeName === 'data-bubble-side') {
            nodesToTranslate.push(target);
          } else {
            elementsToTranslate.push(target);
          }
        } else {
          const welcome = mutation.target.nodeType === Node.ELEMENT_NODE &&
            mutation.target.closest?.('[data-testid="coordinator-welcome"]');
          if (welcome) {
            welcome.__zh_patched = false;
            nodesToTranslate.push(welcome);
            continue;
          }
          const description = mutation.target.nodeType === Node.ELEMENT_NODE &&
            mutation.target.closest?.('[data-testid="menu-option-description"]');
          if (description?.closest?.('[data-mention-menu]')) {
            description.__zh_patched = false;
            nodesToTranslate.push(description);
            continue;
          }
          const cardDescription = mutation.target.nodeType === Node.ELEMENT_NODE &&
            mutation.target.closest?.('[data-testid="customization-card"] .text-sm.text-muted-foreground.truncate');
          if (cardDescription) {
            cardDescription.__zh_patched = false;
            nodesToTranslate.push(cardDescription);
            continue;
          }
          if (mutation.target.nodeType === Node.ELEMENT_NODE &&
            (projectDeletionParts(mutation.target) || automationManagedParts(mutation.target))) {
            mutation.target.__zh_patched = false;
            nodesToTranslate.push(mutation.target);
          }
          for (const node of mutation.addedNodes) {
            nodesToTranslate.push(node);
          }
        }
      }

      if (nodesToTranslate.length > 0 || elementsToTranslate.length > 0) {
        flushScheduler.schedule(nodesToTranslate, elementsToTranslate);
      }
    });
    observer.observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      // 监听容器身份变化。Settings 页面经常先挂载空节点，再异步补 class/id。
      attributeFilter: ['aria-label', 'title', 'placeholder', 'alt', 'class', 'id', 'role', 'data-testid', 'data-markdown-root', 'data-print-root', 'data-bubble-side', 'hidden'],
    });
    mountToggleUI();
  }

  // === 隐藏节日效果关闭提示（Hide snow），保留所有节日视觉效果 ===
  (() => {
    const HIDE_DISMISS_STYLE_ID = 'antigravity-hide-seasonal-dismiss-style';
    function applyHideSeasonalDismiss() {
      if (typeof document === 'undefined' || !document.head || typeof document.getElementById !== 'function') return;
      let style = document.getElementById(HIDE_DISMISS_STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = HIDE_DISMISS_STYLE_ID;
        document.head.appendChild(style);
      }
      style.textContent = [
        '/* 隐藏 Hide snow 等节日效果关闭按钮，保留雪花等所有节日特效 */',
        'button[data-testid="holiday-frost-dismiss-button"],',
        'button[data-testid^="holiday-"][data-testid$="-dismiss-button"],',
        'button[aria-label="Hide Seasonal Touches"] {',
        '  display: none !important;',
        '  visibility: hidden !important;',
        '  opacity: 0 !important;',
        '  pointer-events: none !important;',
        '}'
      ].join('\n');
    }
    if (document.head) {
      applyHideSeasonalDismiss();
    } else {
      window.addEventListener('DOMContentLoaded', applyHideSeasonalDismiss, { once: true });
    }
  })();

  // === Antigravity 2px 极简微圆角模块（内置集成，支持 Alt + B 切换） ===
  (() => {
    if (typeof window.__antigravityRadiusCleanup === 'function') {
      try { window.__antigravityRadiusCleanup(); } catch (e) {}
    }

    const RADIUS_KEY = 'antigravity_radius_2px';
    const STYLE_ID = 'antigravity-custom-radius-style';

    function applyRadius(enabled) {
      if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
      const staleIds = ['antigravity-custom-border-style', 'antigravity-custom-radius-test'];
      for (const sid of staleIds) {
        const el = document.getElementById(sid);
        if (el && el.remove) el.remove();
      }
      let style = document.getElementById(STYLE_ID);
      if (enabled) {
        if (!style && document.head) {
          style = document.createElement('style');
          style.id = STYLE_ID;
          style.textContent = [
            '/* Antigravity 2px 极简微圆角模式 (border-radius: 2px) */',
            '[class*="rounded"], [class*="rounded-"],',
            'button, input, textarea, select, code, pre, kbd, a.agy-button,',
            'div[role="button"], div[role="dialog"], div[role="tablist"], div[role="tab"],',
            'div[role="menuitem"], div[role="tooltip"],',
            '.agy-user-bubble, .agy-user-bubble-frame, .files-changed-header {',
            '  border-radius: 2px !important;',
            '}'
          ].join('\n');
          document.head.appendChild(style);
        }
      } else {
        if (style && style.remove) style.remove();
      }
    }

    let toastTimer = null;
    function showToast(text) {
      if (typeof document === 'undefined' || !document.body) return;
      const id = 'antigravity-border-toast-container';
      let container = document.getElementById(id);
      if (!container) {
        container = document.createElement('div');
        container.id = id;
        container.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:999999;display:flex;flex-direction:column;align-items:center;pointer-events:none;';
        document.body.appendChild(container);
      }
      container.innerHTML = '';
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      const toast = document.createElement('div');
      toast.style.cssText = 'background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.22);border-radius:4px;padding:8px 18px;font-size:13px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.6);opacity:0;transition:opacity 0.15s ease,transform 0.15s ease;transform:translateY(-8px);pointer-events:auto;user-select:none;';
      toast.textContent = text;
      container.appendChild(toast);
      requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
      });
      toastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';
        setTimeout(() => {
          if (toast.parentElement) toast.remove();
        }, 200);
      }, 1800);
    }

    function getStoredRadius() {
      try {
        const val = localStorage.getItem(RADIUS_KEY);
        if (val === null) return true;
        return val === '1' || val === 'true';
      } catch (e) {
        return true;
      }
    }

    function setStoredRadius(enabled) {
      try {
        localStorage.setItem(RADIUS_KEY, enabled ? '1' : '0');
      } catch (e) {}
    }

    let isRadiusEnabled = getStoredRadius();
    applyRadius(isRadiusEnabled);

    function handleKeyToggle(e) {
      if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB')) {
        e.preventDefault();
        e.stopPropagation();
        isRadiusEnabled = !isRadiusEnabled;
        setStoredRadius(isRadiusEnabled);
        applyRadius(isRadiusEnabled);
        showToast(isRadiusEnabled ? '已开启 2px 极简微圆角' : '已恢复系统默认圆角');
      }
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', handleKeyToggle, true);
    }

    window.__antigravityRadiusCleanup = () => {
      applyRadius(false);
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('keydown', handleKeyToggle, true);
      }
      if (toastTimer) clearTimeout(toastTimer);
      const container = typeof document !== 'undefined' && typeof document.getElementById === 'function'
        ? document.getElementById('antigravity-border-toast-container')
        : null;
      if (container) container.remove();
    };
  })();


  // === Antigravity 客户端内置 10 套节日与氛围主题模块（Alt + S 循环切换 / Alt + Shift + S 打开面板） ===
  (() => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || typeof ResizeObserver !== 'function') return;
    if (/^data:/i.test(window.location?.href || '')) return;
    try { if (window.top !== window) return; } catch (_e) { return; }

    if (typeof window.__antigravityHolidayCleanup === 'function') {
      try { window.__antigravityHolidayCleanup(); } catch (_e) {}
    }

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


    const THEME_KEY = 'antigravity_holiday_theme_v2';
    const ENABLED_KEY = 'antigravity_holiday_enabled_v2';
    const SUPPRESS_NATIVE_STYLE_ID = 'antigravity-suppress-native-holiday-style';
    const globalCfg = { theme: 'snow', enabled: true, enableTop: true, enableCorner: true, colorMode: 'auto' };
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved && THEMES.some((t) => t.id === saved)) globalCfg.theme = saved;
      const savedEnabled = localStorage.getItem(ENABLED_KEY);
      if (savedEnabled === '0' || savedEnabled === 'false') globalCfg.enabled = false;
    } catch (_e) {}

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


    function syncNativeHolidayVisibility() {
      if (!document.head) return;
      let st = document.getElementById(SUPPRESS_NATIVE_STYLE_ID);
      if (!globalCfg.enabled || globalCfg.theme !== 'snow') {
        if (!st) {
          st = document.createElement('style');
          st.id = SUPPRESS_NATIVE_STYLE_ID;
          document.head.appendChild(st);
        }
        st.textContent = '[data-testid="holiday-snow-overlay"], [data-testid="holiday-frost-overlay"] { display: none !important; visibility: hidden !important; }';
      } else if (st) {
        st.remove();
      }
    }

    let hostEl = null;
    let inputEl = null;
    let cornerWrap = null, cornerCanvas = null, cornerCtx = null;
    let cornerW = 0, cornerH = 0, cornerTr = 16, cornerBl = 16;
    let targetGrow = 1, curGrow = 1, cornerRaf = 0, cornerPrevTs = 0;
    let topWrap = null, topCanvas = null, topCtx = null;
    let topEngine = null, topEngineTheme = null;
    let topRaf = 0, topPrevTs = 0, topLastDraw = 0, topLastW = 0;
    let lastTextLen = 0, lastPuffTs = 0;
    let ro = null, inputMo = null, domMo = null, scanTimer = null;
    let destroyed = false;

    function readLen(el) {
      if (!el) return 0;
      if ('value' in el && typeof el.value === 'string') return el.value.trim().length;
      return (el.innerText || el.textContent || '').trim().length;
    }

    function stopAnims() {
      if (cornerRaf) { cancelAnimationFrame(cornerRaf); cornerRaf = 0; }
      if (topRaf) { cancelAnimationFrame(topRaf); topRaf = 0; }
      cornerPrevTs = topPrevTs = topLastDraw = 0;
    }

    function unmountOverlays() {
      stopAnims();
      cornerWrap?.remove(); cornerWrap = cornerCanvas = cornerCtx = null;
      topWrap?.remove(); topWrap = topCanvas = topCtx = null;
      topLastW = 0;
    }

    function shouldUseCustomRender() {
      if (!globalCfg.enabled) return false;
      if (globalCfg.theme !== 'snow') return true;
      return !document.querySelector('[data-testid="holiday-snow-overlay"]');
    }

    function drawCornerNow() {
      if (!cornerCtx || cornerW <= 0 || cornerH <= 0) return;
      renderCorner({
        ctx: cornerCtx, width: cornerW, height: cornerH,
        grow: curGrow, topRightRadius: cornerTr, bottomLeftRadius: cornerBl,
        themeId: globalCfg.theme, isLight: detectIsLight(hostEl),
      });
    }

    function stepCorner(ts) {
      cornerRaf = 0;
      if (destroyed || document.hidden || !cornerCtx) { cornerPrevTs = 0; return; }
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
      if (destroyed || document.hidden || !cornerCtx) return;
      if (!cornerRaf && Math.abs(targetGrow - curGrow) > 0.003) {
        cornerPrevTs = 0;
        cornerRaf = requestAnimationFrame(stepCorner);
      }
    }

    function stepTop(ts) {
      topRaf = 0;
      if (destroyed || document.hidden || !topCtx || !topEngine) { topLastDraw = topPrevTs = 0; return; }
      const fastTheme = ['rain', 'circuit', 'fireworks', 'wave', 'cat', 'liquid', 'momentum', 'prism', 'constellation', 'constellation_v2', 'solar'].includes(globalCfg.theme);
      if (fastTheme || topEngine.hasActivePuffs() || topLastDraw === 0 || ts - topLastDraw >= 33) {
        const dt = topPrevTs > 0 ? Math.min(0.05, (ts - topPrevTs) / 1000) : 0.016;
        topLastDraw = topPrevTs = ts;
        topEngine.stepAndDraw(topCtx, ts / 1000, dt, detectIsLight(hostEl));
      }
      topRaf = requestAnimationFrame(stepTop);
    }

    function startTopAnim() {
      if (destroyed || document.hidden || !topCtx || !topEngine) return;
      if (!topRaf) { topLastDraw = topPrevTs = 0; topRaf = requestAnimationFrame(stepTop); }
    }

    function syncOverlays(forceThemeRebuild = false) {
      syncNativeHolidayVisibility();
      if (!hostEl || !hostEl.isConnected) return;
      if (!shouldUseCustomRender()) {
        unmountOverlays();
        return;
      }
      if (!topEngine || topEngineTheme !== globalCfg.theme || forceThemeRebuild) {
        topEngineTheme = globalCfg.theme;
        topEngine = createTopEngine(globalCfg.theme);
        topLastW = 0;
        curGrow = Math.min(curGrow, 0.25);
      }

      if (!cornerWrap) {
        cornerWrap = document.createElement('div');
        cornerWrap.setAttribute('data-ag-client-holiday-corner', '1');
        cornerWrap.setAttribute('aria-hidden', 'true');
        cornerWrap.style.cssText = 'pointer-events:none;position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:1;';
        cornerCanvas = document.createElement('canvas');
        cornerCanvas.style.cssText = 'position:absolute;left:0;top:0;display:block;pointer-events:none;';
        cornerWrap.appendChild(cornerCanvas);
        hostEl.appendChild(cornerWrap);
      }
      const w = hostEl.clientWidth, h = hostEl.clientHeight;
      if (w > 0 && h > 0) {
        const cs = window.getComputedStyle(hostEl);
        cornerTr = parseRadius(cs, 'borderTopRightRadius');
        cornerBl = parseRadius(cs, 'borderBottomLeftRadius');
        cornerW = w; cornerH = h;
        cornerCtx = setupCanvas(cornerCanvas, w, h);
        targetGrow = calcCornerGrow(readLen(inputEl));
        drawCornerNow();
        startCornerAnim();
      }

      if (!topWrap) {
        topWrap = document.createElement('div');
        topWrap.setAttribute('data-ag-client-holiday-top', '1');
        topWrap.setAttribute('aria-hidden', 'true');
        topWrap.style.cssText = 'pointer-events:none;position:absolute;inset:0;z-index:3;overflow:visible;contain:layout;';
        topCanvas = document.createElement('canvas');
        topCanvas.setAttribute('aria-hidden', 'true');
        topCanvas.style.cssText = 'position:absolute;left:-16px;top:-101px;display:block;pointer-events:none;';
        topWrap.appendChild(topCanvas);
        hostEl.appendChild(topWrap);
      }
      if (w > 0 && (w !== topLastW || forceThemeRebuild)) {
        topLastW = w;
        const cw = w + 32;
        topCtx = setupCanvas(topCanvas, cw, 124);
        topEngine.resize(cw, 124, { x: 11, y: 96, w: w + 10 });
      }
      startTopAnim();
    }

    function onInputChanged() {
      const len = readLen(inputEl);
      if (len === lastTextLen) return;
      const prev = lastTextLen;
      lastTextLen = len;
      targetGrow = calcCornerGrow(len);
      startCornerAnim();
      if (topEngine && !document.hidden) {
        const now = performance.now();
        if (len === 0 && prev >= 2) topEngine.puff(22, 0.04);
        else if (len > 0 && now - lastPuffTs > 90) { lastPuffTs = now; topEngine.puff(5, 0.74); }
      }
    }

    function isValidHostCandidate(el) {
      if (!el || !el.isConnected) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 180 || r.height < 28 || r.height > 460) return false;
      if (r.bottom <= 0 || r.right <= 0) return false;
      return true;
    }

    function findHostInputBox() {
      // 1. 一级：官方精确主 ID
      const exact = document.getElementById('antigravity.agentSidePanelInputBox');
      if (exact && exact.isConnected) return exact;

      // 2. 二级：语义 ID / data-testid 兜底（应对官方微调 ID 命名）
      const semanticSelectors = [
        '[id*="agentSidePanelInputBox" i]',
        '[id*="agentInputBox" i]',
        '[id*="chatInputBox" i]',
        '[data-testid*="agent-input" i]',
        '[data-testid*="chat-input" i]',
        '[data-testid*="composer" i]',
      ];
      for (const sel of semanticSelectors) {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          if (el.closest('[data-agy-hans-ui], .monaco-editor, .xterm, .quick-input-widget')) continue;
          if (!el.querySelector('[contenteditable="true"], textarea')) continue;
          if (isValidHostCandidate(el)) return el;
        }
      }

      // 3. 三级：结构特征兜底（按侧边栏聊天输入控件向上定位外层卡片容器）
      const inputs = document.querySelectorAll('[contenteditable="true"][role="textbox"], [contenteditable="true"], textarea');
      let best = null;
      let bestScore = -1;
      for (const inp of inputs) {
        if (!inp.isConnected) continue;
        if (inp.closest('[data-agy-hans-ui], .monaco-editor, .xterm, .quick-input-widget, [role="dialog"]')) continue;
        const ir = inp.getBoundingClientRect();
        if (ir.width < 120 || ir.height < 16 || ir.height > 360 || ir.bottom <= 0) continue;

        const hintText = `${inp.getAttribute('aria-label') || ''} ${inp.getAttribute('placeholder') || ''} ${inp.getAttribute('data-placeholder') || ''}`;
        const inAgentScope = !!inp.closest('[id*="agent" i], [id*="chat" i], [class*="agent" i], [class*="chat" i], [class*="composer" i]');
        const hasChatHint = /ask|message|prompt|chat|agent|anything|输入|提问|对话|发送/i.test(hintText);
        if (!inAgentScope && !hasChatHint) continue;

        let card = inp.parentElement;
        let chosen = null;
        for (let depth = 0; depth < 6 && card && card !== document.body; depth += 1) {
          if (isValidHostCandidate(card)) {
            const cs = window.getComputedStyle(card);
            const hasBorder = (parseFloat(cs.borderTopWidth) || 0) > 0 || (parseFloat(cs.borderBottomWidth) || 0) > 0;
            const hasRadius = (parseFloat(cs.borderTopLeftRadius) || 0) >= 4 || (parseFloat(cs.borderTopRightRadius) || 0) >= 4;
            if (hasBorder || hasRadius) {
              chosen = card;
              if (card.querySelector('button')) break;
            }
          }
          card = card.parentElement;
        }
        if (!chosen) continue;

        const cr = chosen.getBoundingClientRect();
        let score = 0;
        if (inAgentScope) score += 4;
        if (hasChatHint) score += 3;
        if (chosen.querySelector('button')) score += 2;
        if (cr.top > window.innerHeight * 0.35) score += 2;
        if (score > bestScore) {
          bestScore = score;
          best = chosen;
        }
      }
      return best;
    }

    function attachHost() {
      const el = findHostInputBox();
      if (!el || !el.isConnected) {
        if (hostEl && !hostEl.isConnected) {
          unmountOverlays();
          ro?.disconnect(); ro = null;
          inputMo?.disconnect(); inputMo = null;
          hostEl = inputEl = null;
        }
        return;
      }
      if (el === hostEl) {
        syncOverlays(false);
        return;
      }
      unmountOverlays();
      ro?.disconnect();
      inputMo?.disconnect();
      hostEl = el;
      if (el.id !== 'antigravity.agentSidePanelInputBox') {
        const hostCs = window.getComputedStyle(el);
        if (hostCs && hostCs.position === 'static') el.style.position = 'relative';
      }
      inputEl = el.querySelector('[contenteditable="true"], textarea');
      lastTextLen = readLen(inputEl);
      ro = new ResizeObserver(() => { if (!destroyed) syncOverlays(false); });
      ro.observe(hostEl);
      if (inputEl) {
        inputEl.addEventListener('input', onInputChanged, true);
        inputEl.addEventListener('keyup', onInputChanged, true);
        inputMo = new MutationObserver(onInputChanged);
        inputMo.observe(inputEl, { childList: true, subtree: true, characterData: true });
      }
      syncOverlays(true);
    }

    let toastTimer = null;
    function showThemeToast(text) {
      if (!document.body) return;
      const id = 'antigravity-holiday-toast';
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%) translateY(-6px);z-index:2147483647;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.22);border-radius:4px;padding:8px 18px;font-size:13px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.6);opacity:0;transition:opacity 150ms ease,transform 150ms ease;pointer-events:none;user-select:none;';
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
      }, 1900);
    }

    function setHolidayEnabled(enabled, silent = false) {
      globalCfg.enabled = !!enabled;
      try { localStorage.setItem(ENABLED_KEY, globalCfg.enabled ? '1' : '0'); } catch (_e) {}
      attachHost();
      syncOverlays(true);
      if (!silent) {
        const meta = getThemeMeta(globalCfg.theme);
        showThemeToast(globalCfg.enabled ? `${meta.icon} 已开启节日氛围特效：${meta.name}` : '已关闭节日氛围特效');
      }
    }

    function setTheme(themeId, silent = false) {
      if (!THEMES.some((t) => t.id === themeId)) return;
      globalCfg.theme = themeId;
      globalCfg.enabled = true;
      try {
        localStorage.setItem(THEME_KEY, themeId);
        localStorage.setItem(ENABLED_KEY, '1');
      } catch (_e) {}
      attachHost();
      syncOverlays(true);
      if (!silent) {
        const meta = getThemeMeta(themeId);
        showThemeToast(`${meta.icon} 氛围主题：${meta.name}（Alt + S 切换 / Alt + Shift + S 面板）`);
      }
    }

    function cycleTheme() {
      const idx = THEMES.findIndex((t) => t.id === globalCfg.theme);
      setTheme(THEMES[(idx + 1) % THEMES.length].id, false);
    }

    function toggleThemePanel() {
      const id = 'antigravity-holiday-panel';
      const existing = document.getElementById(id);
      if (existing) { existing.remove(); return; }
      if (!document.body) return;

      const backdrop = document.createElement('div');
      backdrop.id = id;
      backdrop.setAttribute('data-agy-hans-ui', '');
      backdrop.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,0.42);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;';

      const panel = document.createElement('div');
      panel.style.cssText = 'width:660px;max-width:94vw;max-height:84vh;overflow-y:auto;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.16);border-radius:6px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,0.6);';

      function renderPanel() {
        panel.innerHTML = '';
        const header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;';
        const title = document.createElement('div');
        title.textContent = '氛围特效主题（Alt + S 切换 / Alt + Shift + S 面板）';
        title.style.cssText = 'font-size:13px;font-weight:600;';
        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        closeBtn.style.cssText = 'background:transparent;border:none;color:#a1a1aa;font-size:14px;cursor:pointer;padding:2px 6px;';
        closeBtn.onclick = () => backdrop.remove();
        header.append(title, closeBtn);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;';
        for (const t of THEMES) {
          const active = globalCfg.theme === t.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.style.cssText = `text-align:left;padding:8px 10px;border-radius:4px;cursor:pointer;border:1px solid ${
            active ? '#60a5fa' : 'rgba(255,255,255,0.1)'
          };background:${active ? 'rgba(96,165,250,0.18)' : 'rgba(255,255,255,0.03)'};color:#f4f4f5;`;
          btn.innerHTML = `<div style="font-size:13px;font-weight:600;margin-bottom:2px;">${t.icon} ${t.name}</div><div style="font-size:11px;color:#a1a1aa;line-height:1.35;">${t.desc}</div>`;
          btn.onclick = () => { setTheme(t.id, true); renderPanel(); };
          grid.appendChild(btn);
        }
        panel.append(header, grid);
      }

      renderPanel();
      backdrop.appendChild(panel);
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.remove(); });
      document.body.appendChild(backdrop);
    }

    function handleThemeKeydown(e) {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 's' || e.key === 'S' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) toggleThemePanel();
        else cycleTheme();
      }
    }

    function onVisibility() {
      if (document.hidden) stopAnims();
      else { startCornerAnim(); startTopAnim(); }
    }

    window.addEventListener('keydown', handleThemeKeydown, true);
    document.addEventListener('visibilitychange', onVisibility);

    domMo = new MutationObserver(() => {
      if (scanTimer) return;
      scanTimer = setTimeout(() => { scanTimer = null; attachHost(); }, 250);
    });
    if (document.body) {
      domMo.observe(document.body, { childList: true, subtree: true });
      attachHost();
    } else {
      window.addEventListener('DOMContentLoaded', () => {
        if (document.body) domMo.observe(document.body, { childList: true, subtree: true });
        attachHost();
      }, { once: true });
    }

    window.__antigravitySetHolidayEnabled = setHolidayEnabled;
    window.__antigravitySetHolidayTheme = setTheme;
    window.__antigravityCycleHolidayTheme = cycleTheme;
    window.__antigravityToggleHolidayPanel = toggleThemePanel;
    window.__antigravityHolidayCleanup = () => {
      destroyed = true;
      unmountOverlays();
      ro?.disconnect();
      inputMo?.disconnect();
      domMo?.disconnect();
      if (scanTimer) clearTimeout(scanTimer);
      if (toastTimer) clearTimeout(toastTimer);
      window.removeEventListener('keydown', handleThemeKeydown, true);
      document.removeEventListener('visibilitychange', onVisibility);
      if (inputEl) {
        inputEl.removeEventListener('input', onInputChanged, true);
        inputEl.removeEventListener('keyup', onInputChanged, true);
      }
      document.getElementById('antigravity-holiday-toast')?.remove();
      document.getElementById('antigravity-holiday-panel')?.remove();
      document.getElementById(SUPPRESS_NATIVE_STYLE_ID)?.remove();
    };
  })();

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
})();
