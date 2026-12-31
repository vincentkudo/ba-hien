const gallery = document.querySelector('#gallery');
const empty = document.querySelector('#empty');
const filters = document.querySelector('.filters');
const viewer = document.querySelector('#viewer');
const media = document.querySelector('#media');
const caption = document.querySelector('#caption');
const download = document.querySelector('#media-download');
const loadMore = document.querySelector('.gallery-more');
const status = document.querySelector('.gallery-status');
let activeFilter = 'all';
let nextOffset = 0;
const items = graduationMedia.filter((item) => ['image', 'video'].includes(item.type) && item.src && item.title);

function createImage(src, alt) {
  const image = document.createElement('img');
  image.src = src;
  image.alt = alt;
  return image;
}

function openMedia(item) {
  const element = item.type === 'image'
    ? createImage(item.src, item.alt || item.title)
    : document.createElement('video');

  if (item.type === 'video') {
    element.controls = true;
    element.playsInline = true;
    element.src = item.src;
    if (item.poster) element.poster = item.poster;
  }

  caption.textContent = item.title;
  download.hidden = !item.remote;
  if (item.remote) {
    const url = new URL(item.src);
    url.searchParams.set('download', '1');
    download.href = url.href;
  }
  media.replaceChildren(element);
  viewer.showModal();
}

function createTile(item) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'tile';
  const thumbnail = document.createElement('span');
  thumbnail.className = 'thumbnail';
  thumbnail.setAttribute('aria-hidden', 'true');
  const preview = item.poster || (item.type === 'image' ? item.src : undefined);
  if (preview) {
    const image = createImage(preview, '');
    image.loading = 'lazy';
    thumbnail.append(image);
  }
  if (item.type === 'video') {
    const play = document.createElement('span');
    play.className = 'play';
    play.textContent = '▶';
    tile.setAttribute('aria-label', 'Play video: ' + item.title);
    thumbnail.append(play);
  }
  const label = document.createElement('span');
  label.className = 'tile-label';
  label.textContent = item.title;
  tile.append(thumbnail, label);
  tile.addEventListener('click', () => openMedia(item));
  return tile;
}

function render(filter) {
  filters.hidden = items.length === 0;
  const visible = filter === 'all' ? items : items.filter((item) => item.type === filter);
  gallery.replaceChildren(...visible.map(createTile));
  empty.hidden = visible.length > 0;
  empty.textContent = filter === 'all'
    ? 'Graduation photos and videos will appear here.'
    : (nextOffset !== null && graduationApiUrl('media') ? 'Load more to see additional contributions.' : 'No media in this category yet.');
}

filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  for (const option of filters.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  activeFilter = button.dataset.filter;
  render(activeFilter);
});
viewer.addEventListener('close', () => {
  if (!viewer.open) media.replaceChildren();
});
render('all');

async function loadAlbumPage() {
  if (nextOffset === null) return;
  loadMore.disabled = true;
  status.textContent = '';
  try {
    const page = await graduationMediaPage('album', nextOffset);
    items.push(...page.items);
    nextOffset = page.nextOffset;
    render(activeFilter);
    loadMore.hidden = nextOffset === null;
  } catch {
    status.textContent = 'The latest contributions could not be loaded. Try again shortly.';
    loadMore.hidden = false;
  } finally {
    loadMore.disabled = false;
  }
}
loadMore.addEventListener('click', loadAlbumPage);
if (graduationApiUrl('media')) loadAlbumPage();
