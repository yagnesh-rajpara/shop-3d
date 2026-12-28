// Zoom with the 3D camera, never with the browser: stretching the finished picture
// (touchpad or touch pinch) looks blocky, narrowing the camera stays sharp.
const WIDE = 62, TIGHT = 14;

export function createZoom(camera, canvas, player) {
  let wanted = WIDE;
  const set = (fov) => { wanted = Math.max(TIGHT, Math.min(WIDE, fov)); };
  const busy = () => !!player._inspect?.active;   // the close-up view has its own zoom

  canvas.style.touchAction = 'none';
  // mouse wheel, two-finger scroll, and touchpad pinch (which arrives as ctrl + wheel)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!player.enabled || busy()) return;
    set(wanted * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)));
  }, { passive: false });
  // a pinch that starts over the buttons must not stretch the page either
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  for (const type of ['gesturestart', 'gesturechange']) addEventListener(type, (e) => e.preventDefault(), { passive: false });

  // Two thumbs on opposite sides are walking and looking; two fingers on one side are a pinch.
  let spread = 0, pinching = false;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    const split = canvas.clientWidth * 0.45;
    pinching = (e.touches[0].clientX < split) === (e.touches[1].clientX < split);
    spread = 0;
    if (pinching) player.dropTouches?.();
  }, { passive: true });
  const apart = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !pinching || !player.enabled || busy()) return;
    e.preventDefault();
    const now = apart(e);
    if (spread) set(wanted * (spread / now));
    spread = now;
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) canvas.addEventListener(type, () => { spread = 0; pinching = false; });

  addEventListener('keydown', (e) => {
    if (!player.enabled || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName) || e.ctrlKey || e.metaKey) return;
    if (e.key === '+' || e.key === '=') set(wanted * 0.8);
    else if (e.key === '-') set(wanted * 1.25);
    else if (e.key === '0') set(WIDE);
  });

  return {
    reset: () => set(WIDE),
    update(dt) {
      const goal = busy() ? WIDE : wanted;
      if (Math.abs(camera.fov - goal) < 0.01) return;
      camera.fov += (goal - camera.fov) * Math.min(1, dt * 12);
      camera.updateProjectionMatrix();
    },
  };
}
