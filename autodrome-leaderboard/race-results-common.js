'use strict';

const byId = id => document.getElementById(id);
const groupName = group => 'Group ' + group;
function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, action, style = 'quiet-button') {
  const node = element('button', label, style);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function lapTime(seconds) {
  if (seconds == null) return '—';
  const milliseconds = Math.round(seconds * 1000);
  const minutes = Math.floor(milliseconds / 60000);
  const remainder = ((milliseconds % 60000) / 1000).toFixed(3);
  return minutes ? minutes + ':' + remainder.padStart(6, '0') : remainder + ' s';
}

const dialog = byId('replay-dialog');
const viewer = byId('replay-viewer');
const video = byId('replay-video');
const replayError = byId('replay-error');
const fullscreen = byId('replay-fullscreen');
video.addEventListener('error', () => {
  if (dialog.open) replayError.hidden = false;
});

function openReplay(src, title) {
  byId('replay-title').textContent = title;
  replayError.hidden = true;
  video.hidden = false;
  video.src = src;
  dialog.showModal();
  video.play().catch(() => {});
}

function updateFullscreen() {
  const expanded = document.fullscreenElement === viewer || dialog.classList.contains('expanded');
  fullscreen.textContent = expanded ? 'Exit full screen' : 'Full screen';
  fullscreen.setAttribute('aria-pressed', String(expanded));
}

fullscreen.addEventListener('click', async () => {
  if (document.fullscreenElement === viewer) {
    await document.exitFullscreen();
  } else if (!dialog.classList.contains('expanded') && document.fullscreenEnabled) {
    try {
      await viewer.requestFullscreen();
    } catch {
      dialog.classList.add('expanded');
    }
  } else {
    dialog.classList.toggle('expanded');
  }
  updateFullscreen();
});
document.addEventListener('fullscreenchange', updateFullscreen);
dialog.addEventListener('cancel', event => {
  if (dialog.classList.contains('expanded')) {
    event.preventDefault();
    dialog.classList.remove('expanded');
    updateFullscreen();
  }
});
dialog.addEventListener('close', () => {
  if (document.fullscreenElement === viewer) document.exitFullscreen().catch(() => {});
  dialog.classList.remove('expanded');
  video.pause();
  video.removeAttribute('src');
  video.load();
  updateFullscreen();
});
