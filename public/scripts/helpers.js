export function isMousePointer(event) {
  return event.pointerType === "mouse";
}

export function getFocusedPhotoBounds(content) {
  return {
    maxWidth: content.clientWidth * 0.7,
    maxHeight: content.clientHeight * 0.55,
  };
}

// fit an image within its longest edge without upscaling
export function fitWithinMaxEdge(width, height, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function hasIsoDateFormat(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
}

export function isValidCalendarDate(date) {
  const timestamp = Date.parse(date);
  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === date
  );
}
