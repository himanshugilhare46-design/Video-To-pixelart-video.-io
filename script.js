
const videoUpload = document.getElementById("videoUpload");
const previewBox = document.querySelector(".preview-box");

let uploadedVideo = null;

videoUpload.addEventListener("change", function () {

    const file = this.files[0];

    if (!file) return;

    if (!file.type.startsWith("video/")) {
        alert("Please upload a valid video!");
        return;
    }

    if (uploadedVideo) {
        URL.revokeObjectURL(uploadedVideo);
    }

    uploadedVideo = URL.createObjectURL(file);

    previewBox.innerHTML = "";

    const video = document.createElement("video");

    video.src = uploadedVideo;
    video.controls = true;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;

    video.style.width = "100%";
    video.style.maxHeight = "400px";
    video.style.objectFit = "contain";

    previewBox.appendChild(video);

});
