import { matchesMedia } from './media-search.js';

const gallery = document.querySelector('#gallery');
const empty = document.querySelector('#empty');
const emptyAlbumMessage = empty.textContent.trim();
const filters = document.querySelector('.filters');
const searchInput = document.querySelector('#album-search');
const viewer = document.querySelector('#viewer');
const media = document.querySelector('#media');
const caption = document.querySelector('#caption');
const contributor = document.querySelector('#media-contributor');
const playbackStatus = document.querySelector('#media-playback-status');
const download = document.querySelector('#media-download');
const pagination = document.querySelector('.gallery-pagination');
const pageNumber = document.querySelector('#gallery-page');
const previous = pagination.querySelector('[data-page="previous"]');
const next = pagination.querySelector('[data-page="next"]');
const status = document.querySelector('#memories .gallery-status');
const pageSize = 12;
const curated = graduationMedia.filter((item) => ['image', 'video', 'audio'].includes(item.type) && item.src && item.title);
const samples = curated.filter((item) => item.sample);
const published = curated.filter((item) => !item.sample);
let publishedSeen = published.length > 0;
let activeFilter = 'all';
let pageIndex = 0;
let requestId = 0;
let searchTimer;

function createImage(src, alt) {
  const image = document.createElement('img');
  image.src = src;
  image.alt = alt;
  image.decoding = 'async';
  return image;
}

function setDownload(link, item) {
  const url = new URL(item.src, document.baseURI);
  if (item.remote) url.searchParams.set('download', '1');
  link.href = url.href;
  link.download = item.filename || '';
  link.setAttribute('aria-label', 'Download original: ' + item.title);
}

function openMedia(item) {
  const element = item.type === 'image'
    ? createImage(item.preview || item.src, item.alt || item.title)
    : document.createElement(item.type);

  playbackStatus.hidden = true;
  if (item.type !== 'image') {
    element.controls = true;
    if (item.type === 'video') {
      element.playsInline = true;
      if (item.poster) element.poster = item.poster;
    }
    let usingPreview = false;
    function useCompatiblePreview() {
      usingPreview = true;
      element.src = item.preview;
      playbackStatus.textContent = 'Playing a short preview. Download the original for the full recording.';
      playbackStatus.hidden = false;
    }
    element.addEventListener('error', () => {
      if (item.preview && !usingPreview) {
        useCompatiblePreview();
      } else {
        playbackStatus.textContent = 'This recording cannot be played in your browser. You can download the original.';
        playbackStatus.hidden = false;
      }
    });
    if (item.preview && item.mime && !element.canPlayType(item.mime)) useCompatiblePreview();
    else element.src = item.src;
  }

  caption.textContent = item.title;
  contributor.hidden = !item.contributor;
  contributor.textContent = item.contributor ? 'Shared by ' + item.contributor : '';
  setDownload(download, item);
  media.replaceChildren(element);
  viewer.showModal();
}

function createTile(item) {
  const tile = document.createElement('article');
  tile.className = 'tile';
  const thumbnail = document.createElement('button');
  thumbnail.className = 'thumbnail';
  thumbnail.type = 'button';
  const action = { image: 'View photo: ', video: 'Play video: ', audio: 'Play audio: ' }[item.type];
  thumbnail.setAttribute('aria-label', action + item.title);
  const preview = item.poster || (item.type === 'image' ? item.src : undefined);
  if (preview) {
    const image = createImage(preview, '');
    image.loading = 'lazy';
    thumbnail.append(image);
  }
  if (item.type === 'audio') thumbnail.classList.add('audio-thumbnail');
  if (item.type !== 'image') {
    const play = document.createElement('span');
    play.className = 'play';
    play.setAttribute('aria-hidden', 'true');
    play.textContent = '▶';
    thumbnail.append(play);
  }
  thumbnail.addEventListener('click', () => openMedia(item));

  const footer = document.createElement('div');
  footer.className = 'tile-footer';
  const summary = document.createElement('div');
  const label = document.createElement('h3');
  label.className = 'tile-label';
  label.textContent = item.title;
  summary.append(label);
  if (item.contributor) {
    const attribution = document.createElement('p');
    attribution.className = 'media-contributor';
    attribution.textContent = 'Shared by ' + item.contributor;
    summary.append(attribution);
  }
  const save = document.createElement('a');
  save.className = 'tile-download';
  save.textContent = 'Download ↓';
  setDownload(save, item);
  footer.append(summary, save);
  tile.append(thumbnail, footer);
  return tile;
}

function matches(item, query, type) {
  return (type === 'all' || item.type === type) && matchesMedia([item.title, item.contributor].filter(Boolean).join(' '), query);
}

function render(items, index, hasNext, query) {
  gallery.replaceChildren(...items.map(createTile));
  empty.hidden = items.length > 0;
  if (!items.length) {
    empty.textContent = query || activeFilter !== 'all'
      ? 'No files match your search or filters.'
      : emptyAlbumMessage;
  }
  filters.hidden = !publishedSeen && !samples.length;
  pagination.hidden = index === 0 && !hasNext;
  previous.disabled = index === 0;
  next.disabled = !hasNext;
  pageNumber.textContent = 'Page ' + (index + 1);
  pageIndex = index;
}

async function showPage(index, scroll = false) {
  const current = ++requestId;
  const query = searchInput.value.trim();
  const type = activeFilter;
  const offset = index * pageSize;
  const staticMatches = published.filter((item) => matches(item, query, type));
  const staticPage = staticMatches.slice(offset, offset + pageSize);
  const preview = samples.filter((item) => matches(item, query, type));
  const connected = Boolean(graduationApiUrl('media'));
  if (!connected) {
    const local = publishedSeen ? staticMatches : preview;
    render(local.slice(offset, offset + pageSize), index, local.length > offset + pageSize, query);
    return;
  }

  previous.disabled = true;
  next.disabled = true;
  status.textContent = 'Loading album…';
  try {
    const remoteOffset = Math.max(0, offset - staticMatches.length);
    const page = await graduationMediaPage('album', remoteOffset, { type, query });
    if (current !== requestId) return;
    if (page.items.length) publishedSeen = true;
    const candidates = publishedSeen ? [...staticPage, ...page.items] : preview;
    const hasNext = publishedSeen
      ? staticMatches.length > offset + pageSize || candidates.length > pageSize || page.nextOffset !== null
      : preview.length > offset + pageSize;
    render(candidates.slice(0, pageSize), index, hasNext, query);
    status.textContent = '';
    if (scroll) document.querySelector('#memories').scrollIntoView({ block: 'start', behavior: 'instant' });
  } catch {
    if (current !== requestId) return;
    if (!publishedSeen) render(preview, 0, false, query);
    else previous.disabled = pageIndex === 0;
    status.textContent = 'The latest contributions could not be loaded. Try again shortly.';
  }
}

filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  for (const option of filters.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  activeFilter = button.dataset.filter;
  clearTimeout(searchTimer);
  showPage(0);
});
searchInput.addEventListener('input', () => {
  requestId++;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => showPage(0), 220);
});
previous.addEventListener('click', () => showPage(pageIndex - 1, true));
next.addEventListener('click', () => showPage(pageIndex + 1, true));
viewer.addEventListener('close', () => {
  if (!viewer.open) media.replaceChildren();
});
render((publishedSeen ? published : samples).slice(0, pageSize), 0, published.length > pageSize, '');
if (graduationApiUrl('media')) showPage(0);
