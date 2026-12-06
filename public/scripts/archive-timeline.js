import { isMousePointer } from "./helpers.js";

export function setUpTimelineLine(archivePhotos) {
  const archive = document.querySelector(".archive-container");
  const content = archive.querySelector(".archive-content");
  const line = archive.querySelector(".timeline-line");
  const date = archive.querySelector(".timeline-date");
  const datesById = new Map(
    archivePhotos.map(({ id, timestamp }) => [id, timestamp]),
  );
  const dateFormat = new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const landscape = window.matchMedia("(orientation: landscape)");

  // read the current timeline photos without gallery clones
  function getTimelinePhotos() {
    return content.querySelectorAll(
      ".archive-photos > img:not(.gallery-clone)",
    );
  }

  setUpTimelineEntryFade(archive, content, getTimelinePhotos, [line, date]);

  let pointer = null;

  function updateLine() {
    delete line.dataset.photoId;
    const photos = getTimelinePhotos();
    if (!photos.length || !line.getClientRects().length) return;

    const isLandscape = landscape.matches;

    // figure out where pointer is or default to center of viewport
    const archiveRect = archive.getBoundingClientRect();
    const archiveStart = isLandscape ? archiveRect.left : archiveRect.top;
    const archiveSize = isLandscape ? archiveRect.width : archiveRect.height;

    // figure out start/end of timeline
    const first = photos[0].getBoundingClientRect();
    const last = photos[photos.length - 1].getBoundingClientRect();
    const photosStart = isLandscape ? first.left : first.top;
    const photosEnd = isLandscape ? last.right : last.bottom;

    // clamp position between start-end from origin
    const desired = pointer ?? archiveStart + archiveSize / 2;
    const position = Math.max(photosStart, Math.min(desired, photosEnd));

    for (const photo of photos) {
      const photoRect = photo.getBoundingClientRect();
      const photoStart = isLandscape ? photoRect.left : photoRect.top;
      const photoEnd = isLandscape ? photoRect.right : photoRect.bottom;

      if (position >= photoStart && position <= photoEnd) {
        const photoId = photo.dataset.photoId;
        line.dataset.photoId = photoId;

        const captureDate = archivePhotos.find(
          ({ id }) => id === photoId,
        )?.timestamp;

        if (Number.isFinite(captureDate)) {
          const label = dateFormat.format(captureDate);
          if (date.textContent !== label) {
            date.textContent = label;
            date.dateTime = new Date(captureDate).toISOString().slice(0, 7);
          }
        }
        break;
      }
    }

    archive.style.setProperty(
      "--timeline-line-position",
      `${position - archiveStart}px`,
    );

    if (isLandscape) {
      const gap = 4;
      const labelWidth = date.offsetWidth;
      const visibleLeft = Math.max(0, archiveRect.left);
      const visibleRight = Math.min(
        document.documentElement.clientWidth,
        archiveRect.right,
      );
      const rightOfLine = position + gap;
      const leftOfLine = position - gap - labelWidth;
      const preferredLeft =
        rightOfLine + labelWidth <= visibleRight ? rightOfLine : leftOfLine;
      const labelLeft = Math.max(
        visibleLeft,
        Math.min(preferredLeft, visibleRight - labelWidth),
      );

      date.style.setProperty(
        "--timeline-date-left",
        `${labelLeft - archiveRect.left}px`,
      );
      date.style.setProperty(
        "--timeline-row-top",
        `${first.top - archiveRect.top}px`,
      );
    }
  }

  const centerLine = () => {
    pointer = null;
    updateLine();
  };

  // update indicated photo text on scroll/window changes
  content.addEventListener("scroll", updateLine, { passive: true });
  window.addEventListener("resize", updateLine);
  document.fonts.ready.then(updateLine);

  content.addEventListener("pointermove", (event) => {
    if (!isMousePointer(event)) return;

    pointer = landscape.matches ? event.clientX : event.clientY;
    updateLine();
  });

  // move line to center (default) when changing views / pointer leaves
  content.addEventListener("pointerleave", centerLine);
  landscape.addEventListener("change", centerLine);
  archive.addEventListener("viewready", centerLine);
  archive.addEventListener("photocatalogchange", updateLine);
  archive.addEventListener("archivezoomchange", updateLine);
}

function setUpTimelineEntryFade(archive, content, getTimelinePhotos, elements) {
  const awaitedFades = new WeakSet();
  let waitingForPhotos = false;
  let checkFrame = null;
  let entryFades = [];

  function scheduleCheck() {
    if (waitingForPhotos && checkFrame === null) {
      checkFrame = requestAnimationFrame(revealTimeline);
    }
  }

  function revealTimeline() {
    checkFrame = null;
    if (!waitingForPhotos || !archive.classList.contains("is-active")) return;
    if (content.querySelector("img.is-selected")) return;

    const viewport = content.getBoundingClientRect();
    const visiblePhotos = Array.from(getTimelinePhotos()).filter((photo) => {
      const rect = photo.getBoundingClientRect();
      return (
        rect.right > viewport.left &&
        rect.left < viewport.right &&
        rect.bottom > viewport.top &&
        rect.top < viewport.bottom
      );
    });

    if (
      visiblePhotos.some(
        (photo) => !photo.hasAttribute("src") && !photo.dataset.renderFailed,
      )
    ) {
      return;
    }

    const activeFades = visiblePhotos.flatMap((photo) =>
      photo
        .getAnimations()
        .filter(
          (animation) =>
            (animation.id === "archive-fade" ||
              animation.id === "photo-decay-fade") &&
            animation.playState !== "finished" &&
            animation.playState !== "idle",
        ),
    );

    if (activeFades.length) {
      for (const animation of activeFades) {
        if (awaitedFades.has(animation)) continue;
        awaitedFades.add(animation);
        animation.finished.then(scheduleCheck, scheduleCheck);
      }
      return;
    }

    waitingForPhotos = false;
    entryFades = elements.map((element) => {
      element.style.removeProperty("opacity");
      return element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        easing: "ease-out",
      });
    });
  }

  archive.addEventListener("viewready", () => {
    for (const animation of entryFades) animation.cancel();
    entryFades = [];
    for (const element of elements) element.style.opacity = "0";

    waitingForPhotos =
      archive.querySelector('[data-view="timeline"].is-selected') !== null;
    scheduleCheck();
  });

  archive.addEventListener("photorendered", scheduleCheck);
  archive.addEventListener("archivezoomchange", scheduleCheck);
  content.addEventListener("scroll", scheduleCheck, { passive: true });
  content.addEventListener("click", scheduleCheck);
  window.addEventListener("resize", scheduleCheck);
}
