// Set to the HTTPS origin of ba-hien-be after deploying it, for example:
// const graduationBackendOrigin = 'https://album-api.example.com';
const graduationBackendOrigin = '';

function graduationApiUrl(path) {
  if (!graduationBackendOrigin) return null;
  return new URL('/api/graduation/v1/' + path, graduationBackendOrigin);
}

async function graduationMediaPage(collection, offset = 0, { type = 'all', query = '' } = {}) {
  const url = graduationApiUrl('media');
  if (!url) return { items: [], nextOffset: null };
  url.search = new URLSearchParams({ collection, offset, type, q: query });
  const response = await fetch(url);
  if (!response.ok) throw new Error('The album service could not be reached.');
  const page = await response.json();
  return {
    nextOffset: page.nextOffset,
    items: page.items.map((item) => ({
      ...item,
      src: new URL(item.src, url.origin).href,
      poster: item.poster ? new URL(item.poster, url.origin).href : undefined,
      preview: item.preview ? new URL(item.preview, url.origin).href : undefined,
      remote: true,
    })),
  };
}
