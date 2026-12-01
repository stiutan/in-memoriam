export function setUpTitle() {
  const title = document.querySelector(".title");
  const titleParent = title.parentElement;

  const intro = document.querySelector(".intro-container");

  setUpIntroTitle(titleParent, intro);
  scrollToIntroOnClickListener(title, titleParent, intro);
}

function setUpIntroTitle(titleParent, intro) {
  const introTitle = intro.querySelector(".intro-title-placeholder");

  const setTitleOffset = () => {
    if (introTitle.getClientRects().length === 0) return;

    const offset =
      introTitle.getBoundingClientRect().top -
      titleParent.getBoundingClientRect().top;

    titleParent.style.setProperty("--intro-title-offset", `${offset}px`);
  };

  setTitleOffset();
  window.addEventListener("resize", setTitleOffset);
  document.fonts.ready.then(setTitleOffset);
  new ResizeObserver(setTitleOffset).observe(introTitle);
}

// when title is selected, bring back to intro view
function scrollToIntroOnClickListener(title, titleParent, intro) {
  const archive = titleParent.querySelector(".archive-container");

  title.addEventListener("click", () => {
    if (archive.classList.contains("is-active")) {
      titleParent.classList.add("is-exiting-archive");
      archive.classList.remove("is-active");
      title.disabled = true;

      // Keep the archive in view while the intro is restored above it.
      archive.scrollIntoView({ behavior: "instant", block: "start" });
    }

    intro.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
