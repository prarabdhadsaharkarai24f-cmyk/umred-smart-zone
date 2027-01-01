/* Umred Smart Zone — Lightweight 3D layer (CSS transform-based, zero deps) */
(function () {
  'use strict';

  const MAX_TILT = 8; // degrees
  const PERSPECTIVE = 900;

  function applyTilt(el) {
    if (el.__tiltBound) return;
    el.__tiltBound = true;
    el.style.transformStyle = 'preserve-3d';
    let rect = null;
    function onEnter() { rect = el.getBoundingClientRect(); }
    function onMove(e) {
      if (!rect) rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rx = (-y * MAX_TILT).toFixed(2);
      const ry = (x * MAX_TILT).toFixed(2);
      el.style.transform = `perspective(${PERSPECTIVE}px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(6px)`;
      el.style.transition = 'transform 0.1s ease-out';
    }
    function onLeave() {
      rect = null;
      el.style.transform = `perspective(${PERSPECTIVE}px) rotateX(0deg) rotateY(0deg) translateZ(0)`;
      el.style.transition = 'transform 0.4s cubic-bezier(0.22,1,0.36,1)';
    }
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
  }

  function initTilt() {
    document.querySelectorAll('.tilt-3d, .glass-panel, .card, .kpi-card, .citizen-card, .task-card, .exec-kpi-card, .dept-card').forEach(applyTilt);
  }

  // 3D parallax depth on scroll (subtle)
  let ticking = false;
  function updateParallax() {
    const y = window.scrollY || 0;
    document.querySelectorAll('.parallax-3d').forEach((el, i) => {
      const depth = parseFloat(el.getAttribute('data-depth') || '0.05');
      el.style.transform = `translate3d(0, ${-(y * depth).toFixed(1)}px, 0)`;
    });
    ticking = false;
  }
  function requestTick() {
    if (!ticking) { requestAnimationFrame(updateParallax); ticking = true; }
  }
  window.addEventListener('scroll', requestTick, { passive: true });

  // 3D floating orbs background (canvas-free, CSS 3D)
  function injectOrbs() {
    if (document.querySelector('.orb-3d-layer')) return;
    const layer = document.createElement('div');
    layer.className = 'orb-3d-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = `
      <div class="orb-3d o1"></div>
      <div class="orb-3d o2"></div>
      <div class="orb-3d o3"></div>
      <div class="orb-3d o4"></div>
    `;
    document.body.insertBefore(layer, document.body.firstChild);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTilt();
    injectOrbs();
    // Re-bind after view switches / dynamic renders
    const obs = new MutationObserver(() => initTilt());
    obs.observe(document.body, { childList: true, subtree: true });
    updateParallax();
  });

  // Respect reduced motion
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // disable tilt
    window.__3D_DISABLED__ = true;
  }

  window.UMRED_3D = { initTilt };
})();
