import { readPhotoMetadata } from "./photo-metadata.js";
import { setUpCamera } from "./photo-camera.js";
import { getFocusedPhotoBounds, isValidCalendarDate } from "./helpers.js";

const Stages = Object.freeze({
  CAPTURE: "capture",
  DETAILS: "details",
});

const Origins = Object.freeze({
  UPLOAD: "upload",
  CAMERA: "camera",
});

const Actions = Object.freeze({
  CANCEL: "cancel",
  ADD: "add",
});

let previewFile;

export function setUpPreviewPhoto() {
  const container = document.querySelector(".preview-photo-container");

  const archive = document.querySelector(".archive-content");
  new ResizeObserver(() => {
    if (container.open) updatePhotoBounds();
  }).observe(archive);

  setUpUpload();
  setUpRedo();
  setUpCancel();
  setUpAdd();

  // css should normally size fields but some old browsers wont correct the form sizes
  if (!CSS.supports("field-sizing", "content")) {
    const form = container.querySelector(".preview-photo-form");
    const { caption, location } = form.elements;

    const sizeFields = () => {
      if (!container.open || container.dataset.stage !== Stages.DETAILS) return;

      caption.style.height = "auto";
      caption.style.height = `calc(${caption.scrollHeight}px + 1px)`;
      location.size = Math.max(
        location.placeholder.length,
        location.value.length,
      );
    };

    // size fields as form is geting filled
    form.addEventListener("input", sizeFields);

    // size fields based on image
    const image = container.querySelector(".preview-photo-image");
    new ResizeObserver(sizeFields).observe(image);
  }
}

function setUpUpload() {
  const upload = document.querySelector('[data-photo-source="upload"]');
  const input = document.getElementById("photo-source-upload");

  // when upload menu option is clicked, click photo-source-upload -> open file
  upload.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const [file] = input.files;
    input.value = "";
    if (file) {
      preparePreview(file);
    }
  });
}

function setUpRedo() {
  const prepareCamera = () => {
    updatePhotoBounds();
  };

  const openCamera = setUpCamera({
    prepareCamera,
    preparePreview,
    stages: Stages,
    origins: Origins,
  });

  const redoButton = document.querySelector(".preview-photo-redo");
  redoButton.addEventListener("click", openCamera);
}

function setUpCancel() {
  const cancelButton = document.querySelector(".preview-photo-cancel");
  cancelButton.addEventListener("click", cancelPreview);

  // browser starts with cancel, animation starts, and then fires close after
  const container = document.querySelector(".preview-photo-container");
  container.addEventListener("cancel", (event) => {
    event.preventDefault();
    cancelPreview();
  });
  container.addEventListener("close", () => reset());
}

function setUpAdd() {
  const { year, month, day } = document.querySelector(
    ".preview-photo-form",
  ).elements;
  const dateFields = [year, month, day];
  const dateError = document.querySelector(".preview-photo-date-error");

  const addButton = document.querySelector(".preview-photo-add");
  addButton.addEventListener("click", () => {
    if (validateDate(dateFields, dateError)) {
      addToArchive();
    }
  });

  // after add was clicked, fields will keep checking on the error
  for (const field of dateFields) {
    field.addEventListener("input", () => {
      if (dateError.textContent) {
        validateDate(dateFields, dateError);
      }
    });
  }
}

function updatePhotoBounds() {
  const container = document.querySelector(".preview-photo-container");
  const archiveContent = document.querySelector(".archive-content");
  const { maxWidth, maxHeight } = getFocusedPhotoBounds(archiveContent);

  container.style.setProperty("--preview-photo-max-width", `${maxWidth}px`);
  container.style.setProperty("--preview-photo-max-height", `${maxHeight}px`);
}

function validateDate(fields, error) {
  const [year, month, day] = fields;

  const isValidDatePart = (value, digitCount, min, max) => {
    const number = Number(value);
    return (
      value.length === digitCount &&
      !/\D/.test(value) &&
      number >= min &&
      number <= max
    );
  };

  const validYear = isValidDatePart(year.value, 4, 1, 9999);
  const validMonth = isValidDatePart(month.value, 2, 1, 12);
  let validDay = isValidDatePart(day.value, 2, 1, 31);

  const isValidDate = () => validYear && validMonth && validDay;

  // check day makes sense for month incl. leap year
  if (isValidDate()) {
    const date = `${year.value}-${month.value}-${day.value}`;
    validDay = isValidCalendarDate(date);
  }

  // set form to red if invalid
  [validYear, validMonth, validDay].forEach((valid, index) => {
    fields[index].setAttribute("aria-invalid", String(!valid));
  });

  const hasMissingPart = fields.some((field) => field.value.trim() === "");
  if (hasMissingPart) {
    error.textContent = "enter a complete date";
  } else {
    error.textContent = isValidDate() ? "" : "invalid date";
  }

  return isValidDate();
}

function reset({ shouldResetCamera = true } = {}) {
  const container = document.querySelector(".preview-photo-container");
  delete container.dataset.exit;
  delete container.dataset.origin;
  if (shouldResetCamera) {
    delete container.dataset.stage;
    container.style.removeProperty("--preview-photo-ratio");
  }

  const image = container.querySelector(".preview-photo-image");
  resetImage(image);

  const form = container.querySelector(".preview-photo-form");
  resetForm(form);

  resetErrors(container);

  previewFile = null;
}

async function addToArchive() {
  const form = document.querySelector(".preview-photo-form");
  const error = document.querySelector(".preview-photo-save-error");
  const { year, month, day, caption, location } = form.elements;

  if (!previewFile || form.inert) return;

  const body = new FormData();
  body.set("photo", previewFile);
  body.set("caption", caption.value);
  body.set("location", location.value);
  body.set("date", `${year.value}-${month.value}-${day.value}`);

  error.textContent = "";
  disableForm(form);

  try {
    const res = await fetch("./photos", { method: "POST", body });
    if (!res.ok) {
      const result = await res.json().catch(() => null);
      const message = result?.error ?? (res.status === 404 || res.status === 405
        ? "Uploads are unavailable on this site."
        : "Couldn’t save the photo. Try again.");
      error.textContent = message;
      enableForm(form);
      return;
    }

    const addedPhoto = await res.json();
    await close(Actions.ADD);

    document.dispatchEvent(
      new CustomEvent("photoadded", { detail: addedPhoto }),
    );
  } catch {
    error.textContent = "ERROR: Couldn’t save the photo. Try again.";
    enableForm(form);
  }
}

function cancelPreview() {
  const form = document.querySelector(".preview-photo-form");
  if (form.inert) return;

  close(Actions.CANCEL);
}

async function close(action) {
  const container = document.querySelector(".preview-photo-container");

  // if we're already exiting, then just return to avoid double clicks/actions
  if (container.dataset.exit) return;

  // otherwise, write to html attribute to set up animation
  container.dataset.exit = action;

  // disable form while animating
  disableForm(container.querySelector(".preview-photo-form"));

  // wrap up animations, then close
  const animations = container.getAnimations({ subtree: true });
  await Promise.allSettled(animations.map((animation) => animation.finished));
  container.close();
}

async function preparePreview(file, captureDate = "") {
  const container = document.querySelector(".preview-photo-container");
  const image = container.querySelector(".preview-photo-image");

  const fromCamera = container.dataset.stage === Stages.CAPTURE;
  const fromRedo = fromCamera && image.hasAttribute("src");

  // reset as needed
  if (fromRedo) {
    // for retakes, keep the state of the form and only reset camera
    resetImage(image);
  } else {
    // new uploads (!fromCamera): need to reset any old photo dimensions
    // camera capture (fromCamera): retain cam dimentions until still image is ready
    reset({ shouldResetCamera: !fromCamera });
  }

  const url = URL.createObjectURL(file);
  image.src = url;

  const [decoded, metadata] = await Promise.allSettled([
    image.decode(), // is img ready to display
    readPhotoMetadata(file),
  ]);

  // exit as needed
  if (
    url !== image.getAttribute("src") || // if img cleared while we waited
    container.dataset.exit // dialog is already closing
  ) {
    return;
  }

  // display preview error if photo upload fails
  if (decoded.status === "rejected") {
    if (container.open) {
      container.close();
    } else {
      resetImage(image);
    }

    const error = document.querySelector(".preview-photo-error");
    error.showModal();
    return;
  }

  // auto fill out form for new images
  if (!fromRedo) {
    autoFillForm(metadata, captureDate);
  }

  // set up image
  previewFile = file;
  container.dataset.origin = fromCamera ? Origins.CAMERA : Origins.UPLOAD;
  container.dataset.stage = Stages.DETAILS;
  container.style.setProperty(
    "--preview-photo-ratio",
    image.naturalWidth / image.naturalHeight,
  );

  // open modal if not from camera (for camera, modal was already open for live feed)
  if (!fromCamera) {
    updatePhotoBounds();
    container.showModal();
  }
}

const autoFillForm = (metadata, captureDate) => {
  const form = document.querySelector(".preview-photo-form");
  const { location, month, day, year } = form.elements;

  location.value = metadata.value?.location ?? "";

  const date = metadata.value?.date || captureDate; // get metadata or today if new capture
  const [savedYear = "", savedMonth = "", savedDay = ""] = date.split("-");
  month.value = savedMonth;
  day.value = savedDay;
  year.value = savedYear;
};

// helpers -- mostly for readability

const enableForm = (form) => {
  form.inert = false;
};

const disableForm = (form) => {
  form.inert = true;
};

const resetForm = (form) => {
  enableForm(form);
  form.reset();
  form.elements.caption.style.removeProperty("height");
  form
    .querySelectorAll("[aria-invalid]")
    .forEach((field) => field.removeAttribute("aria-invalid"));
};

const resetImage = (image) => {
  const imageUrl = image.getAttribute("src");
  if (imageUrl) {
    URL.revokeObjectURL(imageUrl);
  }
  image.removeAttribute("src");
};

const resetErrors = (container) => {
  const dateError = container.querySelector(".preview-photo-date-error");
  const saveError = container.querySelector(".preview-photo-save-error");

  dateError.textContent = "";
  saveError.textContent = "";
};
