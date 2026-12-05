import { setUpIntro } from "./intro.js";
import { setUpTitle } from "./title.js";
import { setUpMenu } from "./menu.js";
import { setUpArchive } from "./archive.js";
import { setUpPreviewPhoto } from "./photo-preview.js";

const skipIntro = false;

if (skipIntro) {
  document.querySelector(".archive-container").classList.add("is-active");
  document.querySelector(".title").style.removeProperty("visibility");
} else {
  setUpTitle();
  setUpIntro();
}

setUpMenu();
setUpArchive();
setUpPreviewPhoto();
