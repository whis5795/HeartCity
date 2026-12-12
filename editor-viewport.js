const zoomSteps = [1, 1.5, 2, 3, 4, 6, 8];
const maxZoom = zoomSteps.at(-1);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const center = { x: .5, y: .5 };
const zoomLabel = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

export function mountEditorViewport({ viewport, stage, controls, camera, tool, beginStroke, moveStroke, endStroke, hover }) {
  const output = controls.querySelector('output');
  const minus = controls.querySelector('[data-zoom="out"]');
  const plus = controls.querySelector('[data-zoom="in"]');
  const reset = controls.querySelector('[data-zoom="reset"]');
  const touches = new Map();
  let pointer = null;
  let pinch = null;

  function render() {
    const edge = .5 / camera.scale;
    camera.x = clamp(camera.x, edge, 1 - edge);
    camera.y = clamp(camera.y, edge, 1 - edge);
    const x = (center.x - camera.x * camera.scale) * 100;
    const y = (center.y - camera.y * camera.scale) * 100;
    stage.style.transform = 'translate(' + x + '%, ' + y + '%) scale(' + camera.scale + ')';
    stage.style.setProperty('--grid-line', 1 / camera.scale + 'px');
    const label = zoomLabel.format(camera.scale) + '×';
    if (output.value !== label) output.value = label;
    minus.disabled = reset.disabled = camera.scale <= 1;
    plus.disabled = camera.scale >= maxZoom;
  }

  function position(event) {
    const rect = viewport.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - viewport.clientLeft) / viewport.clientWidth,
      y: (event.clientY - rect.top - viewport.clientTop) / viewport.clientHeight,
    };
  }

  function artPosition(point) {
    return {
      x: camera.x + (point.x - center.x) / camera.scale,
      y: camera.y + (point.y - center.y) / camera.scale,
    };
  }

  function focusAt(scale, point, anchor = artPosition(point)) {
    camera.scale = clamp(scale, 1, maxZoom);
    camera.x = anchor.x - (point.x - center.x) / camera.scale;
    camera.y = anchor.y - (point.y - center.y) / camera.scale;
    render();
  }

  function zoomByStep(direction) {
    const scale = direction > 0
      ? zoomSteps.find(step => step > camera.scale)
      : zoomSteps.findLast(step => step < camera.scale);
    if (scale !== undefined) focusAt(scale, center);
  }

  function resetZoom() {
    focusAt(1, center, center);
  }

  function shift(x, y) {
    camera.x += x / camera.scale;
    camera.y += y / camera.scale;
    render();
  }

  function pinchMeasure() {
    const [first, second] = touches.values();
    return {
      point: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      distance: Math.max(.001, Math.hypot(first.x - second.x, first.y - second.y)),
    };
  }

  function startPinch() {
    const { point, distance } = pinchMeasure();
    pinch = { scale: camera.scale, distance, anchor: artPosition(point) };
  }

  function stopPointer(commit) {
    const drawing = pointer?.mode === 'draw';
    pointer = null;
    if (drawing) endStroke(commit);
    viewport.classList.remove('is-panning');
  }

  minus.addEventListener('click', () => zoomByStep(-1));
  plus.addEventListener('click', () => zoomByStep(1));
  reset.addEventListener('click', resetZoom);

  viewport.addEventListener('wheel', event => {
    if (!event.deltaY) return;
    event.preventDefault();
    if (pointer || pinch) return;
    const sensitivity = event.deltaMode === 0 ? .0025 : .12;
    focusAt(camera.scale * Math.exp(-event.deltaY * sensitivity), position(event));
  }, { passive: false });

  const arrows = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
  viewport.addEventListener('keydown', event => {
    if (pointer || pinch || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === '+' || event.key === '=') zoomByStep(1);
    else if (event.key === '-' || event.key === '−') zoomByStep(-1);
    else if (event.key === '0') resetZoom();
    else if (arrows[event.key]) shift(...arrows[event.key]);
    else return;
    event.preventDefault();
  });

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const point = position(event);
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, point);
      if (touches.size >= 2) {
        event.preventDefault();
        viewport.setPointerCapture(event.pointerId);
        if (touches.size === 2) {
          stopPointer(false);
          startPinch();
        }
        return;
      }
    }
    if (pointer || pinch) return;
    event.preventDefault();
    viewport.focus({ preventScroll: true });
    viewport.setPointerCapture(event.pointerId);
    const mode = tool() === 'pan' ? 'pan' : 'draw';
    pointer = { id: event.pointerId, mode, last: point };
    if (mode === 'pan') viewport.classList.add('is-panning');
    else beginStroke(artPosition(point));
  });

  viewport.addEventListener('pointermove', event => {
    const point = position(event);
    if (touches.has(event.pointerId)) {
      touches.set(event.pointerId, point);
      if (pinch) {
        const current = pinchMeasure();
        focusAt(pinch.scale * current.distance / pinch.distance, current.point, pinch.anchor);
        return;
      }
    }
    if (!pointer && !pinch && event.pointerType !== 'touch') hover(artPosition(point));
    if (pointer?.id !== event.pointerId) return;
    if (pointer.mode === 'pan') shift(pointer.last.x - point.x, pointer.last.y - point.y);
    else moveStroke(artPosition({ x:clamp(point.x,0,1), y:clamp(point.y,0,1) }));
    pointer.last = point;
  });

  function release(event) {
    if (pointer?.id === event.pointerId) stopPointer(event.type === 'pointerup');
    if (touches.delete(event.pointerId) && pinch) {
      if (touches.size >= 2) startPinch();
      else pinch = null;
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(event, release);
  }

  render();
  return () => {
    stopPointer(false);
    touches.clear();
    pinch = null;
  };
}

export function lassoPath(points, closed) {
  const path = new Path2D();
  path.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) path.lineTo(point.x, point.y);
  if (closed) path.closePath();
  return path;
}

export function lassoRegion(points, size) {
  let minX = size, minY = size, maxX = 0, maxY = 0;
  for (const point of points) {
    minX = Math.min(point.x, minX);
    minY = Math.min(point.y, minY);
    maxX = Math.max(point.x, maxX);
    maxY = Math.max(point.y, maxY);
  }
  const x = clamp(Math.floor(minX), 0, size - 1);
  const y = clamp(Math.floor(minY), 0, size - 1);
  const width = clamp(Math.ceil(maxX) - x, 1, size - x);
  const height = clamp(Math.ceil(maxY) - y, 1, size - y);
  if (points.length >= 3 && width > 1 && height > 1) {
    return { x, y, width, height, path: lassoPath(points, true) };
  }
  const path = new Path2D();
  path.rect(x, y, 1, 1);
  return { x, y, width: 1, height: 1, path };
}
