const dialog = document.querySelector('dialog');
const title = dialog.querySelector('h2');
const video = dialog.querySelector('video');
const preview = dialog.querySelector('.preview');
const error = dialog.querySelector('.error');

for (const link of document.querySelectorAll('.open')) {
  link.addEventListener('click', event => {
    const isVideo = link.matches('a');
    if (isVideo && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    title.textContent = link.closest('article').querySelector('h3').textContent;
    preview.toggleAttribute('hidden', isVideo);
    video.hidden = !isVideo;
    error.hidden = true;
    if (!isVideo) {
      preview.setAttribute('viewBox', link.querySelector('svg').getAttribute('viewBox'));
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
  if (video.hidden) return;
  video.pause();
  video.currentTime = 0;
});
