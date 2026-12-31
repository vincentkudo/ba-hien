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
