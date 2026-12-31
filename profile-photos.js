const photoStack = document.querySelector('.portrait-stack');
const photoSlots = [...photoStack.querySelectorAll('img')];
const photoCount = document.querySelector('[data-photo-count]');
const photoDescription = document.querySelector('[data-photo-description]');
const profilePhotos = photoSlots.map((slot) => ({ src: slot.src, alt: slot.alt }));
let frontSlot = 0;
let activePhoto = 0;

function nextPhoto() {
  activePhoto = (activePhoto + 1) % profilePhotos.length;
  frontSlot = 1 - frontSlot;
  const photo = profilePhotos[activePhoto];
  photoSlots[frontSlot].src = photo.src;
  photoSlots[frontSlot].alt = photo.alt;
  photoStack.dataset.active = String(frontSlot);
  announcePhoto();
}

function announcePhoto() {
  for (const [index, slot] of photoSlots.entries()) {
    slot.setAttribute('aria-hidden', String(index !== frontSlot));
  }
  photoCount.textContent = `${activePhoto + 1} / ${profilePhotos.length}`;
  photoDescription.textContent = ` · ${profilePhotos[activePhoto].alt}`;
}

async function addUploadedProfilePhotos() {
  let offset = 0;
  const uploaded = [];
  do {
    const page = await graduationMediaPage('profile', offset);
    uploaded.push(...page.items.map((item) => ({ src: item.poster || item.src, alt: item.title })));
    offset = page.nextOffset;
  } while (offset !== null);
  profilePhotos.push(...uploaded);
  announcePhoto();
}

photoStack.addEventListener('click', nextPhoto);
announcePhoto();
if (graduationApiUrl('media')) addUploadedProfilePhotos().catch(() => {});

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
