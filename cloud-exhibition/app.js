'use strict';

(function () {
  const byId = (id) => document.getElementById(id);
  const select = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const bounded = (value, min, max) => Math.min(max, Math.max(min, value));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const header = document.querySelector('.site-header');
  const pageProgress = byId('page-progress');
  const nav = select('.main-nav a');
  const destinations = nav.map((link) => byId(link.hash.slice(1)));
  const heroDepth = document.querySelector('.hero-depth');
  const layers = select('[data-parallax]').map((el) => ({
    el, frame: el.parentElement, depth: Number(el.dataset.parallax)
  }));
  const smallScreen = window.matchMedia('(max-width:700px)');
  let pageFrame = 0;
  let lastSection = -1;

  // Read all geometry together, then update the compositor layers.
  function updatePage() {
    pageFrame = 0;
    const y = Math.max(0, window.scrollY);
    const height = window.innerHeight;
    const extent = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const navHeight = header.offsetHeight;
    const frames = destinations.map((section) => section.getBoundingClientRect());
    const offsets = reduceMotion.matches ? [] : layers.map(({ frame, depth }) => {
      const box = frame.getBoundingClientRect();
      if (!box.height || box.bottom < 0 || box.top > height) return null;
      return bounded((height / 2 - box.top - box.height / 2) * depth, -box.height * .07, box.height * .07);
    });
    const current = frames.reduce((index, frame, i) => frame.top <= navHeight + 36 ? i : index, 0);
    if (current !== lastSection) {
      nav.forEach((link, i) => {
        if (i === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      lastSection = current;
    }
    const onPaper = frames[0].bottom <= navHeight + 12;
    header.classList.toggle('on-paper', onPaper);
    header.classList.toggle('over-photo', y > 35 && !onPaper);
    pageProgress.style.transform = 'scaleX(' + (extent > 0 ? bounded(y / extent, 0, 1) : 0) + ')';
    if (reduceMotion.matches) return;
    if (frames[0].bottom > -100) {
      const scale = 1 + bounded(y / frames[0].height, 0, 1) * .045;
      heroDepth.style.transform = 'translate3d(0,' + (y * .25) + 'px,0) scale(' + scale + ')';
    }
    offsets.forEach((offset, i) => {
      if (offset !== null) layers[i].el.style.transform = 'translate3d(0,' + offset + 'px,0) scale(1.15)';
    });
  }
  function queuePage() {
    if (!pageFrame) pageFrame = requestAnimationFrame(updatePage);
  }
  function watch(query, action) {
    if (query.addEventListener) query.addEventListener('change', action);
    else query.addListener(action);
  }
  function orientTabs() {
    document.querySelector('.oral-tabs').setAttribute('aria-orientation', smallScreen.matches ? 'horizontal' : 'vertical');
  }
  orientTabs();
  watch(smallScreen, orientTabs);
  window.addEventListener('scroll', queuePage, { passive: true });
  window.addEventListener('resize', queuePage);
  window.addEventListener('load', queuePage);
  if ('ResizeObserver' in window) new ResizeObserver(queuePage).observe(document.body);
  queuePage();

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('pending');
        observer.unobserve(entry.target);
      });
    }, { rootMargin:'0px 0px -5% 0px' });
    select('[data-reveal]').forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight * .9) {
        el.classList.add('pending');
        reveal.observe(el);
      }
    });
  }

  const creditToggle = byId('credit-toggle');
  creditToggle.addEventListener('click', () => {
    const credits = byId('photo-credits');
    credits.hidden = !credits.hidden;
    creditToggle.setAttribute('aria-expanded', String(!credits.hidden));
    if (!credits.hidden) credits.scrollIntoView({ block: 'nearest' });
    queuePage();
  });

  const visited = { curtain: false, gallery: false, interview: false, video: false };
  const stampToggle = byId('stamp-toggle');
  const stampPanel = byId('stamp-panel');
  const stampCount = byId('stamp-count');
  const completion = byId('completion-toast');
  const stampStatus = {};
  select('[data-stamp]').forEach((status) => { stampStatus[status.dataset.stamp] = status; });
  function markVisit(key) {
    if (visited[key]) return;
    visited[key] = true;
    const status = stampStatus[key];
    status.textContent = '已集章';
    status.closest('li').classList.add('is-collected');
    const count = Object.values(visited).filter(Boolean).length;
    stampCount.textContent = count + '/4';
    if (count === 4) {
      completion.classList.add('is-visible');
      window.setTimeout(() => completion.classList.remove('is-visible'), 4200);
    }
  }
  function toggleStamps(open, restoreFocus = false) {
    stampToggle.setAttribute('aria-expanded', String(open));
    stampPanel.hidden = !open;
    if (restoreFocus) stampToggle.focus();
  }
  stampToggle.addEventListener('click', () => toggleStamps(stampPanel.hidden));
  byId('stamp-close').addEventListener('click', () => toggleStamps(false, true));
  document.addEventListener('click', (event) => {
    if (!stampPanel.hidden && !event.target.closest('.stamp-wrap')) toggleStamps(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !stampPanel.hidden) toggleStamps(false, true);
  });

  function setPressed(button, active) {
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  select('a', stampPanel).forEach((link) => link.addEventListener('click', () => {
    toggleStamps(false, true);
  }));

  // Photo layers share a single clip-path position. Pointer moves are painted once per frame.
  const curtain = byId('curtain');
  const handle = byId('curtain-handle');
  const pairButtons = select('[data-pair]');
  const pairs = select('[data-photos]');
  const pairLabels = { custom: ['黄土腰鼓', '古庙灯阵'], food: ['团圆饺子', '岁朝丰筵'] };
  let currentPair = 'custom';
  let currentPos = 50;
  let settleFrame = 0;
  let pointerFrame = 0;
  let drag = null;

  function paintCurtain(value) {
    currentPos = bounded(value, 0, 100);
    curtain.style.setProperty('--pos', currentPos + '%');
    const percent = Math.round(currentPos);
    const labelThreshold = smallScreen.matches ? 32 : 24;
    curtain.classList.toggle('hide-north', percent < labelThreshold);
    curtain.classList.toggle('hide-south', percent > 100 - labelThreshold);
    if (handle.getAttribute('aria-valuenow') === String(percent) && handle.hasAttribute('aria-valuetext')) return;
    handle.setAttribute('aria-valuenow', String(percent));
    handle.setAttribute('aria-valuetext', '北方占 ' + percent + '%，南方占 ' + (100 - percent) + '%');
  }
  function paintFromClient(clientX) {
    const bounds = curtain.getBoundingClientRect();
    if (!bounds.width) return;
    const position = bounded((clientX - bounds.left) / bounds.width * 100, 0, 100);
    if (Math.abs(position - currentPos) > 0.05) markVisit('curtain');
    paintCurtain(position);
  }
  function queuePointer(clientX) {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => { pointerFrame = 0; paintFromClient(clientX); });
  }
  function stopSettling() {
    cancelAnimationFrame(settleFrame);
    settleFrame = 0;
  }
  function resetCurtain() {
    stopSettling();
    const initial = currentPos;
    if (reduceMotion.matches || initial === 50) { paintCurtain(50); return; }
    const start = performance.now();
    function tick(now) {
      const t = bounded((now - start) / 360, 0, 1);
      paintCurtain(initial + (50 - initial) * (1 - (1 - t) ** 3));
      settleFrame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    settleFrame = requestAnimationFrame(tick);
  }
  // Preview runs once. It never calls markVisit, and yields immediately to input.
  let previewFinished = false;
  function demo() {
    if (previewFinished || reduceMotion.matches) return;
    previewFinished = true;
    const stops = [50, 34, 66, 50];
    const start = performance.now() + 360;
    function step(now) {
      const t = bounded((now - start) / 880, 0, 3);
      const i = Math.min(2, Math.floor(t));
      const mix = .5 - Math.cos(Math.PI * (t - i)) / 2;
      paintCurtain(stops[i] + (stops[i+1] - stops[i]) * mix);
      settleFrame = t < 3 ? requestAnimationFrame(step) : 0;
    }
    settleFrame = requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver((entries) => {
      entries.forEach(({target, isIntersecting}) => {
        if (target === curtain) curtain.classList.toggle('in-frame', isIntersecting);
        else target.classList.toggle('out-of-frame', !isIntersecting);
      });
    }, { rootMargin:'80px' });
    visibility.observe(curtain);
    visibility.observe(destinations[0]);
  }
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const entryObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < .2) return;
      entryObserver.disconnect();
      demo();
    }, { threshold:.2 });
    entryObserver.observe(curtain);
  }
  watch(reduceMotion, () => {
    if (reduceMotion.matches) {
      if (settleFrame) { stopSettling(); paintCurtain(50); }
      layers.forEach(({el}) => { el.style.transform = ''; });
      heroDepth.style.transform = '';
      select('.pending').forEach((el) => el.classList.remove('pending'));
    }
    queuePage();
  });
  function beginDrag(id, point, isTouch) {
    previewFinished = true;
    stopSettling();
    drag = { id, x: point.clientX, y: point.clientY, touch: isTouch, moved: false };
  }
  function moveDrag(point) {
    const x = Math.abs(point.clientX - drag.x);
    const y = Math.abs(point.clientY - drag.y);
    if (!drag.moved && x < 4) return false;
    if (!drag.moved && drag.touch && y > x) return false;
    drag.moved = true;
    queuePointer(point.clientX);
    return true;
  }
  function endDrag(point) {
    if (!drag) return;
    const tap = Math.abs(point.clientX - drag.x) < 8 && Math.abs(point.clientY - drag.y) < 8;
    cancelAnimationFrame(pointerFrame);
    if (drag.moved || (tap && !handle.contains(point.target))) paintFromClient(point.clientX);
    drag = null;
  }
  function cancelDrag() {
    cancelAnimationFrame(pointerFrame);
    drag = null;
  }
  if ('PointerEvent' in window) {
    curtain.addEventListener('pointerdown', (event) => {
      if (drag || event.button !== 0 || !event.isPrimary) return;
      beginDrag(event.pointerId, event, event.pointerType === 'touch');
      try { curtain.setPointerCapture(event.pointerId); } catch (_) { /* The gesture may have ended. */ }
    });
    curtain.addEventListener('pointermove', (event) => {
      if (drag && drag.id === event.pointerId) moveDrag(event);
    });
    curtain.addEventListener('pointerup', (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      // Pointer capture retargets the release event to the curtain.
      endDrag({ clientX: event.clientX, clientY: event.clientY, target: document.elementFromPoint(event.clientX, event.clientY) });
      if (curtain.hasPointerCapture && curtain.hasPointerCapture(event.pointerId)) curtain.releasePointerCapture(event.pointerId);
    });
    curtain.addEventListener('pointercancel', cancelDrag);
    curtain.addEventListener('lostpointercapture', cancelDrag);
  } else {
    let lastTouch = 0;
    curtain.addEventListener('touchstart', (event) => {
      lastTouch = Date.now();
      if (event.touches.length === 1) beginDrag(0, event.touches[0], true);
      else cancelDrag();
    }, { passive: true });
    curtain.addEventListener('touchmove', (event) => {
      if (drag && event.touches.length === 1 && moveDrag(event.touches[0])) event.preventDefault();
    }, { passive: false });
    curtain.addEventListener('touchend', (event) => endDrag(event.changedTouches[0]));
    curtain.addEventListener('touchcancel', cancelDrag);
    curtain.addEventListener('mousedown', (event) => {
      if (event.button === 0 && Date.now() - lastTouch > 500) beginDrag(0, event, false);
    });
    window.addEventListener('mousemove', (event) => { if (drag && !drag.touch) moveDrag(event); });
    window.addEventListener('mouseup', (event) => { if (drag && !drag.touch) endDrag(event); });
  }
  handle.addEventListener('keydown', (event) => {
    const steps = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -10, PageUp: 10 };
    let pos;
    if (event.key === 'Home') pos = 0;
    else if (event.key === 'End') pos = 100;
    else if (event.key in steps) pos = bounded(currentPos + steps[event.key], 0, 100);
    else return;
    event.preventDefault();
    stopSettling();
    previewFinished = true;
    if (pos !== currentPos) markVisit('curtain');
    paintCurtain(pos);
  });
  pairButtons.forEach((button) => button.addEventListener('click', () => {
    const name = button.dataset.pair;
    previewFinished = true;
    resetCurtain();
    if (name === currentPair) return;
    currentPair = name;
    const labels = pairLabels[name];
    byId('north-name').textContent = labels[0];
    byId('south-name').textContent = labels[1];
    button.parentElement.classList.toggle('second', name === 'food');
    pairs.forEach((pair) => {
      const active = pair.dataset.photos === name;
      pair.classList.toggle('is-off', !active);
      pair.setAttribute('aria-hidden', String(!active));
    });
    pairButtons.forEach((item) => setPressed(item, item === button));
  }));
  paintCurtain(50);

  // Exhibit metadata is read from the cards so the gallery and modal stay in sync.
  const filters = select('[data-filter]');
  const exhibits = select('.exhibit');
  const hoverTilt = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  filters.forEach((button) => button.addEventListener('click', () => {
    const region = button.dataset.filter;
    let total = 0;
    document.querySelector('.exhibits').classList.toggle('filtered', region !== 'all');
    exhibits.forEach((card) => {
      card.hidden = region !== 'all' && card.dataset.region !== region;
      if (!card.hidden) total += 1;
    });
    filters.forEach((item) => setPressed(item, item === button));
    byId('filter-count').textContent = '共 ' + total + ' 件展品';
    queuePage();
  }));

  const lightbox = byId('lightbox');
  const lightboxStage = byId('lightbox-stage');
  const lightboxImage = byId('lightbox-image');
  const lightboxClose = byId('lightbox-close');
  const prev = byId('lightbox-prev');
  const next = byId('lightbox-next');
  let lightboxSet = [];
  let lightboxIndex = 0;
  let lightboxOpener = null;
  let swipeStart = null;

  function showExhibit(index) {
    lightboxIndex = (index + lightboxSet.length) % lightboxSet.length;
    const exhibit = lightboxSet[lightboxIndex];
    const image = exhibit.querySelector('img');
    lightboxImage.alt = image.alt;
    const credit = exhibit.querySelector('.credit').textContent;
    byId('lightbox-credit').textContent = credit === '团队素材包' ? '来源 · ' + credit : '摄影 · ' + credit + '  /  CC BY-SA 4.0';
    lightboxImage.className = image.className;
    lightboxImage.src = image.getAttribute('src');
    byId('lightbox-title').textContent = exhibit.querySelector('h3').textContent;
    byId('lightbox-region').textContent = exhibit.querySelector('.region').textContent;
    byId('lightbox-description').textContent = exhibit.querySelector('.exhibit-info p').textContent;
    byId('lightbox-number').textContent = String(lightboxIndex + 1).padStart(2, '0') + ' / ' + String(lightboxSet.length).padStart(2, '0');
  }
  function openExhibit(card, opener, showAll = false) {
    lightboxSet = showAll ? exhibits : exhibits.filter((item) => !item.hidden);
    lightboxOpener = opener;
    if (!video.paused) video.pause();
    toggleStamps(false);
    showExhibit(lightboxSet.indexOf(card));
    hideCursor();
    lightbox.hidden = false;
    document.body.classList.add('modal-open');
    [document.querySelector('.site-header'), byId('main'), document.querySelector('.site-footer')].forEach((item) => { item.inert = true; });
    lightbox.scrollTop = 0;
    lightboxClose.focus();
    markVisit('gallery');
  }
  function closeExhibit() {
    lightbox.hidden = true;
    document.body.classList.remove('modal-open');
    [document.querySelector('.site-header'), byId('main'), document.querySelector('.site-footer')].forEach((item) => { item.inert = false; });
    if (lightboxOpener) lightboxOpener.focus({ preventScroll: true });
  }
  // Prevent scrolling the page behind a short lightbox on iOS.
  lightbox.addEventListener('touchmove', (event) => {
    if (lightbox.scrollHeight <= lightbox.clientHeight && event.touches.length === 1) event.preventDefault();
  }, { passive:false });
  const heroZoom = byId('hero-zoom');
  heroZoom.addEventListener('click', () => openExhibit(exhibits[3], heroZoom, true));
  exhibits.forEach((card) => {
    const opener = card.querySelector('button');
    opener.addEventListener('click', () => openExhibit(card, opener));
    let frame = 0;
    let bounds;
    card.addEventListener('pointerenter', () => {
      if (hoverTilt.matches) bounds = card.getBoundingClientRect();
    });
    card.addEventListener('pointermove', (event) => {
      if (!hoverTilt.matches || event.pointerType === 'touch') return;
      if (!bounds) bounds = card.getBoundingClientRect();
      const x = bounded((event.clientX - bounds.left) / bounds.width, 0, 1);
      const y = bounded((event.clientY - bounds.top) / bounds.height, 0, 1);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        card.style.setProperty('--rx', (3 - y * 6) + 'deg');
        card.style.setProperty('--ry', (x * 6 - 3) + 'deg');
        card.style.setProperty('--px', (x * 100) + '%');
        card.style.setProperty('--py', (y * 100) + '%');
        card.classList.add('is-tilting');
      });
    });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      bounds = null;
    });
  });
  lightboxClose.addEventListener('click', closeExhibit);
  prev.addEventListener('click', () => showExhibit(lightboxIndex - 1));
  next.addEventListener('click', () => showExhibit(lightboxIndex + 1));
  lightbox.addEventListener('click', (event) => { if (event.target === lightbox) closeExhibit(); });
  lightboxStage.addEventListener('touchstart', (event) => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  lightboxStage.addEventListener('touchend', (event) => {
    if (!swipeStart || !event.changedTouches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - swipeStart.clientX;
    const dy = end.clientY - swipeStart.clientY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.4 * Math.abs(dy)) showExhibit(lightboxIndex + (dx < 0 ? 1 : -1));
    swipeStart = null;
  }, { passive: true });
  lightboxStage.addEventListener('touchcancel', () => { swipeStart = null; });
  document.addEventListener('keydown', (event) => {
    if (lightbox.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeExhibit(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); showExhibit(lightboxIndex - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); showExhibit(lightboxIndex + 1); }
    else if (event.key === 'Tab') {
      const controls = [lightboxClose, prev, next];
      const index = controls.indexOf(document.activeElement);
      if (index === -1 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
        event.preventDefault();
        controls[event.shiftKey ? controls.length - 1 : 0].focus();
      }
    }
  });

  // One transcript is visible at a time. Its punctuation and attribution match the source.
  const oralTabs = select('.oral-tab');
  const panels = oralTabs.map((tab) => byId(tab.getAttribute('aria-controls')));
  select('.term').forEach((button) => {
    button.addEventListener('click', () => {
      const expand = button.getAttribute('aria-expanded') !== 'true';
      select('.term', button.parentElement).forEach((item) => {
        const open = expand && item === button;
        item.setAttribute('aria-expanded', String(open));
        byId(item.getAttribute('aria-controls')).setAttribute('aria-hidden', String(!open));
      });
    });
  });

  function switchOral(index) {
    oralTabs[0].parentElement.classList.toggle('second', index === 1);
    if (oralTabs[index].getAttribute('aria-selected') === 'true') return;
    oralTabs.forEach((tab, i) => {
      const active = index === i;
      tab.setAttribute('aria-selected', String(active));
      tab.classList.toggle('is-active', active);
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
      panels[i].classList.toggle('is-entering', active);
    });
    markVisit('interview');
    queuePage();
  }
  oralTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => switchOral(index));
    tab.addEventListener('keydown', (event) => {
      let target = index;
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) target = (index + 1) % oralTabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = oralTabs.length - 1;
      else return;
      event.preventDefault();
      switchOral(target);
      oralTabs[target].focus();
    });
  });

  const drumButton = byId('drum-play');
  const drumStatus = byId('drum-status');
  let audioContext = null;
  let noiseBuffer = null;
  let lastBeat = -1;
  function soundDrum() {
    const ac = audioContext;
    const start = ac.currentTime;
    if (start - lastBeat < .065) return;
    lastBeat = start;
    const drum = ac.createOscillator();
    const skin = ac.createGain();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(175, start);
    drum.frequency.exponentialRampToValueAtTime(64, start + .14);
    skin.gain.setValueAtTime(.001, start);
    skin.gain.exponentialRampToValueAtTime(.48, start + .009);
    skin.gain.exponentialRampToValueAtTime(.001, start + .31);
    drum.connect(skin);
    skin.connect(ac.destination);
    drum.start(start);
    drum.stop(start + .32);

    if (!noiseBuffer) {
      noiseBuffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * .045), ac.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    }
    const strike = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const stick = ac.createGain();
    strike.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = 2100;
    filter.Q.value = .85;
    stick.gain.setValueAtTime(.32, start);
    stick.gain.exponentialRampToValueAtTime(.001, start + .043);
    strike.connect(filter);
    filter.connect(stick);
    stick.connect(ac.destination);
    strike.start(start);
  }
  drumButton.addEventListener('click', () => {
    drumButton.classList.remove('is-ringing');
    void drumButton.offsetWidth;
    drumButton.classList.add('is-ringing');
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio unavailable');
      if (!audioContext) audioContext = new Audio();
      if (audioContext.state !== 'running') {
        audioContext.resume().then(soundDrum).catch(() => {
          drumStatus.textContent = '当前浏览器未能开启声音。';
        });
      } else {
        soundDrum();
      }
    } catch (_) {
      drumStatus.textContent = '当前浏览器不支持鼓点试音。';
    }
  });

  const video = byId('yingge');
  const chapters = select('.chapter');
  const rail = document.querySelector('.chapters');
  const cinema = document.querySelector('.cinema');
  const chapterTimes = chapters.map((button) => Number(button.dataset.time));
  const videoProgress = byId('video-progress');
  const chapterToast = byId('chapter-toast');
  const videoStatus = byId('video-status');
  let chapterTimer = 0;
  let pendingSeek = null;
  let playToken = 0;
  function syncChapters() {
    const now = pendingSeek === null ? video.currentTime : pendingSeek;
    let current = 0;
    chapterTimes.forEach((time, index) => { if (now >= time) current = index; });
    chapters.forEach((button, index) => {
      button.classList.toggle('is-active', current === index);
      if (current === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    rail.style.setProperty('--step', current);
    // Each label gets the same space. Interpolate time between its two adjacent nodes.
    const end = chapterTimes[current + 1] || video.duration;
    const start = chapterTimes[current];
    const fraction = end > start ? bounded((now - start) / (end - start), 0, 1) : 0;
    const span = current === chapters.length - 1 ? .5 : 1;
    const progress = (current + fraction * span) / (chapters.length - .5);
    videoProgress.style.transform = 'scaleX(' + progress + ')';
  }
  function seekTo(time) {
    try { video.currentTime = time; } catch (_) { return false; }
    return video.readyState >= 1;
  }
  video.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) {
      const requested = pendingSeek;
      pendingSeek = null;
      seekTo(requested);
    }
    syncChapters();
  });
  ['timeupdate', 'durationchange', 'seeking', 'seeked', 'ended'].forEach((type) => video.addEventListener(type, syncChapters));
  video.addEventListener('play', () => { videoStatus.hidden = true; markVisit('video'); });
  video.addEventListener('playing', () => cinema.classList.add('playing'));
  ['pause', 'waiting', 'ended', 'error'].forEach((type) => video.addEventListener(type, () => cinema.classList.remove('playing')));
  function videoNotice(message) {
    videoStatus.textContent = message;
    videoStatus.hidden = false;
  }
  video.addEventListener('error', () => videoNotice('影片载入失败，可刷新页面后重试。'));
  chapters.forEach((button, index) => button.addEventListener('click', () => {
    const time = chapterTimes[index];
    pendingSeek = seekTo(time) ? null : time;
    markVisit('video');
    syncChapters();
    window.clearTimeout(chapterTimer);
    chapterToast.textContent = '已跳转 · ' + button.querySelector('span').textContent;
    chapterToast.classList.add('is-visible');
    chapterTimer = window.setTimeout(() => chapterToast.classList.remove('is-visible'), 2000);
    const token = ++playToken;
    function onPlayError(error) {
      if (token === playToken && (!error || error.name !== 'AbortError')) {
        videoNotice('已选择章节。请轻点播放器内的播放按钮。');
      }
    }
    try {
      const playback = video.play();
      if (playback && typeof playback.catch === 'function') playback.catch(onPlayError);
    } catch (error) {
      onPlayError(error);
    }
  }));

  // A damped ring for precise mouse input only. Native controls keep the system cursor.
  const cursor = document.querySelector('.cursor');
  const glyph = cursor.firstElementChild;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, frame: 0, shown: false };
  function easeCursor() {
    pointer.frame = 0;
    pointer.x += (pointer.tx - pointer.x) * .28;
    pointer.y += (pointer.ty - pointer.y) * .28;
    cursor.style.transform = 'translate3d(' + pointer.x + 'px,' + pointer.y + 'px,0)';
    if (Math.abs(pointer.x-pointer.tx) + Math.abs(pointer.y-pointer.ty) > .25) {
      pointer.frame = requestAnimationFrame(easeCursor);
    }
  }
  function hideCursor() {
    pointer.shown = false;
    cursor.className = 'cursor';
    document.body.classList.remove('custom');
    cancelAnimationFrame(pointer.frame);
    pointer.frame = 0;
  }
  function moveCursor(event) {
    if (!hoverTilt.matches || event.pointerType !== 'mouse' || !lightbox.hidden) {
      if (pointer.shown) hideCursor();
      return;
    }
    const el = event.target;
    if (el.closest('video')) { hideCursor(); return; }
    const chapter = el.closest('.chapter');
    const word = el.closest('.curtain') ? '拖动' : el.closest('.exhibit-open') ? '观展' : '';
    if (glyph.textContent !== word) glyph.textContent = word;
    cursor.classList.toggle('badge', Boolean(word));
    cursor.classList.toggle('magnet', Boolean(chapter));
    pointer.tx = event.clientX;
    pointer.ty = event.clientY;
    if (chapter) {
      const box = chapter.getBoundingClientRect();
      pointer.tx += (box.left + box.width / 2 - pointer.tx) * .15;
      pointer.ty += (box.top + box.height / 2 - pointer.ty) * .17;
    }
    if (!pointer.shown) {
      pointer.shown = true;
      cursor.classList.add('visible');
      document.body.classList.add('custom');
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
    if (!pointer.frame) pointer.frame = requestAnimationFrame(easeCursor);
  }
  function connectCursor() {
    hideCursor();
    document.removeEventListener('pointermove', moveCursor);
    if (hoverTilt.matches) document.addEventListener('pointermove', moveCursor, { passive:true });
  }
  connectCursor();
  watch(hoverTilt, connectCursor);
  window.addEventListener('blur', hideCursor);
  document.documentElement.addEventListener('pointerleave', hideCursor);
  document.addEventListener('keydown', hideCursor);
})();
