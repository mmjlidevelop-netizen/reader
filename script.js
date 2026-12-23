(() => {
  'use strict';

  const STORAGE_KEY = 'sift-text-workspace-v1';
  const READER_STORAGE_KEY = 'sift-browser-reader-v1';
  const READER_PARAM = 'reader';
  const SHARE_PARAM = 'filters';
  const readerTicket = new URLSearchParams(location.search).get(READER_PARAM);
  if (readerTicket !== null) {
    renderReaderDocument(readerTicket);
    return;
  }
  const $ = selector => document.querySelector(selector);

  // Browser Reader works best on a complete article present as the page loads. The result
  // is transferred through cloned session storage; the URL carries an opaque ticket.
  function renderReaderDocument(ticket) {
    let snapshot = null;
    try { snapshot = JSON.parse(sessionStorage.getItem(READER_STORAGE_KEY) || 'null'); } catch (_) { /* Storage may be unavailable. */ }
    const valid = snapshot && snapshot.version === 1 && snapshot.ticket === ticket && typeof snapshot.text === 'string';
    try { window.opener = null; } catch (_) { /* Nothing else depends on an opener. */ }
    document.title = valid ? 'Filtered text' : 'Reader snapshot unavailable';
    document.body.className = 'reader-document';
    const notice = document.createElement('aside');
    notice.id = 'reader-notice';
    notice.className = 'reader-notice banner';
    notice.setAttribute('aria-label', 'Browser Reader instructions');
    notice.hidden = true;
    const noticeText = document.createElement('p');
    if (valid) {
      const emphasis = document.createElement('strong');
      emphasis.textContent = 'Ready for your browser’s Reader. ';
      noticeText.append(emphasis, document.createTextNode('This is a snapshot of After. In Edge, press F9 or use the address-bar icon. In Safari, choose Reader in the address bar or page menu. Availability depends on the browser and text length.'));
      if (location.protocol === 'file:') noticeText.append(document.createTextNode(' Edge may require this page to be served from localhost or HTTPS.'));
    } else {
      noticeText.textContent = 'This temporary Reader snapshot is no longer available in this tab.';
    }
    notice.append(noticeText);
    const svgNS = 'http://www.w3.org/2000/svg';
    const helpButton = document.createElement('button');
    helpButton.type = 'button';
    helpButton.className = 'reader-help-button';
    helpButton.setAttribute('aria-controls', 'reader-notice');
    helpButton.setAttribute('aria-expanded', 'false');
    helpButton.setAttribute('aria-label', 'Show Reader instructions');
    helpButton.title = 'Reader instructions';
    const helpIcon = document.createElementNS(svgNS, 'svg');
    helpIcon.setAttribute('class', 'icon');
    helpIcon.setAttribute('viewBox', '0 0 24 24');
    helpIcon.setAttribute('aria-hidden', 'true');
    const qPath = document.createElementNS(svgNS, 'path');
    qPath.setAttribute('d', 'M9.1 9a3 3 0 0 1 5.8 1c0 1.8-2.9 2.1-2.9 4');
    const qDot = document.createElementNS(svgNS, 'circle');
    qDot.setAttribute('cx', '12');
    qDot.setAttribute('cy', '17.5');
    qDot.setAttribute('r', '1.05');
    qDot.setAttribute('fill', 'currentColor');
    qDot.setAttribute('stroke', 'none');
    helpIcon.append(qPath, qDot);
    helpButton.append(helpIcon);
    const setNoticeVisible = visible => {
      notice.hidden = !visible;
      helpButton.setAttribute('aria-expanded', String(visible));
      helpButton.setAttribute('aria-label', visible ? 'Hide Reader instructions' : 'Show Reader instructions');
    };
    helpButton.addEventListener('click', () => setNoticeVisible(notice.hidden));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !notice.hidden) {
        setNoticeVisible(false);
        helpButton.focus();
      }
    });
    const main = document.createElement('main');
    main.className = 'reader-main';
    if (valid) {
      const article = document.createElement('article');
      const output = document.createElement('div');
      output.id = 'after';
      output.setAttribute('role', 'document');
      output.setAttribute('aria-label', 'Filtered text');
      renderParagraphText(output, snapshot.text);
      article.append(output);
      main.append(article);
    } else {
      const heading = document.createElement('h1');
      heading.textContent = 'Reader snapshot unavailable';
      const message = document.createElement('p');
      message.textContent = 'Return to the workspace and choose Reader again. Reader snapshots are not shareable links.';
      const back = document.createElement('a');
      const url = new URL(location.href);
      url.searchParams.delete(READER_PARAM);
      back.href = url.href;
      back.textContent = 'Open workspace';
      main.append(heading, message, back);
    }
    document.body.replaceChildren(notice, main, helpButton);
  }
  const els = {
    before: $('#before'), after: $('#after'), beforeCount: $('#before-count'), afterCount: $('#after-count'),
    resultSummary: $('#result-summary'), liveBadge: $('#live-badge'), saveStatus: $('#save-status'), saveLabel: $('#save-label'),
    rules: $('#rules-list'), filterCount: $('#filter-count'), clearFilters: $('#clear-filters'), addRule: $('#add-rule'),
    lineBreaksCard: $('#line-breaks-card'), lineBreaksToggle: $('#line-breaks-toggle'), lineBreaksBody: $('#line-breaks-body'),
    lineBreaksStatus: $('#line-breaks-status'), lbRemoveOptions: $('#lb-remove-options'), lbInsertOptions: $('#lb-insert-options'),
    lbPattern: $('#lb-pattern'), lbFlags: $('#lb-flags'), lbResult: $('#lb-result'), lbError: $('#lb-error'),
    pasteText: $('#paste-text'), clearText: $('#clear-text'), copyBefore: $('#copy-before'), copyOutput: $('#copy-output'),
    copyOutputBefore: $('#copy-output-before'), prepareReader: $('#prepare-reader'),
    prepareReaderBefore: $('#prepare-reader-before'), template: $('#rule-template'),
    shareButton: $('#share-button'), shareDialog: $('#share-dialog'), shareClose: $('#share-close'), shareDone: $('#share-done'),
    shareLink: $('#share-link'), copyLink: $('#copy-link'), shareFeedback: $('#share-feedback'), shareWarning: $('#share-warning'),
    openPresets: $('#open-presets'), presetsDialog: $('#presets-dialog'), presetsClose: $('#presets-close'),
    presetsCancel: $('#presets-cancel'), presetsList: $('#presets-list'), presetsWarning: $('#presets-warning'),
    presetsToggleAll: $('#presets-toggle-all'), presetsImport: $('#presets-import'),
    toast: $('#toast'), toastMessage: $('#toast-message'), toastAction: $('#toast-action')
  };
  const REGEX_PRESETS = [
    {
      id: 'html-tags',
      name: 'Remove HTML tags',
      description: 'Strips <tag> and </tag> markup while keeping inner text and math comparisons like a < 5.',
      find: '<\\/?[a-zA-Z][^>]*>',
      replace: '',
      mode: 'regex',
      flags: 'gm'
    },
    {
      id: 'markdown-symbols',
      name: 'Remove Markdown symbols',
      description: 'Removes # headings at line start (keeps C# / #1), > quotes, --- rules, and *, `, ~~, _ formatting.',
      find: '(?:^[ \\t]*(?:#+[ \\t]*|>[ \\t]*|[-*_]{3,}[ \\t]*$)|`{1,3}|\\*{1,3}|~~|(?<!\\w)_+|_+(?!\\w))',
      replace: '',
      mode: 'regex',
      flags: 'gm'
    },
    {
      id: 'emojis',
      name: 'Remove emojis',
      description: 'Strips emojis, skin-tone modifiers, flags, and keycaps without affecting digits or CJK text.',
      find: '(?:[\\u0023\\u002A\\u0030-\\u0039]\\uFE0F?\\u20E3|\\p{Regional_Indicator}{2}|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier}|\\u200D\\p{Extended_Pictographic})*)',
      replace: '',
      mode: 'regex',
      flags: 'gu'
    },
    {
      id: 'html-comment-symbols',
      name: 'Remove HTML comment symbols',
      description: 'Removes <!-- and --> delimiters while keeping any text between them.',
      find: '<!--|-->',
      replace: '',
      mode: 'regex',
      flags: 'gm'
    }
  ];
  const panels = { after: $('#after-panel'), before: $('#before-panel'), filters: $('#filters-panel') };
  const toggles = [...document.querySelectorAll('[data-toggle]')];
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const portraitMedia = window.matchMedia('(orientation: portrait)');
  let nextRuleId = 0;
  let storageReadable = true;
  let storageWarningShown = false;
  let resultText = '';
  let resultReady = false;
  let saveTimer = 0;
  let processTimer = 0;
  let processTimeout = 0;
  let toastTimer = 0;
  let activeWorker = null;
  let workerUrl = null;
  let processVersion = 0;
  let toastCallback = null;
  let sharedMessage = '';
  let urlLinked = false;
  let workerFallbackNotified = false;

  function makeRule(data = {}) {
    return {
      id: String(++nextRuleId),
      name: typeof data.name === 'string' ? data.name : '',
      find: typeof data.find === 'string' ? data.find : '',
      replace: typeof data.replace === 'string' ? data.replace : '',
      mode: data.mode === 'regex' ? 'regex' : 'text',
      flags: typeof data.flags === 'string' ? data.flags : 'gm',
      enabled: data.enabled !== false,
      caseSensitive: data.caseSensitive !== false
    };
  }
  function makeLineBreaks(data = {}) {
    const mode = data && ['off', 'remove', 'insert'].includes(data.mode) ? data.mode : 'off';
    const removeWith = data && data.removeWith === 'space' ? 'space' : 'empty';
    const pattern = data && typeof data.pattern === 'string' ? data.pattern : '';
    const flags = data && typeof data.flags === 'string' ? data.flags : 'gm';
    const position = data && ['after', 'before', 'replace'].includes(data.position) ? data.position : 'after';
    const breakType = data && data.breakType === 'double' ? 'double' : 'single';
    return { mode, removeWith, pattern, flags, position, breakType };
  }
  function serializedLineBreaks() {
    const { mode, removeWith, pattern, flags, position, breakType } = state.lineBreaks;
    return { mode, removeWith, pattern, flags, position, breakType };
  }
  function isDefaultLineBreaks(lb) {
    return lb.mode === 'off' && lb.removeWith === 'empty' && lb.pattern === '' && (lb.flags === 'gm' || lb.flags === 'g') && lb.position === 'after' && lb.breakType === 'single';
  }
  function isValidLineBreaksData(data) {
    return !!data && typeof data === 'object' &&
      ['off', 'remove', 'insert'].includes(data.mode) &&
      (data.removeWith === 'empty' || data.removeWith === 'space') &&
      typeof data.pattern === 'string' && typeof data.flags === 'string' &&
      ['after', 'before', 'replace'].includes(data.position) &&
      (data.breakType === 'single' || data.breakType === 'double');
  }
  function normalizedUi(ui) {
    const defaults = { after: true, before: true, filters: true };
    const desktop = { ...defaults };
    if (ui && ui.desktop && typeof ui.desktop === 'object') {
      for (const key of Object.keys(defaults)) if (typeof ui.desktop[key] === 'boolean') desktop[key] = ui.desktop[key];
    }
    if (!desktop.after && !desktop.before) desktop.after = true;
    const mobile = 'before';
    const lineBreaksOpen = !!(ui && ui.lineBreaksOpen);
    return { desktop, mobile, lineBreaksOpen };
  }
  function serializedRules() {
    return state.rules.map(({ name, find, replace, mode, flags, enabled, caseSensitive }) => (
      name ? { name, find, replace, mode, flags, enabled, caseSensitive }
        : { find, replace, mode, flags, enabled, caseSensitive }
    ));
  }
  function isValidRuleData(rule) {
    return !!rule && typeof rule === 'object' && (rule.name === undefined || typeof rule.name === 'string') &&
      typeof rule.find === 'string' && typeof rule.replace === 'string' &&
      (rule.mode === 'text' || rule.mode === 'regex') && typeof rule.flags === 'string' &&
      typeof rule.enabled === 'boolean' && typeof rule.caseSensitive === 'boolean';
  }
  function getInitialState() {
    const fallback = { text: '', rules: [makeRule()], lineBreaks: makeLineBreaks(), ui: normalizedUi() };
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); }
    catch (_) { storageReadable = false; return fallback; }
    if (!raw) return fallback;
    try {
      const saved = JSON.parse(raw);
      if (saved && saved.version === 1 && typeof saved.text === 'string' && Array.isArray(saved.rules) && saved.rules.every(isValidRuleData)) {
        const lineBreaks = saved.lineBreaks !== undefined && isValidLineBreaksData(saved.lineBreaks)
          ? makeLineBreaks(saved.lineBreaks)
          : makeLineBreaks();
        return { text: saved.text, rules: saved.rules.map(makeRule), lineBreaks, ui: normalizedUi(saved.ui) };
      }
    } catch (_) { /* A damaged saved state should not prevent the page opening. */ }
    sharedMessage = 'The previous workspace could not be read.';
    return fallback;
  }
  let state = getInitialState();

  function encodePayload(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function decodePayload(encoded) {
    if (!/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length > 1000000) throw new Error('Invalid link');
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4);
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }
  function encodedSettings() {
    const rules = serializedRules();
    if (rules.length > 500) throw new Error('This setup has too many filters for a shareable URL.');
    const payload = { version: 1, rules };
    if (!isDefaultLineBreaks(state.lineBreaks)) payload.lineBreaks = serializedLineBreaks();
    const encoded = encodePayload(payload);
    if (encoded.length > 1000000) throw new Error('This setup is too large for a shareable URL.');
    return encoded;
  }
  function importSharedSettings() {
    const params = new URLSearchParams(location.search);
    if (!params.has(SHARE_PARAM)) { urlLinked = false; return false; }
    try {
      const payload = decodePayload(params.get(SHARE_PARAM) || '');
      if (!payload || payload.version !== 1 || !Array.isArray(payload.rules) || payload.rules.length > 500 || !payload.rules.every(isValidRuleData)) throw new Error('Invalid settings');
      if (payload.lineBreaks !== undefined && !isValidLineBreaksData(payload.lineBreaks)) throw new Error('Invalid line breaks');
      state.rules = payload.rules.map(makeRule);
      state.lineBreaks = payload.lineBreaks !== undefined ? makeLineBreaks(payload.lineBreaks) : makeLineBreaks();
      if (state.lineBreaks.mode !== 'off') state.ui.lineBreaksOpen = true;
      urlLinked = true;
      sharedMessage = 'Shared filters loaded. Your original text was not changed.';
      return true;
    } catch (_) {
      urlLinked = false;
      sharedMessage = 'That filter URL could not be read. Your saved workspace was left unchanged.';
      return false;
    }
  }
  importSharedSettings();

  function syncSettingsUrl() {
    if (!urlLinked) return;
    try {
      const url = new URL(location.href);
      url.searchParams.set(SHARE_PARAM, encodedSettings());
      history.replaceState(history.state, '', url.href);
    } catch (_) {
      urlLinked = false;
      // A stale query must not overwrite later edits on reload, if the browser allows its removal.
      try { const url = new URL(location.href); url.searchParams.delete(SHARE_PARAM); history.replaceState(history.state, '', url.href); } catch (_) { /* Embedded previews can block history changes. */ }
      toast('The address could not be updated. Create a new share URL for the latest settings.');
    }
  }
  function setSaveStatus(status, message, title) {
    els.saveStatus.dataset.state = status;
    els.saveLabel.textContent = message;
    els.saveStatus.title = title || 'Your text and filters are saved in this browser on this device.';
  }
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, text: state.text, rules: serializedRules(), lineBreaks: serializedLineBreaks(), ui: state.ui }));
      storageReadable = true;
      storageWarningShown = false;
      setSaveStatus('saved', 'Saved');
    } catch (error) {
      storageReadable = false;
      const full = error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
      const message = full ? 'Browser storage is full. Your latest changes are not saved.' : 'Browser storage is unavailable. Your edits will be lost when this page closes.';
      setSaveStatus('error', 'Not saved', message);
      if (!storageWarningShown) { storageWarningShown = true; toast(message); }
    }
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    if (storageReadable) setSaveStatus('saving', 'Saving…');
    saveTimer = setTimeout(persist, 300);
  }

  function applyLayout() {
    const portrait = portraitMedia.matches;
    for (const [name, panel] of Object.entries(panels)) {
      panel.hidden = portrait ? state.ui.mobile !== name : !state.ui.desktop[name];
      panel.setAttribute('role', portrait ? 'tabpanel' : 'region');
      panel.setAttribute('aria-labelledby', portrait ? 'tab-' + name : name + '-title');
    }
    toggles.forEach(button => {
      const visible = state.ui.desktop[button.dataset.toggle];
      const label = button.dataset.toggle === 'filters' ? 'Filters' : button.dataset.toggle === 'before' ? 'Before' : 'After';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', (visible ? 'Hide ' : 'Show ') + label + ' view');
      button.title = (visible ? 'Hide ' : 'Show ') + label + ' view';
    });
    tabs.forEach(button => {
      const selected = state.ui.mobile === button.dataset.tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
  }
  toggles.forEach(button => button.addEventListener('click', () => {
    const name = button.dataset.toggle;
    if (name !== 'filters' && state.ui.desktop[name]) {
      const other = name === 'before' ? 'after' : 'before';
      if (!state.ui.desktop[other]) { toast('Keep at least one text view visible.'); return; }
    }
    state.ui.desktop[name] = !state.ui.desktop[name];
    applyLayout(); scheduleSave();
  }));
  function selectMobileView(name, focus) {
    state.ui.mobile = name;
    applyLayout(); scheduleSave();
    if (focus) $('#tab-' + name).focus();
  }
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => selectMobileView(button.dataset.tab, false));
    button.addEventListener('keydown', event => {
      let target = null;
      if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') target = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = tabs.length - 1;
      if (target !== null) { event.preventDefault(); selectMobileView(tabs[target].dataset.tab, true); }
    });
  });
  if (portraitMedia.addEventListener) portraitMedia.addEventListener('change', applyLayout);
  else if (portraitMedia.addListener) portraitMedia.addListener(applyLayout);

  // Run expressions in a worker so a pathological regex can be stopped without freezing the page.
  function transform(payload, onRule) {
    function regexParts(input, fieldFlags) {
      if (input.startsWith('/') && input.length > 1) {
        for (let i = input.length - 1; i > 0; i--) {
          if (input[i] !== '/') continue;
          let slashes = 0;
          for (let j = i - 1; j >= 0 && input[j] === '\\'; j--) slashes++;
          if (slashes % 2) continue;
          const inlineFlags = input.slice(i + 1);
          if (/^[dgimsuvy]*$/.test(inlineFlags)) {
            let combined = fieldFlags;
            for (const flag of inlineFlags) if (!combined.includes(flag)) combined += flag;
            return { pattern: input.slice(1, i), flags: combined };
          }
          break;
        }
      }
      return { pattern: input, flags: fieldFlags };
    }
    let value = payload.text;
    let totalMatches = 0;
    let applied = 0;
    const outcomes = [];
    for (const rule of payload.rules) {
      if (onRule) onRule(rule.id);
      if (!rule.enabled) { outcomes.push({ id: rule.id, state: 'off', count: 0 }); continue; }
      if (rule.find === '') { outcomes.push({ id: rule.id, state: 'empty', count: 0 }); continue; }
      try {
        let count = 0;
        if (rule.mode === 'regex') {
          const parts = regexParts(rule.find, rule.flags);
          const expression = new RegExp(parts.pattern, parts.flags);
          if (expression.global) {
            for (const match of value.matchAll(expression)) count++;
          } else {
            count = expression.test(value) ? 1 : 0;
            expression.lastIndex = 0;
          }
          if (count) value = value.replace(expression, rule.replace);
        } else {
          const escaped = rule.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const expression = new RegExp(escaped, rule.caseSensitive ? 'g' : 'gi');
          value = value.replace(expression, () => { count++; return rule.replace; });
        }
        totalMatches += count;
        applied++;
        outcomes.push({ id: rule.id, state: 'ok', count });
      } catch (error) {
        outcomes.push({ id: rule.id, state: 'error', count: 0, message: error && error.message ? error.message : 'Invalid expression' });
      }
    }
    const lb = payload.lineBreaks || { mode: 'off', removeWith: 'empty', pattern: '', flags: 'gm', position: 'after', breakType: 'single' };
    let lineBreaksOutcome = { state: 'off', count: 0 };
    if (lb.mode === 'remove') {
      if (onRule) onRule('__lineBreaks__');
      let count = 0;
      const expression = lb.removeWith === 'space' ? /(?:\r\n|\r|\n)+/g : /\r\n|\r|\n/g;
      const replacement = lb.removeWith === 'space' ? ' ' : '';
      value = value.replace(expression, () => { count++; return replacement; });
      totalMatches += count;
      applied++;
      lineBreaksOutcome = { state: 'ok', count };
    } else if (lb.mode === 'insert') {
      if (onRule) onRule('__lineBreaks__');
      if (lb.pattern === '') {
        lineBreaksOutcome = { state: 'empty', count: 0 };
      } else {
        try {
          const parts = regexParts(lb.pattern, lb.flags);
          const expression = new RegExp(parts.pattern, parts.flags);
          const nl = lb.breakType === 'double' ? '\n\n' : '\n';
          let count = 0;
          if (expression.global) {
            for (const match of value.matchAll(expression)) count++;
          } else {
            count = expression.test(value) ? 1 : 0;
            expression.lastIndex = 0;
          }
          if (count) {
            if (lb.position === 'before') value = value.replace(expression, match => nl + match);
            else if (lb.position === 'replace') value = value.replace(expression, () => nl);
            else value = value.replace(expression, match => match + nl);
          }
          totalMatches += count;
          applied++;
          lineBreaksOutcome = { state: 'ok', count };
        } catch (error) {
          lineBreaksOutcome = { state: 'error', count: 0, message: error && error.message ? error.message : 'Invalid expression' };
        }
      }
    }
    return { text: value, outcomes, lineBreaksOutcome, totalMatches, applied };
  }

  function characterCount(text) { let count = 0; for (const character of text) count++; return count; }
  function charactersLabel(text) { const count = characterCount(text); return new Intl.NumberFormat().format(count) + (count === 1 ? ' character' : ' characters'); }
  function matchesLabel(count) { return new Intl.NumberFormat().format(count) + (count === 1 ? ' match' : ' matches'); }

  // Render each non-empty line as a clean <p><span>...</span></p> block for workspace After and Reader.
  function renderParagraphText(target, text) {
    if (!text) { target.replaceChildren(); return; }
    const fragment = document.createDocumentFragment();
    const lines = text.split(/\r\n|\r|\n/);
    const maxParagraphs = 10000;
    let paragraphCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const paragraph = document.createElement('p');
      const span = document.createElement('span');
      if (paragraphCount >= maxParagraphs - 1) {
        span.textContent = lines.slice(i).filter(item => item.trim()).join('\n');
        paragraph.append(span);
        fragment.append(paragraph);
        break;
      }
      span.textContent = line;
      paragraph.append(span);
      fragment.append(paragraph);
      paragraphCount++;
    }
    target.replaceChildren(fragment);
  }
  function updateBefore() {
    els.beforeCount.textContent = charactersLabel(state.text);
    els.clearText.disabled = state.text.length === 0;
    if (els.copyBefore) els.copyBefore.disabled = state.text.length === 0;
  }
  function updateReplaceHint(card, value) {
    const hint = card.querySelector('.replacement-hint');
    if (value === '') hint.textContent = 'Empty removes';
    else if (/^ +$/.test(value)) hint.textContent = value.length + (value.length === 1 ? ' space' : ' spaces');
    else if (value.includes('\n')) hint.textContent = 'Contains a newline';
    else if (value === '\t') hint.textContent = '1 tab';
    else hint.textContent = '';
  }
  function updateClearFiltersButton() {
    els.clearFilters.disabled = state.rules.length === 0 && isDefaultLineBreaks(state.lineBreaks);
  }
  function renderLineBreaks() {
    const lb = state.lineBreaks;
    const open = !!state.ui.lineBreaksOpen;
    els.lineBreaksToggle.setAttribute('aria-expanded', String(open));
    els.lineBreaksBody.hidden = !open;
    els.lineBreaksCard.dataset.active = String(lb.mode !== 'off');
    els.lbRemoveOptions.hidden = lb.mode !== 'remove';
    els.lbInsertOptions.hidden = lb.mode !== 'insert';
    els.lineBreaksCard.querySelectorAll('[data-lb-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lbMode === lb.mode)));
    els.lineBreaksCard.querySelectorAll('[data-lb-remove]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lbRemove === lb.removeWith)));
    els.lineBreaksCard.querySelectorAll('[data-lb-position]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lbPosition === lb.position)));
    els.lineBreaksCard.querySelectorAll('[data-lb-break]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lbBreak === lb.breakType)));
    if (els.lbPattern.value !== lb.pattern) els.lbPattern.value = lb.pattern;
    if (els.lbFlags.value !== lb.flags) els.lbFlags.value = lb.flags;
    if (lb.mode === 'off') {
      els.lineBreaksCard.classList.remove('has-error');
      els.lineBreaksStatus.textContent = 'Off';
      els.lbResult.textContent = 'Off';
      els.lbError.hidden = true;
      els.lbError.textContent = '';
    }
    updateClearFiltersButton();
  }
  function setLineBreaksResult(outcome) {
    const lb = state.lineBreaks;
    const isError = !!outcome && outcome.state === 'error';
    els.lineBreaksCard.classList.toggle('has-error', isError);
    if (!outcome || lb.mode === 'off' || outcome.state === 'off') {
      els.lbResult.textContent = 'Off';
      els.lineBreaksStatus.textContent = 'Off';
      els.lbError.hidden = true;
      els.lbError.textContent = '';
      return;
    }
    if (outcome.state === 'empty') {
      els.lbResult.textContent = 'Add a regex pattern';
      els.lineBreaksStatus.textContent = 'Insert · Needs regex';
    } else if (outcome.state === 'error') {
      els.lbResult.textContent = 'Skipped';
      els.lineBreaksStatus.textContent = 'Insert · Error';
    } else {
      const label = matchesLabel(outcome.count);
      els.lbResult.textContent = label;
      els.lineBreaksStatus.textContent = (lb.mode === 'remove' ? 'Remove · ' : 'Insert · ') + label;
    }
    els.lbError.hidden = !isError;
    els.lbError.textContent = isError ? outcome.message : '';
  }
  function ruleAccessibleLabel(rule, index) {
    const name = rule.name.trim();
    return 'Filter ' + (index + 1) + (name ? ': ' + name : '');
  }
  function renderRules() {
    els.rules.replaceChildren();
    els.filterCount.textContent = String(state.rules.length).padStart(2, '0');
    updateClearFiltersButton();
    if (!state.rules.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-rules';
      const strong = document.createElement('strong');
      strong.textContent = 'No filters';
      empty.append(strong, document.createTextNode('Add a filter to find or replace text.'));
      els.rules.append(empty);
      return;
    }
    state.rules.forEach((rule, index) => {
      const card = els.template.content.firstElementChild.cloneNode(true);
      card.dataset.ruleId = rule.id;
      card.classList.toggle('is-disabled', !rule.enabled);
      card.querySelector('.rule-number').textContent = String(index + 1).padStart(2, '0');
      card.setAttribute('aria-label', ruleAccessibleLabel(rule, index));
      const nameInput = card.querySelector('[data-field="name"]');
      const find = card.querySelector('[data-field="find"]');
      const replace = card.querySelector('[data-field="replace"]');
      const flags = card.querySelector('[data-field="flags"]');
      const enabled = card.querySelector('[data-field="enabled"]');
      const caseSensitive = card.querySelector('[data-field="caseSensitive"]');
      nameInput.value = rule.name;
      nameInput.setAttribute('aria-label', 'Name for filter ' + (index + 1));
      find.value = rule.find;
      replace.value = rule.replace;
      flags.value = rule.flags;
      enabled.checked = rule.enabled;
      enabled.setAttribute('aria-label', 'Enable filter ' + (index + 1));
      caseSensitive.checked = rule.caseSensitive;
      find.placeholder = rule.mode === 'regex' ? 'e.g. \\s+' : 'Text to find';
      find.setAttribute('aria-label', 'Find in filter ' + (index + 1));
      replace.setAttribute('aria-label', 'Replace with in filter ' + (index + 1));
      flags.setAttribute('aria-label', 'Regex flags for filter ' + (index + 1));
      card.querySelector('.switch-text').textContent = rule.enabled ? 'On' : 'Off';
      card.querySelector('.flags-field').hidden = rule.mode !== 'regex';
      card.querySelector('.case-check').hidden = rule.mode !== 'text';
      card.querySelector('.regex-hint').hidden = rule.mode !== 'regex';
      card.querySelector('.mode-switch').setAttribute('aria-label', 'Find mode for filter ' + (index + 1));
      card.querySelectorAll('[data-action="mode"]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === rule.mode)));
      const up = card.querySelector('[data-action="up"]');
      const down = card.querySelector('[data-action="down"]');
      const remove = card.querySelector('[data-action="delete"]');
      up.disabled = index === 0;
      down.disabled = index === state.rules.length - 1;
      up.setAttribute('aria-label', 'Move filter ' + (index + 1) + ' up');
      down.setAttribute('aria-label', 'Move filter ' + (index + 1) + ' down');
      remove.setAttribute('aria-label', 'Delete filter ' + (index + 1));
      updateReplaceHint(card, rule.replace);
      els.rules.append(card);
    });
  }
  function setRuleResults(outcomes) {
    const byId = new Map(outcomes.map(outcome => [outcome.id, outcome]));
    els.rules.querySelectorAll('.rule').forEach(card => {
      const outcome = byId.get(card.dataset.ruleId);
      const result = card.querySelector('.rule-result');
      const error = card.querySelector('.rule-error');
      card.classList.toggle('has-error', !!outcome && outcome.state === 'error');
      if (!outcome) { result.textContent = '—'; error.hidden = true; return; }
      if (outcome.state === 'off') result.textContent = 'Off';
      else if (outcome.state === 'empty') result.textContent = 'Add a find value';
      else if (outcome.state === 'error') result.textContent = 'Skipped';
      else result.textContent = matchesLabel(outcome.count);
      error.hidden = outcome.state !== 'error';
      error.textContent = outcome.state === 'error' ? outcome.message : '';
    });
  }
  function cancelProcessing() {
    clearTimeout(processTimer);
    clearTimeout(processTimeout);
    if (activeWorker) { activeWorker.terminate(); activeWorker = null; }
  }
  function setCopyButtonsDisabled(disabled) {
    els.copyOutput.disabled = disabled;
    if (els.copyOutputBefore) els.copyOutputBefore.disabled = disabled;
  }
  function setReaderButtonsDisabled(disabled) {
    els.prepareReader.disabled = disabled;
    if (els.prepareReaderBefore) els.prepareReaderBefore.disabled = disabled;
  }
  function showProcessing() {
    resultReady = false;
    setCopyButtonsDisabled(true);
    setReaderButtonsDisabled(true);
    els.after.setAttribute('aria-busy', 'true');
    els.liveBadge.dataset.state = 'working';
    els.liveBadge.textContent = 'Updating';
    els.resultSummary.textContent = 'Updating result…';
  }
  function applyResult(result, version) {
    if (version !== processVersion) return;
    clearTimeout(processTimeout);
    if (activeWorker) { activeWorker.terminate(); activeWorker = null; }
    resultText = result.text;
    resultReady = true;
    renderParagraphText(els.after, resultText);
    els.after.dataset.placeholder = state.text ? 'Nothing left after filtering.' : 'Enter text in Before to see the result here.';
    els.after.setAttribute('aria-busy', 'false');
    els.afterCount.textContent = charactersLabel(resultText);
    const lbError = result.lineBreaksOutcome && result.lineBreaksOutcome.state === 'error' ? 1 : 0;
    const errors = result.outcomes.filter(outcome => outcome.state === 'error').length + lbError;
    els.liveBadge.dataset.state = errors ? 'error' : 'live';
    els.liveBadge.textContent = errors ? errors + ' skipped' : 'Live';
    const replacements = new Intl.NumberFormat().format(result.totalMatches) + (result.totalMatches === 1 ? ' replacement' : ' replacements');
    els.resultSummary.textContent = errors ? replacements + ' · ' + errors + (errors === 1 ? ' filter skipped' : ' filters skipped') : (result.applied ? replacements : 'No active filters');
    setCopyButtonsDisabled(false);
    setReaderButtonsDisabled(!resultText.trim());
    setRuleResults(result.outcomes);
    setLineBreaksResult(result.lineBreaksOutcome);
  }
  function failProcessing(message, version, ruleId) {
    if (version !== processVersion) return;
    cancelProcessing();
    resultReady = false;
    resultText = '';
    els.after.textContent = '';
    els.after.dataset.placeholder = message;
    els.after.setAttribute('aria-busy', 'false');
    els.afterCount.textContent = '—';
    els.resultSummary.textContent = 'Could not finish filtering';
    els.liveBadge.dataset.state = 'error';
    els.liveBadge.textContent = 'Needs attention';
    setCopyButtonsDisabled(true);
    setReaderButtonsDisabled(true);
    if (ruleId === '__lineBreaks__') {
      state.ui.lineBreaksOpen = true;
      renderLineBreaks();
      setLineBreaksResult({ state: 'error', message, count: 0 });
    } else if (ruleId) {
      setRuleResults([{ id: ruleId, state: 'error', message, count: 0 }]);
    }
  }
  function fallbackTransform(payload, version) {
    if (version !== processVersion) return;
    const hasRegex = payload.rules.some(rule => rule.enabled && rule.mode === 'regex' && rule.find) ||
      (payload.lineBreaks && payload.lineBreaks.mode === 'insert' && payload.lineBreaks.pattern);
    if (!workerFallbackNotified && hasRegex) {
      workerFallbackNotified = true;
      toast('Background processing is unavailable. Complex regular expressions may slow the page.');
    }
    setTimeout(() => {
      if (version !== processVersion) return;
      try { applyResult(transform(payload), version); }
      catch (_) { failProcessing('Could not process this text. Try a simpler filter.', version); }
    }, 0);
  }
  try {
    if (typeof Worker !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const source = 'const transform = ' + transform.toString() + '; self.onmessage = function(e) { try { const result = transform(e.data, function(id) { self.postMessage({type: "progress", id: id}); }); self.postMessage({type: "result", result: result}); } catch (error) { self.postMessage({type: "error"}); } };';
      workerUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    }
  } catch (_) { workerUrl = null; }
  function runTransform(version) {
    if (version !== processVersion) return;
    const payload = { text: state.text, rules: state.rules.map(rule => ({ ...rule })), lineBreaks: { ...state.lineBreaks } };
    if (!workerUrl) { fallbackTransform(payload, version); return; }
    let currentRuleId = null;
    try {
      const worker = new Worker(workerUrl);
      activeWorker = worker;
      worker.onmessage = event => {
        if (version !== processVersion || worker !== activeWorker) return;
        if (event.data.type === 'progress') currentRuleId = event.data.id;
        else if (event.data.type === 'result') applyResult(event.data.result, version);
        else failProcessing('Could not process this text. Try a simpler filter.', version, currentRuleId);
      };
      worker.onerror = event => {
        event.preventDefault();
        if (version !== processVersion || worker !== activeWorker) return;
        worker.terminate(); activeWorker = null; clearTimeout(processTimeout);
        workerUrl = null;
        fallbackTransform(payload, version);
      };
      processTimeout = setTimeout(() => failProcessing('This filter took too long. Try a simpler expression or shorter text.', version, currentRuleId), 5000);
      worker.postMessage(payload);
    } catch (_) {
      if (activeWorker) { activeWorker.terminate(); activeWorker = null; }
      workerUrl = null;
      fallbackTransform(payload, version);
    }
  }
  function queueTransform() {
    cancelProcessing();
    const version = ++processVersion;
    showProcessing();
    processTimer = setTimeout(() => runTransform(version), 100);
  }
  function changedRules() { syncSettingsUrl(); scheduleSave(); queueTransform(); }
  function changedText() { scheduleSave(); queueTransform(); }

  function toast(message, actionText, callback) {
    clearTimeout(toastTimer);
    els.toastMessage.textContent = message;
    toastCallback = callback || null;
    els.toastAction.hidden = !actionText;
    els.toastAction.textContent = actionText || '';
    els.toast.classList.add('visible');
    toastTimer = setTimeout(() => { els.toast.classList.remove('visible'); toastCallback = null; }, actionText || message.length > 80 ? 7000 : 4000);
  }
  els.toastAction.addEventListener('click', () => {
    const callback = toastCallback;
    toastCallback = null;
    clearTimeout(toastTimer);
    els.toast.classList.remove('visible');
    if (callback) callback();
  });
  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* Fall back to selection. */ }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    (els.shareDialog.open ? els.shareDialog : document.body).append(helper);
    helper.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) { /* Clipboard may be blocked. */ }
    helper.remove();
    return copied;
  }
  function selectOutput() {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(els.after);
    selection.removeAllRanges();
    selection.addRange(range);
    els.after.focus();
  }
  els.before.addEventListener('input', () => { state.text = els.before.value; updateBefore(); changedText(); });
  if (els.pasteText) {
    els.pasteText.addEventListener('click', async () => {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        els.before.focus();
        toast('Clipboard paste is unavailable here. Press Ctrl+V or ⌘+V to paste.');
        return;
      }
      try {
        const pasted = await navigator.clipboard.readText();
        if (!pasted) { toast('Clipboard is empty.'); return; }
        const previous = state.text;
        state.text = pasted;
        els.before.value = pasted;
        updateBefore();
        changedText();
        if (previous && previous !== pasted) {
          toast('Text pasted.', 'Undo', () => {
            state.text = previous;
            els.before.value = previous;
            updateBefore();
            changedText();
            els.before.focus();
          });
        } else {
          toast('Text pasted.');
        }
      } catch (_) {
        els.before.focus();
        toast('Allow clipboard access, or press Ctrl+V / ⌘+V to paste.');
      }
    });
  }
  els.clearText.addEventListener('click', () => {
    if (!state.text) return;
    const previous = state.text;
    state.text = ''; els.before.value = ''; updateBefore(); changedText(); els.before.focus();
    toast('Original text cleared.', 'Undo', () => {
      if (state.text !== '') { toast('Undo is unavailable after adding new text.'); return; }
      state.text = previous; els.before.value = previous; updateBefore(); changedText(); els.before.focus();
    });
  });
  if (els.copyBefore) {
    els.copyBefore.addEventListener('click', async () => {
      if (!state.text) return;
      if (await copyText(state.text)) toast('Original text copied.');
      else { els.before.focus(); els.before.select(); toast('Text selected. Press Ctrl+C or ⌘+C to copy.'); }
    });
  }
  async function copyFilteredOutput() {
    if (!resultReady) return;
    if (await copyText(resultText)) toast('Filtered text copied.');
    else { selectOutput(); toast('Text selected. Press Ctrl+C or ⌘+C to copy.'); }
  }
  els.copyOutput.addEventListener('click', copyFilteredOutput);
  if (els.copyOutputBefore) els.copyOutputBefore.addEventListener('click', copyFilteredOutput);
  function openReader() {
    if (!resultReady || !resultText.trim()) return;
    const ticket = (globalThis.crypto && typeof crypto.randomUUID === 'function')
      ? crypto.randomUUID()
      : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    try {
      // A new same-origin tab receives a copy of the opener's session storage. The
      // ticket contains no text, and the filter-sharing parameter is removed.
      sessionStorage.setItem(READER_STORAGE_KEY, JSON.stringify({ version: 1, ticket, text: resultText }));
    } catch (_) {
      selectOutput();
      toast(location.protocol === 'file:'
        ? 'Reader needs browser storage. For Edge, also serve this file from localhost or HTTPS.'
        : 'Reader could not prepare this text. In Edge, right-click the selection and choose Open selection in Reading mode.');
      return;
    }
    const clearTicket = () => {
      try {
        const current = JSON.parse(sessionStorage.getItem(READER_STORAGE_KEY) || 'null');
        if (current && current.ticket === ticket) sessionStorage.removeItem(READER_STORAGE_KEY);
      } catch (_) { /* Storage may become unavailable. */ }
    };
    const url = new URL(location.href);
    url.searchParams.delete(SHARE_PARAM);
    url.searchParams.set(READER_PARAM, ticket);
    url.hash = '';
    let opened = null;
    try { opened = window.open(url.href, '_blank'); } catch (_) { /* Pop-ups can be blocked. */ }
    if (!opened) {
      clearTicket();
      selectOutput();
      toast(location.protocol === 'file:'
        ? 'Allow pop-ups for Reader. Edge may also need this file served from localhost or HTTPS.'
        : 'Allow pop-ups for Reader. In Edge, right-click the selected text and choose Open selection in Reading mode.');
      return;
    }
    setTimeout(clearTicket, 10000);
  }
  els.prepareReader.addEventListener('click', openReader);
  if (els.prepareReaderBefore) els.prepareReaderBefore.addEventListener('click', openReader);
  els.addRule.addEventListener('click', () => {
    const rule = makeRule();
    state.rules.push(rule); renderRules(); changedRules();
    const card = els.rules.querySelector('[data-rule-id="' + rule.id + '"]');
    if (card) { card.scrollIntoView({ block: 'nearest' }); card.querySelector('[data-field="find"]').focus({ preventScroll: true }); }
  });
  els.clearFilters.addEventListener('click', () => {
    if (!state.rules.length && isDefaultLineBreaks(state.lineBreaks)) return;
    const previousRules = state.rules.slice();
    const previousLineBreaks = { ...state.lineBreaks };
    state.rules = [];
    state.lineBreaks = makeLineBreaks();
    renderRules(); renderLineBreaks(); changedRules(); els.addRule.focus();
    toast('All filters cleared.', 'Undo', () => {
      state.rules = previousRules.concat(state.rules);
      state.lineBreaks = makeLineBreaks(previousLineBreaks);
      renderRules(); renderLineBreaks(); changedRules();
    });
  });
  els.lineBreaksToggle.addEventListener('click', () => {
    state.ui.lineBreaksOpen = !state.ui.lineBreaksOpen;
    renderLineBreaks();
    scheduleSave();
  });
  els.lineBreaksCard.addEventListener('click', event => {
    const modeButton = event.target.closest('button[data-lb-mode]');
    if (modeButton) {
      const nextMode = modeButton.dataset.lbMode;
      if (state.lineBreaks.mode === nextMode) return;
      state.lineBreaks.mode = nextMode;
      renderLineBreaks(); changedRules();
      if (nextMode === 'insert' && state.lineBreaks.pattern === '') els.lbPattern.focus();
      return;
    }
    const removeButton = event.target.closest('button[data-lb-remove]');
    if (removeButton) {
      const nextRemove = removeButton.dataset.lbRemove;
      if (state.lineBreaks.removeWith === nextRemove) return;
      state.lineBreaks.removeWith = nextRemove;
      renderLineBreaks(); changedRules();
      return;
    }
    const posButton = event.target.closest('button[data-lb-position]');
    if (posButton) {
      const nextPos = posButton.dataset.lbPosition;
      if (state.lineBreaks.position === nextPos) return;
      state.lineBreaks.position = nextPos;
      renderLineBreaks(); changedRules();
      return;
    }
    const breakButton = event.target.closest('button[data-lb-break]');
    if (breakButton) {
      const nextBreak = breakButton.dataset.lbBreak;
      if (state.lineBreaks.breakType === nextBreak) return;
      state.lineBreaks.breakType = nextBreak;
      renderLineBreaks(); changedRules();
    }
  });
  els.lbPattern.addEventListener('input', () => {
    state.lineBreaks.pattern = els.lbPattern.value;
    updateClearFiltersButton();
    changedRules();
  });
  els.lbFlags.addEventListener('input', () => {
    state.lineBreaks.flags = els.lbFlags.value;
    updateClearFiltersButton();
    changedRules();
  });
  els.rules.addEventListener('input', event => {
    const target = event.target;
    if (!target.matches('[data-field="name"], [data-field="find"], [data-field="replace"], [data-field="flags"]')) return;
    const card = target.closest('.rule');
    const index = state.rules.findIndex(item => item.id === card.dataset.ruleId);
    if (index < 0) return;
    const rule = state.rules[index];
    rule[target.dataset.field] = target.value;
    if (target.dataset.field === 'name') {
      card.setAttribute('aria-label', ruleAccessibleLabel(rule, index));
      syncSettingsUrl();
      scheduleSave();
      return;
    }
    if (target.dataset.field === 'replace') updateReplaceHint(card, target.value);
    changedRules();
  });
  els.rules.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-field="name"]')) {
      event.preventDefault();
      event.target.blur();
    }
  });
  els.rules.addEventListener('change', event => {
    const target = event.target;
    if (!target.matches('[data-field="enabled"], [data-field="caseSensitive"]')) return;
    const card = target.closest('.rule');
    const rule = state.rules.find(item => item.id === card.dataset.ruleId);
    if (!rule) return;
    rule[target.dataset.field] = target.checked;
    if (target.dataset.field === 'enabled') {
      card.classList.toggle('is-disabled', !rule.enabled);
      card.querySelector('.switch-text').textContent = rule.enabled ? 'On' : 'Off';
    }
    changedRules();
  });
  els.rules.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const card = button.closest('.rule');
    const index = state.rules.findIndex(item => item.id === card.dataset.ruleId);
    if (index < 0) return;
    const rule = state.rules[index];
    const action = button.dataset.action;
    if (action === 'mode') {
      if (rule.mode === button.dataset.mode) return;
      rule.mode = button.dataset.mode;
      renderRules(); changedRules();
      const updated = els.rules.querySelector('[data-rule-id="' + rule.id + '"]');
      if (updated) updated.querySelector('[data-action="mode"][data-mode="' + rule.mode + '"]').focus();
    } else if (action === 'delete') {
      state.rules.splice(index, 1); renderRules(); changedRules();
      const next = state.rules[Math.min(index, state.rules.length - 1)];
      if (next) els.rules.querySelector('[data-rule-id="' + next.id + '"] [data-field="find"]').focus();
      else els.addRule.focus();
      toast('Filter removed.', 'Undo', () => { state.rules.splice(Math.min(index, state.rules.length), 0, rule); renderRules(); changedRules(); });
    } else if (action === 'up' || action === 'down') {
      const targetIndex = index + (action === 'up' ? -1 : 1);
      if (targetIndex < 0 || targetIndex >= state.rules.length) return;
      [state.rules[index], state.rules[targetIndex]] = [state.rules[targetIndex], state.rules[index]];
      renderRules(); changedRules();
      const updated = els.rules.querySelector('[data-rule-id="' + rule.id + '"]');
      const focusTarget = updated && updated.querySelector('[data-action="' + action + '"]:not(:disabled)');
      if (focusTarget) focusTarget.focus(); else if (updated) updated.querySelector('[data-field="find"]').focus();
    }
  });

  function makeShareUrl() {
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set(SHARE_PARAM, encodedSettings());
    url.hash = '';
    return url;
  }
  els.shareButton.addEventListener('click', () => {
    try {
      const url = makeShareUrl();
      // Also put the shareable settings in this page's address bar. Subsequent rule edits keep it current.
      try { history.replaceState(history.state, '', url.href); urlLinked = true; } catch (_) { /* The copyable URL still works outside restricted previews. */ }
      els.shareLink.value = url.href;
      els.shareFeedback.hidden = true;
      els.shareFeedback.textContent = '';
      const warnings = [];
      if (url.protocol === 'file:') warnings.push('File links work only on this device. Host this page online to share with other people.');
      else if (url.protocol !== 'https:' && url.protocol !== 'http:') warnings.push('This preview does not have a shareable web address. Host the page online to share it.');
      else if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) warnings.push('A localhost link works only on this device. Host the page at an address the recipient can access.');
      if (url.href.length > 4000) warnings.push('This URL is long; some servers or apps may reject or truncate it.');
      els.shareWarning.textContent = warnings.join(' ');
      els.shareWarning.hidden = !warnings.length;
      if (typeof els.shareDialog.showModal === 'function') els.shareDialog.showModal();
      else els.shareDialog.setAttribute('open', '');
      els.shareLink.focus(); els.shareLink.select();
    } catch (error) { toast(error && error.message ? error.message : 'Could not create a share URL.'); }
  });
  function closeShare() {
    if (typeof els.shareDialog.close === 'function' && els.shareDialog.open) els.shareDialog.close();
    else els.shareDialog.removeAttribute('open');
    els.shareButton.focus();
  }
  els.shareClose.addEventListener('click', closeShare);
  els.shareDone.addEventListener('click', closeShare);
  els.shareDialog.addEventListener('click', event => { if (event.target === els.shareDialog) closeShare(); });
  els.shareLink.addEventListener('click', () => els.shareLink.select());
  els.copyLink.addEventListener('click', async () => {
    const copied = await copyText(els.shareLink.value);
    els.shareFeedback.textContent = copied ? 'Link copied to clipboard.' : 'Link selected. Press Ctrl+C or ⌘+C to copy.';
    els.shareFeedback.hidden = false;
    if (!copied) { els.shareLink.focus(); els.shareLink.select(); }
  });
  function hasMatchingRule(preset) {
    return state.rules.some(rule =>
      rule.mode === preset.mode && rule.find === preset.find && rule.replace === preset.replace && rule.flags === preset.flags
    );
  }
  function updatePresetsSelectionUi() {
    const checkboxes = [...els.presetsList.querySelectorAll('input[type="checkbox"]')];
    let selected = 0;
    let existingCount = 0;
    const selectedDuplicates = [];
    checkboxes.forEach(input => {
      const card = input.closest('.preset-item');
      const exists = !!(card && card.dataset.exists === 'true');
      if (exists) existingCount++;
      if (input.checked) {
        selected++;
        if (exists) selectedDuplicates.push(card.dataset.presetName || 'This preset');
      }
      if (card) card.classList.toggle('is-selected', input.checked);
    });
    const allSelected = checkboxes.length > 0 && selected === checkboxes.length;
    els.presetsToggleAll.textContent = allSelected ? 'Clear selection' : 'Select all';
    els.presetsImport.disabled = selected === 0;
    els.presetsImport.textContent = selected ? 'Import selected (' + selected + ')' : 'Import selected';
    if (selectedDuplicates.length === 1) {
      els.presetsWarning.textContent = 'Warning: "' + selectedDuplicates[0] + '" already exists in your filter list. Importing will add a duplicate.';
      els.presetsWarning.hidden = false;
    } else if (selectedDuplicates.length > 1) {
      els.presetsWarning.textContent = 'Warning: ' + selectedDuplicates.length + ' selected presets already exist in your filter list. Importing will add duplicates.';
      els.presetsWarning.hidden = false;
    } else if (existingCount === 1) {
      els.presetsWarning.textContent = 'Warning: 1 preset already exists in your filter list.';
      els.presetsWarning.hidden = false;
    } else if (existingCount > 1) {
      els.presetsWarning.textContent = 'Warning: ' + existingCount + ' presets already exist in your filter list.';
      els.presetsWarning.hidden = false;
    } else {
      els.presetsWarning.textContent = '';
      els.presetsWarning.hidden = true;
    }
  }
  function renderPresetsDialog() {
    els.presetsList.replaceChildren();
    REGEX_PRESETS.forEach(preset => {
      const added = hasMatchingRule(preset);
      const item = document.createElement('label');
      item.className = 'preset-item' + (added ? ' is-duplicate' : '');
      item.dataset.exists = String(added);
      item.dataset.presetName = preset.name;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = preset.id;
      checkbox.checked = false;
      const content = document.createElement('span');
      content.className = 'preset-content';
      const head = document.createElement('span');
      head.className = 'preset-head';
      const title = document.createElement('span');
      title.className = 'preset-name';
      title.textContent = preset.name;
      head.append(title);
      if (added) {
        const badge = document.createElement('span');
        badge.className = 'preset-badge';
        badge.textContent = 'Already exists';
        head.append(badge);
      }
      const desc = document.createElement('p');
      desc.className = 'preset-desc';
      desc.textContent = preset.description;
      const meta = document.createElement('span');
      meta.className = 'preset-meta';
      const code = document.createElement('code');
      code.className = 'preset-code';
      code.textContent = preset.find;
      code.title = preset.find;
      const flags = document.createElement('span');
      flags.className = 'preset-flags';
      flags.textContent = preset.flags;
      meta.append(code, flags);
      content.append(head, desc, meta);
      item.append(checkbox, content);
      els.presetsList.append(item);
    });
    updatePresetsSelectionUi();
  }
  function closePresets() {
    if (typeof els.presetsDialog.close === 'function' && els.presetsDialog.open) els.presetsDialog.close();
    else els.presetsDialog.removeAttribute('open');
    els.openPresets.focus();
  }
  els.openPresets.addEventListener('click', () => {
    renderPresetsDialog();
    if (typeof els.presetsDialog.showModal === 'function') els.presetsDialog.showModal();
    else els.presetsDialog.setAttribute('open', '');
    const focusTarget = els.presetsImport.disabled ? els.presetsClose : els.presetsImport;
    focusTarget.focus();
  });
  els.presetsClose.addEventListener('click', closePresets);
  els.presetsCancel.addEventListener('click', closePresets);
  els.presetsDialog.addEventListener('click', event => { if (event.target === els.presetsDialog) closePresets(); });
  els.presetsList.addEventListener('change', updatePresetsSelectionUi);
  els.presetsToggleAll.addEventListener('click', () => {
    const checkboxes = [...els.presetsList.querySelectorAll('input[type="checkbox"]')];
    const shouldCheck = checkboxes.some(input => !input.checked);
    checkboxes.forEach(input => { input.checked = shouldCheck; });
    updatePresetsSelectionUi();
  });
  els.presetsImport.addEventListener('click', () => {
    const chosenIds = new Set([...els.presetsList.querySelectorAll('input[type="checkbox"]:checked')].map(input => input.value));
    const chosen = REGEX_PRESETS.filter(preset => chosenIds.has(preset.id));
    if (!chosen.length) return;
    const previousRules = state.rules.slice();
    const isSingleBlankStarter = state.rules.length === 1 && !state.rules[0].name && !state.rules[0].find && !state.rules[0].replace;
    const imported = chosen.map(preset => makeRule({
      name: preset.name,
      find: preset.find,
      replace: preset.replace,
      mode: preset.mode,
      flags: preset.flags,
      enabled: true,
      caseSensitive: true
    }));
    state.rules = isSingleBlankStarter ? imported : state.rules.concat(imported);
    closePresets();
    renderRules();
    changedRules();
    const firstCard = els.rules.querySelector('[data-rule-id="' + imported[0].id + '"]');
    if (firstCard) firstCard.scrollIntoView({ block: 'nearest' });
    const label = imported.length === 1 ? 'Imported 1 preset.' : 'Imported ' + imported.length + ' presets.';
    toast(label, 'Undo', () => {
      state.rules = previousRules;
      renderRules();
      changedRules();
    });
  });
  window.addEventListener('popstate', () => {
    const imported = importSharedSettings();
    if (imported) { renderRules(); renderLineBreaks(); scheduleSave(); queueTransform(); }
    if (sharedMessage && new URLSearchParams(location.search).has(SHARE_PARAM)) toast(sharedMessage);
  });
  window.addEventListener('pagehide', () => { if (saveTimer) persist(); cancelProcessing(); });
  window.addEventListener('pageshow', event => { if (event.persisted) queueTransform(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) persist(); });

  els.before.value = state.text;
  updateBefore();
  renderRules();
  renderLineBreaks();
  applyLayout();
  if (sharedMessage) toast(sharedMessage);
  scheduleSave();
  queueTransform();
})();
