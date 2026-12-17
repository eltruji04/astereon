/**
 * Turns mouse, touch and keyboard input on the sky into two simple
 * actions: drag (move the view) and zoom.
 *
 * Pointer events work the same for mouse, finger and pen, so one code path
 * covers the Mac and the phone. Each finger is a separate pointer with its
 * own id: one pointer = drag, two pointers = pinch to zoom.
 *
 * @param {HTMLElement} element the sky canvas
 * @param {object} handlers
 * @param {(dx: number, dy: number) => void} handlers.onDrag movement in CSS pixels
 * @param {(factor: number) => void} handlers.onZoom > 1 zooms in, < 1 zooms out
 * @param {(point: {x: number, y: number}) => void} handlers.onTap a short touch
 *   or click that barely moved, in CSS pixels relative to the element
 */
export function attachGestures(element, { onDrag, onZoom, onTap }) {
  /** Active pointers: id -> last position */
  const pointers = new Map();

  // A tap is one pointer that goes down and up quickly without moving much.
  const TAP_MAX_MOVE_PX = 8;
  const TAP_MAX_MS = 500;
  let gesture = null; // { startX, startY, startTime, moved, multi }

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  element.addEventListener("pointerdown", (event) => {
    // Keep receiving this pointer's moves even if it leaves the canvas
    element.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      gesture = {
        startX: event.clientX,
        startY: event.clientY,
        startTime: event.timeStamp,
        moved: 0,
        multi: false,
      };
    } else if (gesture) {
      gesture.multi = true; // a second finger: this is a pinch, not a tap
    }
  });

  element.addEventListener("pointermove", (event) => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return; // mouse moving without a button pressed

    const current = { x: event.clientX, y: event.clientY };
    if (gesture) {
      gesture.moved = Math.max(
        gesture.moved,
        Math.hypot(current.x - gesture.startX, current.y - gesture.startY),
      );
    }

    if (pointers.size === 1) {
      onDrag(current.x - previous.x, current.y - previous.y);
    } else if (pointers.size === 2) {
      const [otherId, other] = [...pointers].find(([id]) => id !== event.pointerId);
      // Pinch: the change in distance between the fingers is the zoom
      const before = distance(previous, other);
      const after = distance(current, other);
      if (before > 0) onZoom(after / before);
      // Moving both fingers together also drags (half, since one finger moved)
      const midBefore = midpoint(previous, other);
      const midAfter = midpoint(current, pointers.get(otherId));
      onDrag(midAfter.x - midBefore.x, midAfter.y - midBefore.y);
    }

    pointers.set(event.pointerId, current);
  });

  element.addEventListener("pointerup", (event) => {
    pointers.delete(event.pointerId);
    const isTap =
      gesture &&
      pointers.size === 0 &&
      !gesture.multi &&
      gesture.moved <= TAP_MAX_MOVE_PX &&
      event.timeStamp - gesture.startTime <= TAP_MAX_MS;
    if (isTap) {
      const box = element.getBoundingClientRect();
      onTap({ x: event.clientX - box.left, y: event.clientY - box.top });
    }
    if (pointers.size === 0) gesture = null;
  });
  element.addEventListener("pointercancel", (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size === 0) gesture = null;
  });

  // Mouse wheel and trackpad pinch (the browser reports a pinch as a wheel
  // event with ctrlKey). passive: false lets us stop the page from zooming.
  element.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const sensitivity = event.ctrlKey ? 0.01 : 0.0015;
      onZoom(Math.exp(-event.deltaY * sensitivity));
    },
    { passive: false },
  );

  // Keyboard: arrows move the view, + and − zoom (useful on the Mac).
  window.addEventListener("keydown", (event) => {
    const step = 40; // pixels, as if dragging
    const actions = {
      ArrowLeft: () => onDrag(step, 0),
      ArrowRight: () => onDrag(-step, 0),
      ArrowUp: () => onDrag(0, step),
      ArrowDown: () => onDrag(0, -step),
      "+": () => onZoom(1.25),
      "=": () => onZoom(1.25),
      "-": () => onZoom(0.8),
    };
    const action = actions[event.key];
    if (!action || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    action();
  });
}
