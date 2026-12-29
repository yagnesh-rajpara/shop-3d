// A turning view made from photos of the real piece, taken all round it.
// It turns by itself until it is touched; then it follows the finger or mouse.
export function createSpin(box) {
  const image = new Image();
  image.alt = '';
  image.draggable = false;
  box.append(image);
  box.style.touchAction = 'pan-y';          // sideways drags turn the piece, up and down still scrolls
  let frames = [], index = 0, timer = 0, from = null;

  const show = (i) => {
    index = ((i % frames.length) + frames.length) % frames.length;
    image.src = frames[index];
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  box.addEventListener('pointerdown', (e) => {
    stop();
    from = { x: e.clientX, index };
    box.setPointerCapture?.(e.pointerId);
  });
  box.addEventListener('pointermove', (e) => {
    // one full turn for a drag across the whole box
    if (from) show(from.index + Math.round(((from.x - e.clientX) / box.clientWidth) * frames.length));
  });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => { from = null; });

  return {
    open(urls) {
      stop();
      frames = urls;
      for (const url of urls) new Image().src = url;       // fetched ahead, so turning does not flicker
      show(0);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(index + 1), 4800 / urls.length);
    },
    close: stop,
  };
}
