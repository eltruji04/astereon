/**
 * Keeps a canvas sharp and sized to its box on screen.
 *
 * Phones have more real pixels than the CSS pixels the page uses
 * (window.devicePixelRatio, often 2 or 3). If the canvas only had as many
 * pixels as CSS pixels, the browser would stretch it and stars would look
 * blurry. So the canvas gets width × ratio real pixels, and the drawing
 * context is scaled by the same ratio: drawing code can keep using CSS
 * pixels and still gets every real pixel.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {(ctx: CanvasRenderingContext2D, size: {width: number, height: number}) => void} draw
 *   Called with the size in CSS pixels every time the canvas changes size.
 * @returns {{redraw: () => void}} redraw: draws again without resizing
 *   (for example when the data or the time change)
 */
export function setupCanvas(canvas, draw) {
  const ctx = canvas.getContext("2d");
  let size = { width: 0, height: 0 };

  function resize() {
    const pixelRatio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    // Changing width/height clears the canvas, so everything is drawn again.
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    size = { width, height };
    draw(ctx, size);
  }

  // Draw right away, then again whenever the canvas changes size:
  // rotating the phone, resizing the window, browser zoom.
  resize();
  new ResizeObserver(resize).observe(canvas);

  return { redraw: () => draw(ctx, size) };
}
