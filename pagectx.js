'use strict';
// Menu kontekstowe strony (prawy przycisk myszy): pomocnicze funkcje procesu głównego. Menu rysuje okno (src/js/39-pagemenu.js); tu opisujemy miejsce kliknięcia
// (zdarzenie 'context-menu' karty) w postaci bezpiecznej do przesłania oraz sprawdzamy, że akcja dotyczy karty tego samego okna.
const str = (v, n = 2048) => typeof v === 'string' ? v.slice(0, n) : '';
const bool = v => !!v;
const MEDIA = ['none', 'image', 'audio', 'video', 'canvas', 'file', 'plugin'];
function info(p) {
  p = p || {}; const ef = p.editFlags || {}, mf = p.mediaFlags || {};
  return {
    x: Number(p.x) | 0, y: Number(p.y) | 0, linkURL: str(p.linkURL, 8192), linkText: str(p.linkText, 300), srcURL: str(p.srcURL, 8192), mediaType: MEDIA.includes(p.mediaType) ? p.mediaType : 'none',
    hasImageContents: bool(p.hasImageContents), selectionText: str(p.selectionText, 2000), isEditable: bool(p.isEditable), pageURL: str(p.pageURL, 8192), frameURL: str(p.frameURL, 8192),
    misspelledWord: str(p.misspelledWord, 100), suggestions: Array.isArray(p.dictionarySuggestions) ? p.dictionarySuggestions.slice(0, 5).map(s => str(s, 100)).filter(Boolean) : [],
    formControlType: str(p.formControlType, 40), inputFieldType: str(p.inputFieldType, 40),
    edit: { undo: bool(ef.canUndo), redo: bool(ef.canRedo), cut: bool(ef.canCut), copy: bool(ef.canCopy), paste: bool(ef.canPaste), delete: bool(ef.canDelete), selectAll: bool(ef.canSelectAll) },
    media: { paused: bool(mf.isPaused), muted: bool(mf.isMuted), loop: bool(mf.isLooping), controls: bool(mf.isControlsVisible), canToggleControls: bool(mf.canToggleControls), canLoop: bool(mf.canLoop),
      pip: bool(mf.canShowPictureInPicture), inPip: bool(mf.isShowingPictureInPicture), canSave: bool(mf.canSave), hasAudio: bool(mf.hasAudio) }
  };
}
// karta musi należeć do okna, które o coś prosi (tak samo jak przy 'page-colors')
function guest(webContents, sender, id) {
  if (!Number.isInteger(id)) return null;
  const wc = webContents.fromId(id); if (!wc || wc.isDestroyed() || wc.hostWebContents !== sender) return null; return wc;
}
const okUrl = u => typeof u === 'string' && u.length < 8192 && /^https?:\/\//i.test(u);
// operacje na odtwarzaczu (element <video>/<audio> pod kursorem; w niestandardowych odtwarzaczach – pierwszy grający lub pierwszy na stronie)
const MEDIA_OPS = { play: 'v.paused?v.play():v.pause();', mute: 'v.muted=!v.muted;', loop: 'v.loop=!v.loop;', controls: 'v.controls=!v.controls;',
  pip: 'document.pictureInPictureElement===v?document.exitPictureInPicture():v.requestPictureInPicture();' };
function mediaJs(op, x, y, zoom) {
  if (!Object.prototype.hasOwnProperty.call(MEDIA_OPS, op)) return '';
  const z = Number(zoom) > 0 ? Number(zoom) : 1, X = Number(x) || 0, Y = Number(y) || 0;
  return '(()=>{try{const X=' + X + '/' + z + ',Y=' + Y + '/' + z + ';const v=document.elementsFromPoint(X,Y).find(e=>/^(VIDEO|AUDIO)$/.test(e.tagName))||[...document.querySelectorAll("video,audio")].find(e=>!e.paused)||document.querySelector("video,audio");if(!v)return false;' + MEDIA_OPS[op] + 'return true;}catch(e){return false;}})()';
}
const pageFileName = title => (String(title || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'strona') + '.html';
module.exports = { info, guest, okUrl, mediaJs, pageFileName, str, MEDIA_OPS };
