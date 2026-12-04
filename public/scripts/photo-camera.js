export function setUpCamera({ prepareCamera, preparePreview, stages, origins }) {
  const container = document.querySelector(".preview-photo-container");
  const button = document.querySelector('[data-photo-source="camera"]');
  const camera = container.querySelector(".preview-photo-camera");
  const video = camera.querySelector("video");
  const status = camera.querySelector(".preview-photo-camera-status");
  const shutter = container.querySelector(".preview-photo-take");
  let request;
  let stream;

  function releaseCamera() {
    request = undefined;
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    video.srcObject = null;
    delete camera.dataset.ready;
    shutter.disabled = true;
  }

  async function openCamera() {
    const canRedo =
      container.dataset.stage === stages.DETAILS && container.dataset.origin === origins.CAMERA;
    if ((container.open && !canRedo) || container.dataset.exit) {
      return;
    }
    prepareCamera();
    container.dataset.stage = stages.CAPTURE;
    const currentRequest = Symbol();
    request = currentRequest;
    status.textContent = "opening camera…";
    if (!container.open) {
      container.showModal();
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = "camera access requires HTTPS or localhost. you can still upload a photo.";
      return;
    }

    try {
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });

      if (request !== currentRequest || !container.open || container.dataset.exit) {
        cameraStream.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = cameraStream;
      video.srcObject = stream;
    } catch {
      if (request === currentRequest && container.open && !container.dataset.exit) {
        status.textContent = "couldn’t open the camera. check your camera permissions or upload a photo.";
      }
    }
  }

  button.addEventListener("click", openCamera);
  container.addEventListener("close", releaseCamera);
  window.addEventListener("pagehide", () => {
    if (container.open) {
      container.close();
    }
    releaseCamera();
  });

  video.addEventListener("loadeddata", () => {
    if (
      !container.open ||
      !stream ||
      !video.videoWidth ||
      container.dataset.exit ||
      container.dataset.stage !== stages.CAPTURE
    ) {
      return;
    }
    container.style.setProperty("--preview-photo-ratio", video.videoWidth / video.videoHeight);
    camera.dataset.ready = "";
    shutter.disabled = false;
    status.textContent = "";
  });

  shutter.addEventListener("click", () => {
    if (!stream || shutter.disabled || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const currentRequest = request;
    shutter.disabled = true;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0"))
      .join("-");

    canvas.toBlob(async (photo) => {
      if (request !== currentRequest || !container.open || container.dataset.exit) return;
      if (!photo) {
        status.textContent = "couldn’t take the photo. try again.";
        shutter.disabled = false;
        return;
      }

      await preparePreview(photo, date);
      if (request === currentRequest) {
        releaseCamera();
      }
    }, "image/jpeg", 0.94);
  });

  return openCamera;
}
