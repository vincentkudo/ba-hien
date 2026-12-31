class ChunkRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function waitForConnection() {
  if (navigator.onLine) return Promise.resolve();
  return new Promise((resolve) => {
    function online() {
      clearTimeout(timer);
      window.removeEventListener('online', online);
      resolve();
    }
    const timer = setTimeout(online, 20_000);
    window.addEventListener('online', online, { once: true });
  });
}

async function retryUpload(action, onRetry) {
  for (let attempt = 0; ; attempt++) {
    await waitForConnection();
    try {
      return await action();
    } catch (error) {
      const retryable = !error.status || error.status === 408 || error.status === 429 || error.status >= 500;
      if (attempt === 5 || !retryable) throw error;
      onRetry();
      await wait(650 * 2 ** attempt);
    }
  }
}

async function sessionRequest(path, token, options = {}) {
  const headers = { Authorization: 'Bearer ' + token, ...options.headers };
  const response = await fetch(graduationApiUrl(path), { ...options, headers, signal: AbortSignal.timeout(18_000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ChunkRequestError(response.status, data.error || 'The upload request failed.');
  return data;
}

async function fileSessionKey(file, contributor) {
  let fingerprint = '';
  if (crypto.subtle) {
    const sample = new Blob([file.slice(0, 65536), file.slice(Math.max(0, file.size - 65536))]);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await sample.arrayBuffer()));
    fingerprint = [...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return 'graduation-upload:' + JSON.stringify([graduationBackendOrigin, file.name, file.size, file.lastModified, fingerprint, contributor]);
}

function readFileSession(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function rememberFileSession(key, id) {
  try {
    if (id) localStorage.setItem(key, id);
    else localStorage.removeItem(key);
  } catch {}
}

function putPart(sessionId, index, body, token, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', graduationApiUrl(`uploads/sessions/${sessionId}/parts/${index}`));
    xhr.timeout = 120_000;
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.upload.onprogress = (event) => progress(event.loaded);
    xhr.onload = () => {
      if (xhr.status === 204) return resolve();
      let message = 'This part could not be uploaded.';
      try { message = JSON.parse(xhr.responseText).error || message; } catch {}
      reject(new ChunkRequestError(xhr.status, message));
    };
    xhr.onerror = xhr.ontimeout = () => reject(new ChunkRequestError(0, 'Connection interrupted.'));
    xhr.send(body);
  });
}

async function watchSubmission(sessionId, token, state) {
  for (let attempt = 0; attempt < 7; attempt++) {
    await wait(Math.min(1000 * 2 ** attempt, 10_000));
    try {
      const result = await sessionRequest(`uploads/sessions/${sessionId}`, token);
      if (result.status === 'received' || result.status === 'published') {
        state.textContent = result.status === 'published' ? 'Published' : 'Ready for review';
        return;
      }
      if (result.status === 'failed') {
        state.textContent = result.error || 'This file could not be processed.';
        return;
      }
      if (result.status === 'interrupted') {
        state.textContent = 'Received · processing needs attention';
        return;
      }
    } catch {}
  }
}

async function sendChunkedFile(entry, token, title, type, contributor) {
  const { file, state } = entry;
  const key = await fileSessionKey(file, contributor);
  const sessionId = readFileSession(key);
  const retryMessage = () => { state.textContent = 'Connection interrupted · retrying'; };
  let session;
  if (sessionId) {
    try {
      session = await retryUpload(() => sessionRequest(`uploads/sessions/${sessionId}`, token), retryMessage);
      if (session.status === 'failed') {
        rememberFileSession(key, null);
        session = undefined;
      }
    } catch (error) {
      if (error.status !== 404) throw error;
      rememberFileSession(key, null);
    }
  }

  if (!session) {
    const headers = { 'Content-Type': 'application/json', 'X-Contributor-Name': encodeURIComponent(contributor) };
    if (title) headers['X-Media-Title'] = encodeURIComponent(title);
    session = await sessionRequest('uploads/sessions', token, { method: 'POST', headers, body: JSON.stringify({ type, bytes: file.size }) });
    rememberFileSession(key, session.id);
  }

  if (session.status === 'uploading') {
    const uploaded = new Set(session.uploadedParts);
    let bytesSent = 0;
    for (const index of uploaded) bytesSent += Math.min(session.partSize, file.size - index * session.partSize);
    const progress = (current) => {
      state.textContent = `Uploading ${Math.min(100, Math.floor((bytesSent + current) / file.size * 100))}%`;
    };
    progress(0);
    for (let index = 0; index < session.totalParts; index++) {
      if (uploaded.has(index)) continue;
      const part = file.slice(index * session.partSize, (index + 1) * session.partSize);
      await retryUpload(() => putPart(session.id, index, part, token, progress), retryMessage);
      bytesSent += part.size;
    }
    session = await retryUpload(() => sessionRequest(`uploads/sessions/${session.id}/complete`, token, { method: 'POST' }), retryMessage);
  }

  if (session.status === 'failed') throw new Error(session.error || 'The file could not be processed.');
  if (session.status === 'published') return 'Published';
  if (session.status === 'received') return 'Ready for review';
  if (session.status === 'interrupted') return 'Received · processing needs attention';
  watchSubmission(session.id, token, state);
  return 'Received · processing';
}
