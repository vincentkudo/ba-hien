const invitationForm = document.querySelector('#invitation-form');
const guest = invitationForm.elements.guest;
const guestCopy = document.querySelector('#guest-invite strong');
const invitationStatus = document.querySelector('#invitation-status');
const previewCard = document.querySelector('.invitation-render');
const downloadButton = invitationForm.querySelector('[type="submit"]');

function updateGuest() {
  const name = guest.value.trim();
  guestCopy.textContent = name || 'mọi người';
  guest.setCustomValidity(guest.value && !name ? 'Enter a guest name.' : '');
  return name;
}

guest.addEventListener('input', updateGuest);
invitationForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = updateGuest();
  if (!name) return invitationForm.reportValidity();
  const copy = previewCard.cloneNode(true);
  copy.classList.add('export-copy');
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  document.body.append(copy);
  downloadButton.disabled = true;
  invitationStatus.textContent = 'Preparing your invitation…';
  try {
    await document.fonts.ready;
    await Promise.all([...copy.querySelectorAll('img')].map((image) => image.decode()));
    const blob = await window.htmlToImage.toBlob(copy.firstElementChild, { pixelRatio: 2, skipFonts: true });
    if (!blob?.size) throw new Error('Empty image');
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = 'Graduation-invitation-' + name.replace(/[<>:"/\\|?*]+/g, '-').trim() + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    invitationStatus.textContent = 'Your invitation is ready.';
  } catch {
    invitationStatus.textContent = 'The PNG could not be exported. Please try again.';
  } finally {
    copy.remove();
    downloadButton.disabled = false;
  }
});
