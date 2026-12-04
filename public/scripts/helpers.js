export function isMousePointer(event) {
  return event.pointerType === "mouse";
}

export function getFocusedPhotoBounds(content) {
  return {
    maxWidth: content.clientWidth * 0.7,
    maxHeight: content.clientHeight * 0.55,
  };
}
