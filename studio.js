(() => {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const english = new URLSearchParams(location.search).get('lang') === 'en';
  const t = (zh, en) => (english ? en : zh);
  if (english) {
    root.lang = 'en';
    $('mustache').title = 'Banana mustache';
    $('megaphone').title = 'Banana megaphone';
    for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
    for (const el of document.querySelectorAll('[data-label-en]')) {
      el.setAttribute('aria-label', el.dataset.labelEn);
      if (el.title) el.title = el.dataset.labelEn;
    }
  }
  const copyLabel = $('copy').textContent;
  const hero = $('star'),
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gallery = [...$('uses').querySelectorAll('monkee-character')];
  const actors = [hero, ...gallery, $('sample').firstElementChild];
  const themes = [
    ['#42d9bc', t('薄荷绿', 'Mint green')],
    ['#ffd358', t('香蕉黄', 'Banana yellow')],
    ['#af83ff', t('葡萄紫', 'Grape purple')],
    ['#ff7295', t('桃子粉', 'Peach pink')],
    ['#6ba7ff', t('晴空蓝', 'Sky blue')],
  ];
  const hats = [
    ['none', t('不戴帽子', 'No hat')],
    ['cap', t('鸭舌帽', 'Cap')],
    ['beret', t('贝雷帽', 'Beret')],
    ['beanie', t('针织帽', 'Beanie')],
    ['bucket', t('渔夫帽', 'Bucket hat')],
  ];
  const modes = {
    stage: {
      idle: t('自在', 'Idle'),
      listening: t('倾听', 'Listen'),
      thinking: t('思考', 'Think'),
      speaking: t('说话', 'Talk'),
      working: t('忙碌', 'Work'),
      success: t('开心', 'Happy'),
      error: t('沮丧', 'Upset'),
      sleeping: t('睡觉', 'Sleep'),
    },
    eyes: {
      neutral: t('平静', 'Calm'),
      smile: t('笑眼', 'Smile'),
      wink: t('眨眼', 'Wink'),
      suspect: t('怀疑', 'Doubt'),
      focus: t('专注', 'Focus'),
      surprise: t('吃惊', 'Wow'),
      squeeze: t('使劲', 'Squint'),
      love: t('心动', 'Love'),
      star: t('惊喜', 'Stars'),
      sad: t('委屈', 'Sad'),
      sleep: t('闭眼', 'Closed'),
      dizzy: t('晕乎', 'Dizzy'),
    },
  };
  const eyePaths = /*EYES*/ {};
  const stateIcons = {
    idle: ['neutral', ''],
    listening: [
      'neutral',
      '<path d="M1.41-.27Q1.61 0 1.41.27M1.73-.46Q2.07 0 1.73.46" stroke-width=".126"/>',
    ],
    thinking: ['suspect', '<path d="M.77-.64h.01m.31 0h.01m.31 0h.01" stroke-width=".18"/>'],
    speaking: ['neutral', '<path d="M1.28-.15v.3m.29-.57v.54m.29-.68v.82m.29-.59v.36" stroke-width=".145"/>'],
    working: ['focus', '<path d="M-.74.62H.18m.28 0h.17" stroke-width=".137"/>'],
    success: ['smile', '<path d="M1.15-.4h.51m-.255-.255v.51" stroke-width=".126"/>'],
    error: ['sad', ''],
    sleeping: ['sleep', '<path d="M.94-.45h.31l-.31.36h.31M1.39-.8h.31l-.31.36h.31" stroke-width=".11"/>'],
  };
  const lines = {
    idle: t('我在呢。', 'I’m here.'),
    listening: t('你说，我听着。', 'I’m listening.'),
    thinking: t('让我想想…', 'Let me think…'),
    speaking: t('你好呀！', 'Hey there!'),
    working: t('马上就好。', 'Almost done.'),
    success: t('完成啦！', 'All done!'),
    error: t('再试一次吧。', 'Let’s try again.'),
    sleeping: t('晚安。', 'Good night.'),
  };
  let mode = 'stage',
    color = themes[0][0],
    hat = 'cap',
    state = 'idle',
    expression = 'neutral',
    speed = 1;
  let rotation = 0,
    sequence = 0,
    seqStart = 0,
    toast = 0,
    copyTimer = 0;
  const each = (fn) => actors.forEach(fn);
  const list = () => modes[mode === 'uses' ? 'stage' : mode];
  const nowOption = () => (mode === 'eyes' ? expression : state);
  const on = (button, value) => button.setAttribute('aria-pressed', String(value));
  function picker(kind, items) {
    const tray = document.querySelector('.' + kind + 's');
    for (const [key, label] of items) {
      const b = document.createElement('button');
      b.setAttribute('aria-label', label);
      b.title = label;
      b.dataset[kind] = key;
      if (kind === 'color') {
        b.innerHTML = '<i></i>';
        b.style.setProperty('--tone', key);
      } else if (key === 'none') {
        b.innerHTML =
          '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.8"/><path d="m6 18 12-12"/></svg>';
      } else {
        const sample = document.createElement('monkee-character');
        sample.setAttribute('static', '');
        sample.setAttribute('hat', key);
        document.body.append(sample);
        const shape = sample.shadowRoot.querySelector('[data-hat]').cloneNode(true);
        shape.removeAttribute('transform');
        b.innerHTML = '<svg viewBox="0 0 100 65" aria-hidden="true"></svg>';
        b.firstElementChild.append(shape);
        const box = sample.shadowRoot.querySelector('[data-hat]').getBBox();
        b.firstElementChild.setAttribute(
          'viewBox',
          [box.x - 3, box.y - 3, box.width + 6, box.height + 6].join(' '),
        );
        sample.remove();
      }
      b.onclick = () => {
        if (kind === 'color') {
          color = key;
          root.style.setProperty('--active', key);
        } else hat = key;
        each((el) => (el[kind] = key));
        for (const item of tray.children) on(item, item === b);
        if (mode !== 'uses' && hero.state !== 'sleeping')
          hero.play(kind === 'hat' && key !== 'none' ? 'hat' : 'nod');
      };
      on(b, kind === 'color' ? color === key : hat === key);
      tray.append(b);
    }
  }
  picker('color', themes);
  picker('hat', hats);
  // The toolbar uses the very same vector shapes as the component.
  const hairIcon = $('mustache').firstElementChild;
  const hornIcon = $('megaphone').firstElementChild;
  const whisker = hero.shadowRoot.querySelector('[data-mustache] g');
  for (const side of [-1, 1]) {
    const half = whisker.cloneNode(true);
    half.setAttribute('transform', 'scale(' + side + ' 1)');
    hairIcon.append(half);
  }
  const banana = hero.shadowRoot.querySelector('[data-megaphone]').cloneNode(true);
  banana.removeAttribute('display');
  banana.removeAttribute('transform');
  banana.querySelector('[data-rays]').remove();
  hornIcon.append(banana);
  function equipment(key, active) {
    each((el) => (el[key] = active));
    on($(key), active);
  }
  let previous;
  function syncDirector() {
    const active = mode === 'stage' && hero.state === 'speaking' && hero.mustache && hero.megaphone;
    on($('direct'), active);
    $('direct').lastElementChild.textContent = active ? t('结束喊话', 'Cut!') : t('导演喊话', 'Director');
    if (english) $('direct').title = active ? 'Exit director mode' : 'Try director mode';
    if (!active) previous = undefined;
  }
  for (const key of ['mustache', 'megaphone']) {
    $(key).onclick = () => {
      stop();
      hero.stopAction();
      equipment(key, !hero[key]);
      syncDirector();
      tip();
    };
  }
  $('direct').onclick = () => {
    stop();
    hero.stopAction();
    if ($('direct').getAttribute('aria-pressed') === 'true') {
      const restore = previous ?? { state: 'idle', mustache: true, megaphone: true };
      equipment('mustache', restore.mustache);
      equipment('megaphone', restore.megaphone);
      choose(restore.state);
    } else {
      previous = { state, mustache: hero.mustache, megaphone: hero.megaphone };
      equipment('mustache', true);
      equipment('megaphone', true);
      choose('speaking');
    }
  };
  $('emphasize').onclick = () => {
    stop();
    if (!hero.play('emphasize')) {
      equipment('megaphone', true);
      choose('speaking');
    }
  };
  function icon(key) {
    const [face, accent] = mode === 'eyes' ? [key, ''] : stateIcons[key];
    const x = accent ? -0.46 : 0;
    const d = eyePaths[face];
    return `<svg viewBox="-2.18 -1.18 4.36 2.36" aria-hidden="true">
      <g transform="scale(1.96) translate(${x / 2} 0)"><path transform="translate(-.31 0)" d="${d[0]}"/><path transform="translate(.31 0)" d="${d[1]}"/></g>
      <g class="detail" fill="none" stroke="currentColor" transform="translate(-.18 0)">${accent}</g></svg>`;
  }
  function drawDock() {
    $('dock').replaceChildren();
    for (const [key, text] of Object.entries(list())) {
      const b = document.createElement('button');
      b.dataset.value = key;
      b.innerHTML = icon(key) + '<span>' + text + '</span>';
      b.onclick = () => {
        stop();
        choose(key, true);
      };
      $('dock').append(b);
    }
    $('dock').setAttribute(
      'aria-label',
      mode === 'eyes' ? t('选择表情', 'Choose an expression') : t('选择动作', 'Choose a state'),
    );
  }
  function tip(text = '', ttl = 0) {
    clearTimeout(toast);
    $('tips').hidden = mode !== 'stage' || !!text;
    $('tip').hidden = !$('tips').hidden;
    $('tip').textContent =
      text ||
      (mode === 'eyes'
        ? t('点选眼形，试试连续切换。', 'Tap a few faces in a row.')
        : t('切换下方状态，比较不同尺寸的表现。', 'Pick a state to compare all three sizes.'));
    if (ttl) toast = setTimeout(() => tip(), ttl);
  }
  function choose(key, clicked = false) {
    if (clicked) hero.stopAction();
    if (mode === 'eyes') expression = key;
    else state = key;
    each((el) => {
      el.state = mode === 'eyes' ? 'idle' : state;
      el.expression = mode === 'eyes' ? expression : 'auto';
    });
    $('line').textContent = lines[state];
    const token = $('token');
    token.hidden = mode !== 'uses' || !['thinking', 'working', 'success', 'error'].includes(state);
    token.className = state;
    token.textContent = { thinking: '…', working: '0', success: '✓', error: '!' }[state] || '';
    if (state === 'working' && !sequence) token.textContent = '··';
    for (const b of $('dock').children) on(b, b.dataset.value === key);
    if (clicked && mode === 'stage') {
      if (key === 'idle') hero.play('wave');
      if (key === 'success') hero.play('jump');
      if (key === 'listening') hero.play('nod');
    }
    syncDirector();
    tip();
  }
  function change(view) {
    stop();
    hero.stopAction();
    mode = view;
    root.dataset.mode = mode;
    $('stage').hidden = view === 'uses';
    $('uses').hidden = view !== 'uses';
    for (const b of document.querySelectorAll('nav button')) on(b, b.dataset.mode === view);
    hero.follow = view === 'stage' ? 'page' : 'local';
    drawDock();
    choose(nowOption());
    if (view === 'uses') requestAnimationFrame(measure);
  }
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => change(b.dataset.mode);
  function measure() {
    gallery.forEach((el) => {
      const width = Math.round(el.getBoundingClientRect().width);
      if (width) el.closest('.try').querySelector('.label').firstChild.nodeValue = width + ' px';
    });
  }
  new ResizeObserver(measure).observe($('uses'));
  function stop() {
    clearTimeout(rotation);
    rotation = 0;
    on($('auto'), false);
    $('auto').title = t('自动轮播', 'Start autoplay');
    $('auto').setAttribute('aria-label', $('auto').title);
    cancelAnimationFrame(sequence);
    sequence = 0;
    for (const item of gallery) item.setLevel(null);
    for (const bar of $('bars').children) bar.style.transform = '';
    $('say').textContent = t('试试语音动效', 'Voice demo');
    $('say').setAttribute('aria-label', t('模拟说话音量', 'Voice demo with simulated volume'));
    $('run').textContent = t('模拟一个任务', 'Run task');
  }
  function cycle() {
    const keys = Object.keys(list());
    choose(keys[(keys.indexOf(nowOption()) + 1) % keys.length]);
    rotation = setTimeout(cycle, (mode === 'eyes' ? 1260 : 2050) / speed);
  }
  $('auto').onclick = () => {
    if (rotation) {
      stop();
      return;
    }
    stop();
    on($('auto'), true);
    $('auto').title = t('暂停轮播', 'Pause autoplay');
    $('auto').setAttribute('aria-label', $('auto').title);
    cycle();
  };
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 1.5 : 1;
    $('speed').textContent = speed + '×';
    each((el) => el.setAttribute('speed', speed));
  };
  $('theme').onclick = () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content =
      root.dataset.theme === 'light' ? '#fafbfb' : '#090a0c';
  };
  const hints = {
    tap: t('再按住一会儿，它会眯起眼睛。', 'Hold a little longer for a squint.'),
    pet: t('摸摸头，眼睛和尾巴一起放松。', 'A pat relaxes the eyes and tail.'),
    ear: t('试试另一只耳朵。', 'Try the other ear.'),
    hat: t('帽檐也能碰。', 'Tap the brim, too!'),
    tailstart: t('拖到另一边，松手看看。', 'Drag across, then let go.'),
    tailend: t('弹回来了。', 'Boing!'),
    wake: t('睡醒啦。', 'I’m awake!'),
    dizzy: t('让我缓一缓…', 'Give me a second…'),
  };
  hero.addEventListener('monkee-react', (e) => {
    if (mode !== 'stage') return;
    if (e.detail.type === 'wake') {
      state = 'idle';
      choose(state);
    }
    const text = hints[e.detail.type];
    if (text) tip(text, 1200);
  });
  for (const b of $('tips').children)
    b.onclick = () => {
      stop();
      choose('idle');
      const act = b.dataset.act;
      if (act === 'tug') {
        hero.play('tug');
        tip(t('按住卷起来的尾尖，拖一拖再松手。', 'Drag the curled tip, then let go.'), 2400);
      } else hero.play(act, -1);
    };
  $('bars').innerHTML = '<i></i>'.repeat(16);
  function talk(now) {
    const d = (now - seqStart) / 1000;
    const volume =
      (0.55 + 0.3 * Math.sin(d * 10) + 0.15 * Math.sin(d * 29)) * Math.min(1, d * 4, Math.max(0, 4 - d) * 2);
    gallery[1].setLevel(volume);
    [...$('bars').children].forEach((bar, i) => {
      const v = reduced.matches ? 0.45 : 0.17 + 0.88 * volume * (0.7 + 0.32 * Math.sin(i * 1.61 + d * 7));
      bar.style.transform = 'scaleY(' + v + ')';
    });
    if (d >= 4) {
      stop();
      choose('idle');
      return;
    }
    sequence = requestAnimationFrame(talk);
  }
  $('say').onclick = () => {
    if (sequence) {
      stop();
      choose('idle');
      return;
    }
    stop();
    choose('speaking');
    $('say').textContent = t('结束模拟', 'Stop demo');
    $('say').setAttribute('aria-label', $('say').textContent);
    seqStart = performance.now();
    talk(seqStart);
  };
  function task(now) {
    const d = (now - seqStart) / 1000;
    const next = d < 1.35 ? 'thinking' : d < 3.5 ? 'working' : 'success';
    if (state !== next) choose(next);
    if (next === 'working') $('token').textContent = Math.ceil(((d - 1.35) / 2.15) * 99) + '%';
    if (d > 4.7) {
      stop();
      return;
    }
    sequence = requestAnimationFrame(task);
  }
  $('run').onclick = () => {
    stop();
    $('run').textContent = t('重新演示', 'Restart');
    seqStart = performance.now();
    task(seqStart);
  };
  $('embed').onclick = () => {
    stop();
    const expr = mode === 'eyes' ? ' expression="' + expression + '"' : '';
    const carries = mode === 'uses' && !$('token').hidden;
    const size = mode === 'uses' ? (carries ? '160' : '64') : '180';
    const child = carries
      ? '\n  <span slot="tail" style="font:700 12px system-ui;color:#101213;background:#ffd358;border-radius:18px;padding:5px 9px">' +
        $('token').textContent +
        '</span>\n'
      : '';
    const rate = speed === 1 ? '' : ' speed="' + speed + '"';
    const props = (hero.mustache ? ' mustache' : '') + (hero.megaphone ? ' megaphone' : '');
    $('snippet').textContent =
      '<script src="./monkee.js"><' +
      '/script>\n<monkee-character size="' +
      size +
      '" color="' +
      color +
      '" hat="' +
      hat +
      '" state="' +
      hero.state +
      '"' +
      expr +
      props +
      rate +
      '>' +
      child +
      '</monkee-character>';
    $('code').showModal();
  };
  $('code').addEventListener('close', () => {
    $('sample').firstElementChild.pause();
  });
  $('embed').addEventListener('click', () => {
    $('sample').firstElementChild.resume();
  });
  $('code').onclick = (e) => {
    if (e.target === $('code') && !e.target.matches(':hover')) $('code').close();
  };
  $('close').onclick = () => $('code').close();
  $('copy').onclick = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText($('snippet').textContent);
      copied = true;
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('snippet'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        copied = document.execCommand('copy');
      } catch {}
    }
    $('copy').textContent = copied ? t('已复制', 'Copied!') : t('请手动复制', 'Copy manually');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => ($('copy').textContent = copyLabel), 2200);
  };
  $('download').onclick = () => {
    const url = URL.createObjectURL(new Blob([$('monkee-source').textContent], { type: 'text/javascript' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monkee.js';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  change('stage');
  if (location.hash === '#director') $('direct').click();
  else if (!reduced.matches) hero.play('wave');
})();
