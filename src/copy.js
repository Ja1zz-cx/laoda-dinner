export const COPY_TICKET_OK = '饭票文字已复制';
export const COPY_TICKET_FAIL = '没复制上，长按饭票里的文字选中复制';
export const COPY_NO_FREE_OK = '已复制，发给小的就行';
export const COPY_NO_FREE_FAIL = '没复制上，长按上面这段话选中复制';

export async function copyText(text, { navigator: nav = globalThis.navigator, document: doc = globalThis.document } = {}) {
  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the selection-based fallback.
    }
  }

  let textarea;
  try {
    if (!doc?.body || typeof doc.createElement !== 'function' || typeof doc.execCommand !== 'function') return false;
    textarea = doc.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    doc.body.appendChild(textarea);
    try {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      return doc.execCommand('copy') === true;
    } finally {
      if (textarea.parentNode) textarea.parentNode.removeChild(textarea);
      else textarea.remove?.();
    }
  } catch {
    return false;
  }
}
