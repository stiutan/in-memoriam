import { setUpIntro } from "./intro.js";
import { setUpTitle } from "./title.js";
import { setUpMenu } from "./menu.js";
import { setUpArchive } from "./archive.js";
import { setUpPreviewPhoto } from "./photo-preview.js";

const skipIntro = true; // Set to false to restore the intro after testing.

if (skipIntro) {
  document.querySelector(".archive-container").classList.add("is-active");
} else {
  setUpTitle();
  setUpIntro();
}

setUpMenu();
setUpArchive();
setUpPreviewPhoto();
