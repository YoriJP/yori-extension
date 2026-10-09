import { zIndex } from '@/lib/design';
import { CARD_OFFSET, THUMB_ID, THUMB_SIZE } from './constants';
import { getInnerContainer } from './container';

export interface ThumbClickPayload {
  text: string;
  x: number;
  y: number;
}

type ThumbClickHandler = (payload: ThumbClickPayload) => void;

let onThumbClick: ThumbClickHandler | null = null;

export function setThumbClickHandler(handler: ThumbClickHandler) {
  onThumbClick = handler;
}

function attachThumbClickHandler(thumb: HTMLDivElement) {
  if (thumb.dataset.handlersBound === 'true') return;

  thumb.addEventListener('click', (event) => {
    const text = thumb.dataset.text ?? '';
    if (!text || !onThumbClick) return;

    event.preventDefault();
    event.stopPropagation();

    const rect = thumb.getBoundingClientRect();
    onThumbClick({ text, x: rect.left, y: rect.top });
  });

  thumb.dataset.handlersBound = 'true';
}

function createThumb(): HTMLDivElement {
  const inner = getInnerContainer();
  let thumb = inner.querySelector(`#${THUMB_ID}`) as HTMLDivElement | null;

  if (!thumb) {
    thumb = document.createElement('div');
    thumb.id = THUMB_ID;

    thumb.style.position = 'absolute';
    thumb.style.zIndex = String(zIndex.overlay);
    thumb.style.cursor = 'pointer';
    thumb.style.userSelect = 'none';
    thumb.style.width = `${THUMB_SIZE}px`;
    thumb.style.height = `${THUMB_SIZE}px`;
    thumb.style.visibility = 'hidden';

    const img = document.createElement('img');
    img.src = browser.runtime.getURL('icon/96.png' as import('wxt/browser').PublicPath);
    img.style.display = 'block';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))';
    thumb.appendChild(img);

    thumb.addEventListener('mousemove', (event) => event.stopPropagation());

    inner.appendChild(thumb);
  }

  attachThumbClickHandler(thumb);
  return thumb;
}

export function showThumb(pageX: number, pageY: number, selectedText: string) {
  const thumb = createThumb();

  const posX = pageX + CARD_OFFSET;
  const posY = pageY + CARD_OFFSET;

  thumb.style.left = `${posX}px`;
  thumb.style.top = `${posY}px`;
  thumb.style.visibility = 'visible';
  thumb.style.opacity = '1';
  thumb.dataset.text = selectedText;
}

export function hideThumb() {
  const inner = getInnerContainer();
  const thumb = inner.querySelector(`#${THUMB_ID}`) as HTMLDivElement | null;
  if (thumb) {
    thumb.style.visibility = 'hidden';
  }
}
