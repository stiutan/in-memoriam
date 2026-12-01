import { setUpArchiveNewView } from "./archive.js";

export function setUpIntro() {
  // always scroll to top on reload
  history.scrollRestoration = "manual";
  window.scrollTo({ top: 0, behavior: "instant" });

  setUpIntroImages();
  setUpIntroAutoExit();
}

function setUpIntroImages() {
  const images = document.querySelectorAll(".intro-image");

  let current = Math.floor(Math.random() * images.length);
  let stackDepth = 0;

  if (current > 0) {
    // if randomized first image is not image-1, then update
    images[0].classList.remove("is-stacked", "is-visible");
    images[current].classList.add("is-stacked", "is-visible");
  }

  setInterval(() => {
    images[current].classList.remove("is-visible");

    current = (current + 1) % images.length;
    stackDepth++;

    const image = images[current];
    image.style.zIndex = stackDepth;
    image.classList.add("is-stacked", "is-visible");
  }, 5000);
}

function setUpIntroAutoExit() {
  const title = document.querySelector(".title");
  const archive = document.querySelector(".archive-container");
  const page = archive.parentElement;
  let prevY = window.scrollY;

  // when user scrolls through 1/4 of intro, we auto scroll to digitla archive
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const threshold = Math.min(window.innerHeight / 4, 180);
    const hasReachedThreshold = prevY < threshold && y >= threshold;
    prevY = y;

    if (archive.classList.contains("is-active")) return;

    if (page.classList.contains("is-exiting-archive")) {
      if (y <= 1) page.classList.remove("is-exiting-archive");
      return;
    }

    const isArchiveFullyInView = archive.getBoundingClientRect().top <= 1;
    if (isArchiveFullyInView) {
      archive.classList.add("is-active");
      title.disabled = false;
      setUpArchiveNewView();
    } else if (hasReachedThreshold) {
      archive.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}
