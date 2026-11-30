export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 3;

export function bindPlanetInput(canvas, { rotate, zoom, interact }) {
  const pointers = new Map();
  const events = new AbortController();
  const { signal } = events;

  function pinchDistance() {
    const [first, second] = pointers.values();
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  const arrowSteps = new Map([
    ['ArrowLeft', [-24, 0]], ['ArrowRight', [24, 0]],
    ['ArrowUp', [0, -24]], ['ArrowDown', [0, 24]]
  ]);
  canvas.addEventListener('keydown', event => {
    const step = arrowSteps.get(event.key);
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    interact();
    rotate(...step);
  }, { signal });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size === 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    interact();
  }, { signal });

  canvas.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const pinchStart = pointers.size === 2 ? pinchDistance() : 0;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.x = event.clientX;
    previous.y = event.clientY;
    interact();
    if (pointers.size === 2) {
      if (pinchStart > 1) zoom(pinchDistance() / pinchStart);
    } else {
      rotate(dx, dy);
    }
  }, { signal });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (pointers.delete(event.pointerId)) interact();
    }, { signal });
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    interact();
    zoom(Math.exp(-event.deltaY * unit * 0.0017));
  }, { passive: false, signal });

  return {
    get active() { return pointers.size > 0; },
    clear() { pointers.clear(); },
    dispose() { events.abort(); }
  };
}
