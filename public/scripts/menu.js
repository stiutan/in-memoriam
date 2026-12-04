export function setUpMenu() {
  setUpMenus();
  setUpOptionContainers();
}

function setUpMenus() {
  const menus = document.querySelectorAll(".menu");
  menus.forEach((menu) => {
    const title = menu.querySelector(".menu-title");
    title.addEventListener("click", () => {
      const shouldOpen = !menu.classList.contains("is-open");
      menus.forEach((item) =>
        item.classList.toggle("is-open", item === menu && shouldOpen),
      );
    });
  });

  setUpMenuReset(menus);
}

function setUpMenuReset(menus) {
  const closeMenus = () =>
    menus.forEach((menu) => menu.classList.remove("is-open"));

  // on non-menu click events, reset menus
  document.addEventListener("click", (event) => {
    // check if clicked item is menu or children
    if (!event.target.closest(".menu")) {
      closeMenus();
    }
  });

  // on scroll events, reset menus
  document.addEventListener("scroll", closeMenus, {
    // this should include scrolling through gallery
    capture: true,
  });
}

function setUpOptionContainers() {
  const optionContainers = document.querySelectorAll(".menu-option-container");
  optionContainers.forEach((optionContainer) => {
    const options = optionContainer.querySelectorAll("[data-view], [data-rate]");
    options.forEach((option) => {
      option.addEventListener("click", () =>
        toggleOptionIsSelected(options, option),
      );
    });
  });
}

function toggleOptionIsSelected(options, thisOption) {
  const viewChanged =
    thisOption.matches("[data-view]") &&
    !thisOption.classList.contains("is-selected");

  const rateChanged =
    thisOption.matches("[data-rate]") &&
    !thisOption.classList.contains("is-selected");

  options.forEach((option) => {
    option.classList.toggle("is-selected", option === thisOption);
  });

  if (viewChanged) {
    thisOption.dispatchEvent(new Event("viewchange", { bubbles: true }));
  }

  if (rateChanged) {
    thisOption.dispatchEvent(new Event("ratechange", { bubbles: true }));
  }
}
