/* Small enhancements only. All portfolio content and links work without JavaScript. */
(() => {
  'use strict';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('#motion-toggle');
  let paused = false;
  try { paused = localStorage.getItem('ali-portfolio-pause-motion') === 'true'; } catch { /* Storage can be unavailable in private mode. */ }

  function motionAllowed() { return !paused && !reducedMotion.matches && !document.hidden; }
  function syncMotionButton() {
    motionButton.hidden = reducedMotion.matches;
    motionButton.querySelector('span').textContent = paused ? 'Resume sketches' : 'Pause sketches';
    motionButton.title = motionButton.querySelector('span').textContent + ' and rotating titles';
    motionButton.setAttribute('aria-label', motionButton.title);
    motionButton.querySelector('path').setAttribute('d', paused ? 'M5 3l7 5-7 5Z' : 'M5 3v10M11 3v10');
  }
  motionButton.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('ali-portfolio-pause-motion', String(paused)); } catch { /* Optional preference only. */ }
    syncMotionButton();
  });
  reducedMotion.addEventListener('change', syncMotionButton);

  // Keep the name still. Each drawing carries the title that goes with it.
  const roleLine = document.querySelector('.role-line');
  const typedRole = document.querySelector('#typed-role');
  const drawings = [...roleLine.querySelectorAll('[data-role]')];
  let roleIndex = 0;
  let deleting = false;
  let roleTimer;
  let roleVisible = true;

  function typeRole() {
    if (!motionAllowed() || !roleVisible) return;
    const title = drawings[roleIndex].dataset.role;
    const length = typedRole.textContent.length + (deleting ? -1 : 1);
    typedRole.textContent = title.slice(0, length);
    let delay = deleting ? 36 : 70;
    if (length === title.length) {
      deleting = true;
      delay = 2100;
    } else if (length === 0) {
      drawings[roleIndex].setAttribute('hidden', '');
      roleIndex = (roleIndex + 1) % drawings.length;
      drawings[roleIndex].removeAttribute('hidden');
      deleting = false;
      delay = 160;
    }
    roleTimer = window.setTimeout(typeRole, delay);
  }

  function syncTyping() {
    clearTimeout(roleTimer);
    const running = motionAllowed() && roleVisible;
    roleLine.classList.toggle('is-typing', running);
    if (!running) {
      // Leave a complete title when paused, including mid-word.
      typedRole.textContent = drawings[roleIndex].dataset.role;
      deleting = true;
    } else {
      roleTimer = window.setTimeout(typeRole, deleting ? 2100 : 70);
    }
  }
  if (motionAllowed()) typedRole.textContent = '';
  syncTyping();
  motionButton.addEventListener('click', syncTyping);
  reducedMotion.addEventListener('change', syncTyping);
  document.addEventListener('visibilitychange', syncTyping);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (roleVisible === entry.isIntersecting) return;
      roleVisible = entry.isIntersecting;
      syncTyping();
    }).observe(roleLine);
  }

  // An analytic two-link inverse-kinematics illustration, not an ML demo.
  const scene = document.querySelector('#robot-scene');
  const lengths = [[150, 120], [110, 160], [165, 100]];
  const targets = [[205, 135], [80, 210], [210, 70], [130, 180], [-30, 205]];
  const loopTargets = [targets[1], targets[3], targets[2], targets[0]];
  let morphology = 0;
  let targetIndex = 0;
  let loopIndex = 0;
  let goal = { x: 205, y: 135 };
  let pose = { ...goal };
  let frame = 0;
  let sketchTimer;
  let sketchVisible = !('IntersectionObserver' in window);
  let sketchAutomatic = true;
  const base = { x: 130, y: 310 };
  const upper = document.querySelector('#arm-upper');
  const lower = document.querySelector('#arm-lower');
  const elbow = document.querySelector('#elbow');
  const hand = document.querySelector('#hand');
  const target = document.querySelector('#target');
  const shadow = document.querySelector('#arm-shadow');
  const cable = document.querySelector('#arm-cable');
  const reachRing = document.querySelector('#reach-ring');

  function render(x, y) {
    const [a, b] = lengths[morphology];
    const distance = Math.hypot(x, y);
    const bounded = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, distance));
    const direction = Math.atan2(y, x);
    x = bounded * Math.cos(direction); y = bounded * Math.sin(direction);
    const cosine = Math.max(-1, Math.min(1, (bounded * bounded - a * a - b * b) / (2 * a * b)));
    let second = -Math.acos(cosine);
    let first = direction - Math.atan2(b * Math.sin(second), a + b * Math.cos(second));
    // Select the other valid elbow branch near the lower/left edge so
    // the illustration stays inside the drawing, without changing reach.
    const elbowX = base.x + a * Math.cos(first);
    const elbowY = base.y - a * Math.sin(first);
    if (elbowX < 25 || elbowX > 435 || elbowY < 25 || elbowY > 335) {
      second = -second;
      first = direction - Math.atan2(b * Math.sin(second), a + b * Math.cos(second));
    }
    const ex = base.x + a * Math.cos(first);
    const ey = base.y - a * Math.sin(first);
    const hx = base.x + x;
    const hy = base.y - y;
    upper.setAttribute('x2', ex); upper.setAttribute('y2', ey);
    lower.setAttribute('x1', ex); lower.setAttribute('y1', ey);
    lower.setAttribute('x2', hx); lower.setAttribute('y2', hy);
    elbow.setAttribute('transform', `translate(${ex} ${ey})`);
    hand.setAttribute('transform', `translate(${hx} ${hy}) rotate(${-((first + second) * 180 / Math.PI)})`);
    target.setAttribute('transform', `translate(${hx} ${hy})`);
    const path = `M${base.x} ${base.y} ${ex} ${ey} ${hx} ${hy}`;
    cable.setAttribute('d', path); shadow.setAttribute('d', path);
    reachRing.setAttribute('r', a + b);
    document.querySelector('#coord-x').textContent = Math.round(x);
    document.querySelector('#coord-y').textContent = Math.round(y);
  }
  function moveTo(x, y, duration = 280) {
    cancelAnimationFrame(frame);
    goal = { x, y };
    if (reducedMotion.matches) { pose = { ...goal }; render(pose.x, pose.y); return; }
    const from = { ...pose };
    const start = performance.now();
    const animate = now => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      pose = { x: from.x + (goal.x - from.x) * eased, y: from.y + (goal.y - from.y) * eased };
      render(pose.x, pose.y);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
  }
  function syncSketchMotion() {
    clearTimeout(sketchTimer);
    if (!sketchAutomatic) return;
    if (!motionAllowed() || !sketchVisible) {
      cancelAnimationFrame(frame);
      return;
    }
    sketchTimer = window.setTimeout(() => {
      moveTo(...loopTargets[loopIndex], 1000);
      loopIndex = (loopIndex + 1) % loopTargets.length;
      syncSketchMotion();
    }, 2500);
  }
  function takeSketchControl() {
    sketchAutomatic = false;
    clearTimeout(sketchTimer);
    cancelAnimationFrame(frame);
  }
  function pointToTarget(event) {
    const matrix = scene.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    moveTo(Math.max(-65, Math.min(270, point.x - base.x)), Math.max(25, Math.min(255, base.y - point.y)));
  }
  let dragging = false;
  scene.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    takeSketchControl();
    dragging = true;
    scene.setPointerCapture(event.pointerId);
    pointToTarget(event);
  });
  scene.addEventListener('pointermove', event => { if (dragging) pointToTarget(event); });
  scene.addEventListener('pointerup', () => { dragging = false; });
  scene.addEventListener('pointercancel', () => { dragging = false; });
  scene.addEventListener('lostpointercapture', () => { dragging = false; });
  document.querySelector('#move-target').addEventListener('click', () => {
    takeSketchControl();
    targetIndex = (targetIndex + 1) % targets.length;
    moveTo(...targets[targetIndex]);
    document.querySelector('#robot-status').textContent = `Moved to target ${targetIndex + 1} of ${targets.length}.`;
  });
  document.querySelector('#change-arm').addEventListener('click', () => {
    takeSketchControl();
    morphology = (morphology + 1) % lengths.length;
    render(pose.x, pose.y);
    document.querySelector('#robot-status').textContent = `Arm configuration ${morphology + 1} of ${lengths.length}.`;
  });
  document.querySelector('#robot-controls').hidden = false;
  render(pose.x, pose.y);
  syncMotionButton();
  syncSketchMotion();
  motionButton.addEventListener('click', () => {
    if (!paused) sketchAutomatic = true;
    syncSketchMotion();
  });
  reducedMotion.addEventListener('change', syncSketchMotion);
  document.addEventListener('visibilitychange', syncSketchMotion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      sketchVisible = entry.intersectionRatio >= 0.25;
      syncSketchMotion();
    }, { threshold: 0.25 }).observe(scene);
  }

  // Project index: hover, click, touch, arrow keys and direct URL fragments.
  // Without JS the links lead to the visible project articles.
  const projectLayout = document.querySelector('.project-layout');
  const projectTabs = [...document.querySelectorAll('.project-tab')];
  const projectPanels = projectTabs.map(tab => document.querySelector(tab.getAttribute('href')));
  const projectList = document.querySelector('.project-tabs');
  const narrowProjectLayout = window.matchMedia('(max-width: 760px)');
  const armVideo = document.querySelector('#gen-arm-video');
  const armPlay = document.querySelector('#gen-arm-play');
  const armPanel = armVideo.closest('.project-panel');
  const handButton = document.querySelector('.hand-toggle');
  const handArt = handButton.closest('.hand-art');
  const handPanel = handArt.closest('.project-panel');
  let armVisible = !('IntersectionObserver' in window);
  let armPlaybackEnabled = !reducedMotion.matches;
  let handVisible = !('IntersectionObserver' in window);
  let handAutomatic = true;
  let handTimer;
  let activeProject = -1;

  function syncArmPlayback() {
    const shouldPlay = armPlaybackEnabled && armVisible && !document.hidden &&
      projectPanels[activeProject] === armPanel;
    if (shouldPlay && armVideo.paused) {
      armVideo.play().catch(() => { /* Keep the play button available if autoplay is blocked. */ });
    } else if (!shouldPlay && !armVideo.paused) {
      armVideo.pause();
    }
  }

  function syncHandMotion() {
    clearTimeout(handTimer);
    if (!handAutomatic) return;
    if (!motionAllowed() || !handVisible || projectPanels[activeProject] !== handPanel) {
      handArt.classList.remove('is-grasping');
      return;
    }
    handTimer = window.setTimeout(() => {
      handArt.classList.toggle('is-grasping');
      syncHandMotion();
    }, 1500);
  }

  function selectProject(index) {
    if (index === activeProject || index < 0 || index >= projectTabs.length) return;
    activeProject = index;
    projectTabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = projectPanels[i];
      panel.classList.toggle('is-active', selected);
      panel.setAttribute('aria-hidden', String(!selected));
      panel.inert = !selected;
      panel.tabIndex = selected ? 0 : -1;
      if (!selected) panel.querySelectorAll('details[open]').forEach(detail => { detail.open = false; });
    });
    syncArmPlayback();
    syncHandMotion();
  }
  // Keep the wheel and touch behaviour native. The controls move a group of
  // projects at a time and the indicator follows the visible rows.
  const projectNav = document.querySelector('.project-nav');
  const projectRange = projectNav.querySelector('.project-range');
  const projectTrack = projectNav.querySelector('.project-track');
  const previousProjects = projectNav.querySelector('.project-prev');
  const moreProjects = projectNav.querySelector('.project-next');
  let rows = 0;
  let firstRow = 0;
  let settleProjects;

  function syncProjectRange() {
    const lastStart = projectTabs.length - rows;
    const progress = Math.max(0, Math.min(1,
      projectList.scrollTop / (projectList.scrollHeight - projectList.clientHeight || 1)));
    firstRow = Math.round(progress * lastStart);
    const label = `${firstRow + 1}–${firstRow + rows} of ${projectTabs.length}`;
    if (projectRange.textContent !== label) projectRange.textContent = label;
    projectTrack.style.setProperty('--offset', `${progress * lastStart / rows * 100}%`);
    previousProjects.disabled = firstRow === 0;
    moreProjects.disabled = firstRow === lastStart;
  }

  function moveProjectList(start, smooth) {
    projectList.scrollTo({
      top: projectTabs[start].offsetTop,
      behavior: smooth && motionAllowed() ? 'smooth' : 'instant'
    });
    syncProjectRange();
  }

  function revealProjectTab(index) {
    const start = Math.min(index, Math.max(index - rows + 1, firstRow));
    moveProjectList(start, false);
  }

  function sizeProjectList() {
    rows = Math.min(projectTabs.length, Number(getComputedStyle(projectList).getPropertyValue('--rows')));
    projectNav.hidden = projectTabs.length <= rows;
    projectTrack.style.setProperty('--span', `${100 * rows / projectTabs.length}%`);
    syncProjectRange();
    revealProjectTab(activeProject);
  }

  function pageProjects(direction) {
    const start = Math.max(0, Math.min(projectTabs.length - rows, firstRow + direction * rows));
    selectProject(direction > 0 ? firstRow + rows : start);
    moveProjectList(start, true);
  }
  previousProjects.addEventListener('click', () => pageProjects(-1));
  moreProjects.addEventListener('click', () => pageProjects(1));
  // Wait for the wheel or swipe to settle before aligning the rows. A
  // keyboard jump can then interrupt scrolling without any residual snap.
  projectList.addEventListener('scroll', () => {
    syncProjectRange();
    clearTimeout(settleProjects);
    settleProjects = window.setTimeout(() => {
      if (Math.abs(projectList.scrollTop - projectTabs[firstRow].offsetTop) > 1) {
        moveProjectList(firstRow, true);
      }
      // Keep a visible selection without stealing focus from a keyboard
      // user or replacing an article while someone is using its controls.
      if (!projectLayout.contains(document.activeElement)) {
        selectProject(Math.max(firstRow, Math.min(activeProject, firstRow + rows - 1)));
      }
    }, 100);
  }, { passive: true });
  projectList.setAttribute('role', 'tablist');
  projectList.setAttribute('aria-orientation', 'vertical');
  projectTabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', projectPanels[i].id);
    projectPanels[i].setAttribute('role', 'tabpanel');
    projectPanels[i].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('pointermove', event => {
      // Don't make a touch scroll or passing over the index while reading
      // another project's links unexpectedly hide the focused control.
      const readingPanel = projectPanels.some(panel => panel.contains(document.activeElement));
      if (event.pointerType === 'mouse' && !readingPanel) selectProject(i);
    });
    tab.addEventListener('focus', () => {
      selectProject(i);
      revealProjectTab(i);
    });
    tab.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectProject(i);
      // Preserve a link to the current panel without moving the desktop layout.
      try { history.replaceState(null, '', tab.getAttribute('href')); } catch { /* file:// preview can restrict history. */ }
      if (narrowProjectLayout.matches && event.detail > 0) {
        projectPanels[i].scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      }
    });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowDown') next = (i + 1) % projectTabs.length;
      else if (event.key === 'ArrowUp') next = (i - 1 + projectTabs.length) % projectTabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = projectTabs.length - 1;
      else if (event.key === ' ') { event.preventDefault(); tab.click(); return; }
      else return;
      event.preventDefault();
      projectTabs[next].focus({ preventScroll: true });
    });
  });
  function selectFromHash() {
    const hash = location.hash === '#project-rotormorph' ? '#project-omnimorph' : location.hash;
    const index = projectTabs.findIndex(tab => tab.getAttribute('href') === hash);
    if (index !== -1) {
      selectProject(index);
      revealProjectTab(index);
    }
  }
  projectLayout.classList.add('projects-enhanced');
  selectProject(0);
  sizeProjectList();
  narrowProjectLayout.addEventListener('change', sizeProjectList);
  selectFromHash();
  window.addEventListener('hashchange', selectFromHash);

  armVideo.controls = false;
  armPlay.hidden = false;
  function updateArmPlayButton() {
    const action = armVideo.paused ? 'Play' : 'Pause';
    armPlay.textContent = action;
    armPlay.setAttribute('aria-label', `${action} gen-arm animation`);
  }
  armVideo.addEventListener('play', updateArmPlayButton);
  armVideo.addEventListener('pause', updateArmPlayButton);
  armPlay.addEventListener('click', () => {
    armPlaybackEnabled = armVideo.paused;
    syncArmPlayback();
  });
  reducedMotion.addEventListener('change', () => {
    armPlaybackEnabled = !reducedMotion.matches;
    syncArmPlayback();
  });
  document.addEventListener('visibilitychange', syncArmPlayback);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      armVisible = entry.intersectionRatio >= 0.25;
      syncArmPlayback();
    }, { threshold: 0.25 }).observe(armVideo);
  }

  handButton.hidden = false;
  handButton.addEventListener('click', () => {
    handAutomatic = false;
    syncHandMotion();
    const flexed = handButton.getAttribute('aria-pressed') === 'false';
    handArt.classList.toggle('is-grasping', flexed);
    handButton.setAttribute('aria-pressed', String(flexed));
    handButton.innerHTML = `${flexed ? 'Relax fingers' : 'Flex fingers'} <span aria-hidden="true">↻</span>`;
  });

  motionButton.addEventListener('click', syncHandMotion);
  reducedMotion.addEventListener('change', syncHandMotion);
  document.addEventListener('visibilitychange', syncHandMotion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      handVisible = entry.intersectionRatio >= 0.25;
      syncHandMotion();
    }, { threshold: 0.25 }).observe(handArt);
  }

  const awardHover = window.matchMedia('(min-width: 961px) and (hover: hover)');
  document.querySelectorAll('.achievement').forEach(award => {
    const summary = award.querySelector('summary');
    let hoverOpened = false;
    const dismissHover = () => {
      if (!hoverOpened) return;
      hoverOpened = false;
      award.open = false;
    };
    award.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || !awardHover.matches || award.open) return;
      hoverOpened = true;
      award.open = true;
    });
    award.addEventListener('pointerleave', () => {
      if (!award.contains(document.activeElement)) dismissHover();
    });
    award.addEventListener('focusout', event => {
      if (!award.contains(event.relatedTarget) && !award.matches(':hover')) dismissHover();
    });
    summary.addEventListener('click', event => {
      if (!hoverOpened) return;
      event.preventDefault();
      hoverOpened = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !award.open) return;
      if (!hoverOpened && !award.contains(document.activeElement)) return;
      if (award.contains(document.activeElement)) summary.focus({ preventScroll: true });
      hoverOpened = false;
      award.open = false;
    });
  });

  const copyButton = document.querySelector('#copy-email');
  const copyStatus = document.querySelector('#copy-status');
  const contactEmail = document.querySelector('.email-row a').textContent;
  if (navigator.clipboard?.writeText) {
    copyButton.hidden = false;
    let statusTimer;
    copyButton.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(contactEmail); copyStatus.textContent = 'Email copied.'; }
      catch { copyStatus.textContent = 'Select the email address to copy it.'; }
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { copyStatus.textContent = ''; }, 3500);
    });
  }
  document.querySelector('#year').textContent = new Date().getFullYear();
})();
