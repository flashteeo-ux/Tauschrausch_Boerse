// The signup confirmation returns to the landing page. Do not forward session tokens.
const confirmation = new URLSearchParams(location.hash.slice(1));
if (confirmation.has('access_token') || confirmation.has('error')) {
  location.replace('markt.html#' + (confirmation.has('error') ? 'error=confirmation' : 'confirmation=1'));
}

const dialog = document.querySelector('dialog');
const title = dialog.querySelector('h2');
const video = dialog.querySelector('video');
const preview = dialog.querySelector('.preview');
const imageStatus = dialog.querySelector('.image-status');
const error = dialog.querySelector('.error');

preview.addEventListener('load', () => {
  imageStatus.hidden = true;
  preview.hidden = false;
});
preview.addEventListener('error', () => {
  imageStatus.textContent = 'Bild konnte nicht geladen werden. Bitte versuche es erneut.';
});

for (const link of document.querySelectorAll('.open')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const isVideo = link.type === 'video/mp4';
    title.textContent = link.closest('article').querySelector('h3').textContent;
    preview.hidden = true;
    imageStatus.hidden = isVideo;
    video.hidden = !isVideo;
    error.hidden = true;
    if (!isVideo) {
      imageStatus.textContent = 'Bild wird geladen …';
      preview.alt = link.dataset.alt;
      preview.src = link.href;
    }
    dialog.showModal();
    if (isVideo) {
      video.play().catch(() => {
        if (dialog.open && !video.hidden) error.hidden = false;
      });
    }
  });
}

dialog.querySelector('button').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  preview.removeAttribute('src');
  if (video.hidden) return;
  video.pause();
  video.currentTime = 0;
});
