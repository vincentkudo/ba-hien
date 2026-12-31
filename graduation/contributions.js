const contributionForm = document.querySelector('#contribution-form');
const uploadStatus = document.querySelector('#upload-status');
const uploadQueue = document.querySelector('#upload-queue');
const submitFiles = contributionForm.querySelector('[type="submit"]');
const chosenFiles = contributionForm.elements.files;
const contributorField = contributionForm.elements.contributor;
const maximumBatch = 12;
let uploadLimits;
let queued = [];

function makeQueueItem(file) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  const state = document.createElement('span');
  name.textContent = file.name;
  state.textContent = 'Ready';
  item.append(name, state);
  uploadQueue.append(item);
  return { file, state, sent: false };
}

chosenFiles.addEventListener('change', () => {
  const selected = [...chosenFiles.files];
  uploadQueue.replaceChildren();
  queued = selected.slice(0, maximumBatch).map(makeQueueItem);
  uploadStatus.textContent = selected.length > maximumBatch ? `Only the first ${maximumBatch} files were selected. Send the rest in a second batch.` : '';
});

contributorField.addEventListener('input', () => contributorField.setCustomValidity(''));

function mediaKind(file) {
  if (/\.(jpe?g|png|webp|gif|avif|heic|heif|tiff?)$/i.test(file.name)) return 'image';
  if (/\.(mp3|m4a|wav|flac|ogg|oga|opus|aac)$/i.test(file.name)) return 'audio';
  if (/\.(mp4|mov|webm|m4v|mkv|avi|mpe?g|3gp|m2?ts|ts)$/i.test(file.name)) return 'video';
  return null;
}

async function requestUploadToken(code) {
  const response = await fetch(graduationApiUrl('contribution-token'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
    signal: AbortSignal.timeout(8000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.accessToken) throw new Error(body.error || 'Could not sign in for upload.');
  return body.accessToken;
}

function sendFile(entry, token, title, contributor) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', graduationApiUrl('uploads'));
    xhr.timeout = 600_000;
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('X-Contributor-Name', encodeURIComponent(contributor));
    if (title) xhr.setRequestHeader('X-Media-Title', encodeURIComponent(title));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) entry.state.textContent = `Uploading ${Math.round(event.loaded / event.total * 100)}%`;
    };
    xhr.onload = () => {
      if (xhr.status === 201) return resolve();
      try { reject(new Error(JSON.parse(xhr.responseText).error || 'Upload failed.')); }
      catch { reject(new Error('Upload failed.')); }
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Connection interrupted. Try this file again.'));
    xhr.send(entry.file);
  });
}

contributionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const contributor = contributorField.value.trim();
  if (!contributor) {
    contributorField.setCustomValidity('Enter your name.');
    contributorField.reportValidity();
    return;
  }
  const pending = queued.filter((entry) => !entry.sent);
  if (!pending.length) {
    uploadStatus.textContent = 'Choose files to submit.';
    return;
  }

  submitFiles.disabled = true;
  if (!uploadLimits) await enableContributions();
  if (!uploadLimits) {
    uploadStatus.textContent = 'Uploads are unavailable right now.';
    submitFiles.disabled = false;
    return;
  }

  chosenFiles.disabled = true;
  let failures = 0;
  let success = 0;
  let signInError = '';
  const code = contributionForm.elements.code.value.trim();
  const title = contributionForm.elements.caption.value.trim();
  try {
    const token = await requestUploadToken(code);
    for (const entry of pending) {
      const kind = mediaKind(entry.file);
      if (!kind) {
        entry.state.textContent = 'File format not supported';
        failures++;
        continue;
      }
      const limit = { image: uploadLimits.imageLimit, video: uploadLimits.videoLimit, audio: uploadLimits.audioLimit }[kind];
      if (entry.file.size > limit) {
        entry.state.textContent = 'File exceeds the size limit';
        failures++;
        continue;
      }
      try {
        entry.state.textContent = 'Starting upload';
        if (kind !== 'image' || entry.file.size >= uploadLimits.partSize) {
          entry.state.textContent = await sendChunkedFile(entry, token, title, kind, contributor);
        } else {
          await sendFile(entry, token, title, contributor);
          entry.state.textContent = 'Ready for review';
        }
        entry.sent = true;
        success++;
      } catch (error) {
        entry.state.textContent = error.message;
        failures++;
      }
    }
  } catch (error) {
    signInError = error.message;
  } finally {
    submitFiles.disabled = false;
    chosenFiles.disabled = false;
    uploadStatus.textContent = signInError || `${success} received.${failures ? ` ${failures} could not be uploaded.` : ''}`;
    if (!failures && !signInError) {
      chosenFiles.value = '';
      contributionForm.elements.code.value = '';
    }
  }
});

async function enableContributions() {
  const url = graduationApiUrl('settings');
  if (!url) return;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Upload server unavailable');
    uploadLimits = await response.json();
    const mib = 1024 ** 2;
    const limits = document.querySelector('#upload-limits');
    limits.textContent = `Per file: photos ${uploadLimits.imageLimit / mib} MB · video ${uploadLimits.videoLimit / mib} MB · audio ${uploadLimits.audioLimit / mib} MB`;
    limits.hidden = false;
    uploadStatus.textContent = '';
  } catch {
    uploadLimits = undefined;
  }
}
enableContributions();
