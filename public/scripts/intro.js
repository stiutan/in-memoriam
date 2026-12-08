import { setUpArchiveNewView } from "./archive.js";
import { isMousePointer } from "./helpers.js";
import { scrambleWord } from "./decays/caption.js";
import { animateScramble } from "./vendor/text-scramble.js";

export function setUpIntro() {
  // always scroll to top on reload
  history.scrollRestoration = "manual";
  window.scrollTo({ top: 0, behavior: "instant" });

  setUpIntroImages();
  setUpIntroScramble();
  setUpIntroAutoExit();
}

// scramble the intro word briefly and restore it before the next cycle
function setUpIntroScramble() {
  const word = document.querySelector(".intro-decaying");
  const archive = document.querySelector(".archive-container");
  const original = word.textContent;
  let animation;
  let holdTimer;

  setInterval(() => {
    if (animation || archive.classList.contains("is-active")) return;

    animation = animateScramble(word, scrambleWord(original, Math.random));
    animation.then(() => {
      if (!animation || archive.classList.contains("is-active")) return;

      holdTimer = setTimeout(() => {
        animation = animateScramble(word, original);
        animation.then(() => {
          animation = undefined;
        });
      }, 600);
    });
  }, 4000);

  new MutationObserver(() => {
    if (!archive.classList.contains("is-active")) return;

    clearTimeout(holdTimer);
    animation?.kill();
    animation = undefined;
    word.textContent = original;
  }).observe(archive, { attributes: true, attributeFilter: ["class"] });
}

function setUpIntroImages() {
  const imageFrame = document.querySelector(".intro-image-container");
  const images = imageFrame.querySelectorAll(".intro-image");
  const desktop = window.matchMedia("(min-width: 992px)");

  let current = Math.floor(Math.random() * images.length);
  let stackDepth = 1;

  images.forEach((image, index) => {
    image.classList.add("is-stacked");
    image.classList.toggle("is-visible", index === current);
  });
  images[current].style.zIndex = stackDepth;

  function updateImageMotion() {
    const scrollDistance = Math.min(window.innerHeight * 0.4, 280);
    const progress = Math.max(0, Math.min(window.scrollY / scrollDistance, 1));

    if (!desktop.matches) {
      const frameHeight = imageFrame.clientHeight;
      const { paddingTop } = getComputedStyle(imageFrame.parentElement);
      const frameTop = imageFrame.getBoundingClientRect().top;
      const followOffset = Math.max(
        0,
        Number.parseFloat(paddingTop) - frameTop,
      );
      const zoom = 1 + 0.25 * progress;

      images.forEach((image) => {
        const roomBelow = Math.max(0, frameHeight - image.offsetHeight * zoom);
        const y = Math.min(followOffset, roomBelow);
        image.style.scale = progress > 0 ? zoom : "";
        image.style.translate = y > 0 ? `0 ${y}px` : "";
      });
      return;
    }

    images.forEach((image, index) => {
      if (progress === 0) {
        image.style.translate = "";
        return;
      }

      const angle = (index / images.length) * Math.PI * 2;
      const x = Math.cos(angle) * 224 * progress;
      const y = Math.sin(angle) * 116 * progress;
      image.style.translate = `${x}px ${y}px`;
    });
  }

  function updateImageLayout() {
    imageFrame.style.overflow = desktop.matches ? "" : "clip";
    images.forEach((image) => {
      image.style.scale = "";
      image.style.transformOrigin = desktop.matches ? "" : "top center";
    });
    updateImageMotion();
  }

  updateImageLayout();
  window.addEventListener("scroll", updateImageMotion, { passive: true });
  window.addEventListener("resize", updateImageMotion);
  desktop.addEventListener("change", updateImageLayout);

  setInterval(() => {
    images[current].classList.remove("is-visible");

    current = (current + 1) % images.length;
    stackDepth++;

    const image = images[current];
    image.style.zIndex = stackDepth;
    image.classList.add("is-visible");
  }, 5000);
}

function setUpIntroAutoExit() {
  const title = document.querySelector(".title");
  const archive = document.querySelector(".archive-container");
  const page = archive.parentElement;
  const intro = page.querySelector(".intro-container");
  let prevY = window.scrollY;
  let drag = null;
  let archiveEntryTimer;

  const getExitThreshold = () =>
    Math.min(Math.ceil(window.innerHeight / 4), 180);

  intro.style.cursor = "grab";
  intro.addEventListener("pointerdown", (event) => {
    if (!isMousePointer(event) || event.button !== 0) return;
    if (
      window.scrollY >= getExitThreshold() ||
      page.classList.contains("is-exiting-archive")
    )
      return;

    event.preventDefault();
    intro.setPointerCapture(event.pointerId);
    intro.style.cursor = "grabbing";
    drag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startScrollY: window.scrollY,
    };
  });

  intro.addEventListener("pointermove", (event) => {
    if (drag?.pointerId !== event.pointerId) return;

    const distance = drag.startY - event.clientY;
    const top = Math.max(
      0,
      Math.min(drag.startScrollY + distance, getExitThreshold()),
    );
    window.scrollTo({ top, behavior: "instant" });
  });

  intro.addEventListener("lostpointercapture", () => {
    drag = null;
    intro.style.cursor = "grab";
  });

  function enterArchive() {
    clearTimeout(archiveEntryTimer);
    archiveEntryTimer = undefined;
    if (archive.classList.contains("is-active") ||
        page.classList.contains("is-exiting-archive")) return;

    archive.classList.add("is-active");
    title.disabled = false;
    setUpArchiveNewView();
  }

  // Mobile browser chrome can change the scroll limit during the smooth scroll.
  function updateArchiveEntry() {
    const y = window.scrollY;
    const threshold = getExitThreshold();
    const hasReachedThreshold = prevY < threshold && y >= threshold;
    prevY = y;

    if (archive.classList.contains("is-active")) return;

    if (page.classList.contains("is-exiting-archive")) {
      if (y <= 1) page.classList.remove("is-exiting-archive");
      return;
    }

    const isArchiveFullyInView = archive.getBoundingClientRect().top <= 1;
    if (isArchiveFullyInView) {
      enterArchive();
    } else if (hasReachedThreshold && archiveEntryTimer === undefined) {
      drag = null;
      archive.scrollIntoView({ behavior: "smooth", block: "start" });
      archiveEntryTimer = setTimeout(() => {
        archiveEntryTimer = undefined;
        if (window.scrollY >= getExitThreshold()) enterArchive();
      }, 700);
    }
  }

  window.addEventListener("scroll", updateArchiveEntry, { passive: true });
  window.visualViewport?.addEventListener("resize", updateArchiveEntry);
}
