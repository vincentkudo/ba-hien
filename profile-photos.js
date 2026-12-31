const photoStack = document.querySelector('.portrait-stack');
const photos = [...photoStack.querySelectorAll('img')];
const photoCount = document.querySelector('[data-photo-count]');
const photoDescription = document.querySelector('[data-photo-description]');
let activePhoto = 0;

function showPhoto(index) {
  activePhoto = index;
  photoStack.dataset.active = String(index);
  for (const [photoIndex, photo] of photos.entries()) {
    photo.setAttribute('aria-hidden', String(photoIndex !== index));
  }
  photoCount.textContent = `${index + 1} / ${photos.length}`;
  photoDescription.textContent = ` · ${photos[index].alt}`;
}

function nextPhoto() {
  showPhoto((activePhoto + 1) % photos.length);
}

photoStack.addEventListener('click', nextPhoto);
document.querySelector('.portrait-next').addEventListener('click', nextPhoto);
showPhoto(activePhoto);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let tiltFrame;
let pointerX;
let pointerY;

function tiltPhotos() {
  tiltFrame = undefined;
  const bounds = photoStack.getBoundingClientRect();
  const x = (pointerX - bounds.left) / bounds.width - 0.5;
  const y = (pointerY - bounds.top) / bounds.height - 0.5;
  photoStack.style.setProperty('--photo-tilt-x', `${-y * 13}deg`);
  photoStack.style.setProperty('--photo-tilt-y', `${x * 16}deg`);
}

photoStack.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (tiltFrame === undefined) tiltFrame = requestAnimationFrame(tiltPhotos);
});

function resetTilt() {
  cancelAnimationFrame(tiltFrame);
  tiltFrame = undefined;
  photoStack.style.removeProperty('--photo-tilt-x');
  photoStack.style.removeProperty('--photo-tilt-y');
}

photoStack.addEventListener('pointerleave', resetTilt);
reducedMotion.addEventListener('change', resetTilt);
