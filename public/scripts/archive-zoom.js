const zoomLevels = [
  { label: "overview", scale: 0.6 },
  { label: "browse", scale: 1 },
  { label: "closer", scale: 1.5 },
];

export function setUpArchiveZoom(content, isGalleryViewSelected, landscape, stopPanning) {
  const archive = content.closest(".archive-container");
  const photos = content.querySelector(".archive-photos");
  const controls = archive.querySelector(".archive-zoom");
  const zoomOut = controls.querySelector('[data-zoom="-1"]');
  const zoomIn = controls.querySelector('[data-zoom="1"]');
  const label = controls.querySelector("span");
  let level = 1;
  let currentScale = zoomLevels[level].scale;
  let zoomFrame;
  let finishZoom;
  let lastWheelZoom = -Infinity;
  let pinchDistance = 0;

  function canZoom() {
    return archive.classList.contains("is-active") &&
      !photos.querySelector("img.is-selected");
  }

  function changeZoom(direction, x, y) {
    const next = Math.max(0, Math.min(zoomLevels.length - 1, level + direction));
    if (next === level || !canZoom()) return;

    stopPanning();
    const viewport = content.getBoundingClientRect();
    const anchorX = x ?? viewport.left + content.clientWidth / 2;
    const anchorY = y ?? viewport.top + content.clientHeight / 2;
    const gallery = isGalleryViewSelected();
    const moveX = gallery || landscape.matches;
    const moveY = gallery || !landscape.matches;
    const anchor = findAnchor(photos, anchorX, anchorY, moveX, moveY);

    cancelAnimationFrame(zoomFrame);
    const startScale = currentScale;
    const startTime = performance.now();
    const duration = 320;
    level = next;
    const { scale, label: name } = zoomLevels[level];
    label.textContent = name;
    zoomOut.disabled = level === 0;
    zoomIn.disabled = level === zoomLevels.length - 1;

    function animate(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - progress) ** 3;
      currentScale = startScale + (scale - startScale) * eased;
      archive.style.setProperty("--archive-zoom", currentScale);

      if (anchor) {
        const rect = anchor.photo.getBoundingClientRect();
        if (moveX) content.scrollLeft += rect.left + rect.width * anchor.x - anchorX;
        if (moveY) content.scrollTop += rect.top + rect.height * anchor.y - anchorY;
      }

      if (progress < 1) {
        zoomFrame = requestAnimationFrame(animate);
      } else {
        zoomFrame = undefined;
        finishZoom = undefined;
        archive.dispatchEvent(new Event("archivezoomchange"));
      }
    }

    finishZoom = () => {
      cancelAnimationFrame(zoomFrame);
      animate(startTime + duration);
    };
    zoomFrame = requestAnimationFrame(animate);
  }

  zoomOut.addEventListener("click", () => changeZoom(-1));
  zoomIn.addEventListener("click", () => changeZoom(1));
  content.addEventListener("pointerdown", () => finishZoom?.(), { capture: true });
  content.addEventListener("wheel", (event) => {
    if (!event.metaKey && !event.ctrlKey) {
      finishZoom?.();
    }
  }, { capture: true, passive: true });

  content.addEventListener("wheel", (event) => {
    if ((!event.metaKey && !event.ctrlKey) || !event.deltaY ||
        !event.cancelable || !canZoom()) return;

    event.preventDefault();
    if (event.timeStamp - lastWheelZoom < 240) return;

    lastWheelZoom = event.timeStamp;
    changeZoom(-Math.sign(event.deltaY), event.clientX, event.clientY);
  }, { passive: false });

  content.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 2 || !canZoom()) return;

    stopPanning();
    pinchDistance = getPinchDistance(event.touches);
  }, { passive: true });

  content.addEventListener("touchmove", (event) => {
    if (event.touches.length !== 2 || !pinchDistance || !canZoom()) return;

    event.preventDefault();
    const distance = getPinchDistance(event.touches);
    const ratio = distance / pinchDistance;
    if (ratio > 0.8 && ratio < 1.25) return;

    const [first, second] = event.touches;
    changeZoom(
      ratio >= 1.25 ? 1 : -1,
      (first.clientX + second.clientX) / 2,
      (first.clientY + second.clientY) / 2,
    );
    pinchDistance = distance;
  }, { passive: false });

  function endPinch() {
    pinchDistance = 0;
  }

  content.addEventListener("touchend", endPinch);
  content.addEventListener("touchcancel", endPinch);
}

function getPinchDistance([first, second]) {
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
}

function findAnchor(photos, x, y, useX, useY) {
  let anchor;
  let shortestDistance = Infinity;
  for (const photo of photos.querySelectorAll("img")) {
    const rect = photo.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;

    const distance = Math.hypot(
      useX ? Math.max(rect.left - x, x - rect.right, 0) : 0,
      useY ? Math.max(rect.top - y, y - rect.bottom, 0) : 0,
    );
    if (distance >= shortestDistance) continue;

    shortestDistance = distance;
    anchor = { photo, x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height };
    if (distance === 0) break;
  }
  return anchor;
}
