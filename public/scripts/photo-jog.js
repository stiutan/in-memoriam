export function setUpPhotoJog(archive, updateLayout) {
  const controls = archive.querySelector(".focus-photo-jog");
  const button = controls.querySelector(".focus-photo-jog-motion");
  const status = controls.querySelector(".focus-photo-jog-status");
  let motionWindow;
  let pendingRecall;
  let activeVisit;
  let visitStep;
  const selectedPhoto = () =>
    archive.querySelector(".archive-photos > img.is-selected");

  function updateButton() {
    const displayedStep = Number(selectedPhoto()?.dataset.decayStep);
    button.hidden = Boolean(motionWindow) || !(visitStep > 0 && displayedStep > 0);
  }

  function beginVisit() {
    activeVisit = Symbol();
    visitStep = undefined;
    updateButton();
    return activeVisit;
  }

  function stopListening() {
    motionWindow?.abort();
    motionWindow = undefined;
    status.classList.remove("is-listening");
    status.style.removeProperty("--jog-progress");
    updateButton();
  }

  function showStatus(message, compact = false) {
    status.classList.toggle("is-compact", compact);
    status.textContent = message;
    updateLayout();
  }

  function clear() {
    activeVisit = undefined;
    visitStep = undefined;
    stopListening();
    pendingRecall = undefined;
    button.disabled = false;
    status.classList.remove("is-compact");
    status.textContent = "";
  }

  async function restore(photo) {
    const previousStep = photo.dataset.decayStep;
    stopListening();
    const request = Symbol();
    pendingRecall = request;
    button.disabled = true;
    showStatus("jogging memory…");

    try {
      const id = encodeURIComponent(photo.dataset.photoId);
      const response = await fetch(`./photos/${id}/recall`, { method: "POST" });
      if (!response.ok) {
        throw new Error(`Could not jog memory (${response.status})`);
      }

      const recall = await response.json();
      archive.dispatchEvent(new CustomEvent("photorecall", { detail: recall }));
      if (pendingRecall === request) {
        const effect = recall.useDatamosh ? "Datamoshed." : "No effect.";
        showStatus(`JOGGED: Step ${previousStep} -> 0. ${effect}`, true);
      }
    } catch (error) {
      console.error("Could not jog memory", error);
      if (pendingRecall === request) {
        showStatus("Could not jog memory. Try again.", true);
      }
    } finally {
      if (pendingRecall === request) {
        pendingRecall = undefined;
        button.disabled = false;
      }
    }
  }

  button.addEventListener("click", async () => {
    const photo = selectedPhoto();
    if (!photo || pendingRecall || button.hidden) return;

    const motion = window.DeviceMotionEvent;
    if (!window.isSecureContext || !motion) {
      restore(photo);
      return;
    }

    motionWindow = new AbortController();
    updateButton();
    status.classList.add("is-listening");
    showStatus("JOG WITH YOUR DEVICE TO RESTORE THIS MEMORY");
    const { signal } = motionWindow;
    try {
      if (typeof motion.requestPermission === "function") {
        const permission = await motion.requestPermission();
        if (permission !== "granted") {
          throw new Error("Motion permission denied");
        }
      }
    } catch {
      if (!signal.aborted) {
        restore(photo);
      }
      return;
    }

    if (signal.aborted) return;
    const detectPeak = createShakeDetector();
    let progress = 0;
    let lastPeakAt = -Infinity;
    const showProgress = () => {
      status.style.setProperty("--jog-progress", `${(progress / requiredPeaks) * 100}%`);
    };

    const onMotion = (event) => {
      const now = performance.now();
      if (!detectPeak(event, now)) return;

      lastPeakAt = now;
      progress = Math.min(requiredPeaks, progress + 1);
      showProgress();
      if (progress === requiredPeaks) {
        restore(photo);
      }
    };
    window.addEventListener("devicemotion", onMotion, { signal });

    const drain = setInterval(() => {
      if (progress === 0 || performance.now() - lastPeakAt < maximumGap) return;

      progress = Math.max(0, progress - 0.25);
      showProgress();
    }, 80);
    const timeout = setTimeout(() => {
      stopListening();
      showStatus("No shake detected. Try again.", true);
    }, 15_000);
    signal.addEventListener("abort", () => {
      clearTimeout(timeout);
      clearInterval(drain);
    }, { once: true });
  });

  archive.addEventListener("photovisitcomplete", (event) => {
    if (event.target !== selectedPhoto() || motionWindow || pendingRecall ||
        status.textContent.startsWith("JOGGED:")) return;

    const { visitId, previousStep, step } = event.detail;
    if (visitId !== activeVisit) return;

    visitStep = step;
    updateButton();
    if (step === undefined) {
      showStatus("Could not confirm visit.", true);
      return;
    }
    showStatus(`VISITED: Step ${previousStep} -> ${step}.`, true);
  });

  archive.addEventListener("photosourcechange", (event) => {
    if (event.target !== selectedPhoto()) return;

    if (visitStep !== undefined) {
      visitStep = Number(event.target.dataset.decayStep);
    }
    if (motionWindow && event.target.dataset.decayStep === "0") {
      stopListening();
      showStatus("");
      return;
    }

    const wasHidden = button.hidden;
    updateButton();
    if (button.hidden !== wasHidden) {
      updateLayout();
    }
  });

  window.addEventListener("pagehide", clear);

  return { beginVisit, clear, updateButton };
}

const minAcceleration = 11;
const minimumGap = 70;
const maximumGap = 650;
const requiredPeaks = 10;

function readAxes(acceleration) {
  if (!acceleration) return null;
  const axes = [acceleration.x, acceleration.y, acceleration.z];
  if (!axes.some(Number.isFinite)) return null;
  return axes.map((value) => (Number.isFinite(value) ? value : 0));
}
function createShakeDetector() {
  let gravity;
  let previousPeak;

  return function detectShake(event, time = performance.now()) {
    if (previousPeak && time - previousPeak.time > maximumGap) {
      previousPeak = undefined;
    }

    let acceleration = readAxes(event.acceleration);
    if (!acceleration) {
      const sample = readAxes(event.accelerationIncludingGravity);
      if (!sample) return false;
      gravity ??= sample.slice();
      acceleration = sample.map((value, index) => {
        const change = value - gravity[index];
        gravity[index] += change * 0.12;
        return change;
      });
    }

    const magnitude = Math.hypot(...acceleration);
    if (magnitude < minAcceleration) return false;
    const direction = acceleration.map((value) => value / magnitude);
    if (!previousPeak) {
      previousPeak = { time, direction };
      return true;
    }
    if (time - previousPeak.time < minimumGap) return false;

    const alignment = direction.reduce(
      (sum, value, index) => sum + value * previousPeak.direction[index],
      0,
    );
    if (alignment >= -0.25) return false;

    previousPeak = { time, direction };
    return true;
  };
}

