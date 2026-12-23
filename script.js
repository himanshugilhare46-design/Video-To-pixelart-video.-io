const upload = document.getElementById("videoUpload");
const video = document.getElementById("sourceVideo");
const canvas = document.getElementById("pixelCanvas");
const ctx = canvas.getContext("2d");

const playBtn = document.getElementById("playBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const exportBtn = document.getElementById("exportBtn");

const density = document.getElementById("density");
const brightness = document.getElementById("brightness");
const theme = document.getElementById("theme");
const codeStyle = document.getElementById("codeStyle");

const emptyMessage = document.getElementById("emptyMessage");
const renderStatus = document.getElementById("renderStatus");

let videoURL = null;
let animationId = null;
let uploaded = false;
let recorder = null;
let recordingChunks = [];
let exporting = false;

const javaTokens = [
  "class", "public", "static", "void", "new",
  "return", "int", "String", "boolean", "if",
  "else", "while", "for", "true", "false",
  "null", "System", "out", "print", "final",
  "private", "this", "try", "catch", "import",
  "{", "}", "(", ")", ";", "=", "+", "++",
  "&&", "||", "!"
];

const javaColors = {
  matrix: "#8aff80",
  terminal: "#eeeeee",
  amber: "#ffbd59"
};

upload.addEventListener("change", function () {
  const file = this.files[0];

  if (!file) return;

  if (!file.type.startsWith("video/")) {
    alert("Please select a valid video file.");
    return;
  }

  if (videoURL) {
    URL.revokeObjectURL(videoURL);
  }

  videoURL = URL.createObjectURL(file);
  video.src = videoURL;
  video.load();

  document.getElementById("fileName").textContent = file.name;
  emptyMessage.style.display = "none";
  renderStatus.textContent = "Loading video...";

  video.onloadedmetadata = () => {
    uploaded = true;

    playBtn.disabled = false;
    pauseBtn.disabled = false;
    restartBtn.disabled = false;
    fullscreenBtn.disabled = false;
    exportBtn.disabled = false;

    canvas.width = 640;
    canvas.height = 360;

    renderStatus.textContent = "Ready to render";

    video.play().catch(() => {
      renderStatus.textContent = "Ready — press Play";
    });

    startRendering();
  };
});

function getRandomToken() {
  return javaTokens[
    Math.floor(Math.random() * javaTokens.length)
  ];
}

function getPixelColor(r, g, b) {
  const selectedTheme = theme.value;

  if (selectedTheme === "original") {
    return `rgb(${r},${g},${b})`;
  }

  return javaColors[selectedTheme] || javaColors.matrix;
}

function drawFrame() {
  if (!uploaded || video.readyState < 2) return;

  const width = canvas.width;
  const height = canvas.height;

  const sampleSize = Number(density.value);
  const brightnessValue = Number(brightness.value) / 100;

  const columns = Math.floor(width / sampleSize);
  const rows = Math.floor(height / sampleSize);

  const offscreen = document.createElement("canvas");
  offscreen.width = columns;
  offscreen.height = rows;

  const offCtx = offscreen.getContext("2d", {
    willReadFrequently: true
  });

  offCtx.drawImage(video, 0, 0, columns, rows);

  const pixels = offCtx.getImageData(
    0, 0, columns, rows
  ).data;

  ctx.fillStyle = "#020704";
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {

      const index = (y * columns + x) * 4;

      const r = Math.min(255, pixels[index] * brightnessValue);
      const g = Math.min(255, pixels[index + 1] * brightnessValue);
      const b = Math.min(255, pixels[index + 2] * brightnessValue);

      const gray = (r + g + b) / 3;

      if (gray < 18) continue;

      const token = codeStyle.value === "random"
        ? getRandomToken()
        : javaTokens[
            Math.floor((x * 7 + y * 13 + Math.floor(video.currentTime * 20)) % javaTokens.length)
          ];

      const alpha = Math.min(1, gray / 150);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = getPixelColor(r, g, b);

      ctx.font = `${Math.max(7, sampleSize * 0.85)}px monospace`;

      ctx.fillText(
        token,
        x * sampleSize + sampleSize / 2,
        y * sampleSize + sampleSize / 2
      );
    }
  }

  ctx.globalAlpha = 1;
}

function startRendering() {
  if (animationId) {
    cancelAnimationFrame(animationId);
  }

  function render() {
    drawFrame();
    animationId = requestAnimationFrame(render);
  }

  render();
}

playBtn.addEventListener("click", () => {
  if (!uploaded) return;

  video.play();
  renderStatus.textContent = "Playing";
});

pauseBtn.addEventListener("click", () => {
  video.pause();
  renderStatus.textContent = "Paused";
});

restartBtn.addEventListener("click", () => {
  video.currentTime = 0;
  video.play();
  renderStatus.textContent = "Restarted";
});

fullscreenBtn.addEventListener("click", () => {
  if (canvas.requestFullscreen) {
    canvas.requestFullscreen();
  }
});

density.addEventListener("input", () => {
  document.getElementById("densityValue").textContent =
    density.value;
});

brightness.addEventListener("input", () => {
  document.getElementById("brightnessValue").textContent =
    brightness.value + "%";
});

density.addEventListener("change", drawFrame);
brightness.addEventListener("change", drawFrame);
theme.addEventListener("change", drawFrame);
codeStyle.addEventListener("change", drawFrame);

exportBtn.addEventListener("click", () => {
  if (!uploaded || exporting) return;

  if (!canvas.captureStream || !window.MediaRecorder) {
    alert("Video export is not supported in this browser.");
    return;
  }

  const stream = canvas.captureStream(30);

  let mimeType = "";

  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
    mimeType = "video/webm;codecs=vp9";
  } else if (MediaRecorder.isTypeSupported("video/webm")) {
    mimeType = "video/webm";
  }

  if (!mimeType) {
    alert("WebM recording is not supported in this browser.");
    stream.getTracks().forEach(track => track.stop());
    return;
  }

  recordingChunks = [];
  recorder = new MediaRecorder(stream, { mimeType });
  exporting = true;

  exportBtn.disabled = true;
  exportBtn.textContent = "● Recording...";

  recorder.ondataavailable = event => {
    if (event.data && event.data.size > 0) {
      recordingChunks.push(event.data);
    }
  };

  recorder.onstop = () => {
    const blob = new Blob(recordingChunks, {
      type: "video/webm"
    });

    const downloadURL = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadURL;
    link.download = "javapixel-art.webm";
    link.click();

    setTimeout(() => URL.revokeObjectURL(downloadURL), 1000);

    stream.getTracks().forEach(track => track.stop());

    exporting = false;
    exportBtn.disabled = false;
    exportBtn.textContent = "⬇ Export Pixel Art Video";

    renderStatus.textContent = "Export complete";
  };

  recorder.start();

  const wasPaused = video.paused;
  const previousTime = video.currentTime;

  video.currentTime = 0;

  video.play().catch(() => {
    recorder.stop();
    alert("Could not start video playback.");
  });

  video.onended = () => {
    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }

    video.onended = null;
    video.currentTime = previousTime;

    if (wasPaused) video.pause();
  };

  renderStatus.textContent = "Exporting video...";
});
