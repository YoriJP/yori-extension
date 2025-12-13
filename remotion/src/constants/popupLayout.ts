export const VIEWPORT_WIDTH = 640;
export const POPUP_TOP = 40;
export const POPUP_RIGHT = 20;
export const POPUP_WIDTH = 340;

export const HEADER_HEIGHT = 44; // explicit toolbar height
export const HEADER_HORIZONTAL_PADDING = 16; // matches toolbar padding

export const TABS_HEIGHT = 44; // derived from padding + tab height
export const TABS_HORIZONTAL_PADDING = 12;

export const LANGUAGE_HEIGHT = 44;
export const LANGUAGE_HORIZONTAL_PADDING = 12;

export const INPUT_PADDING = 12;
export const INPUT_CONTENT_HEIGHT = 60;
export const INPUT_CONTAINER_TOP_PADDING = 0;
export const INPUT_CONTAINER_BOTTOM_PADDING = 12;

export const BUTTON_SIZE = 26;
export const BUTTON_OFFSET = 10;

export const POPUP_BORDER_RADIUS = 12;

export function computeSendButtonCenter(viewportWidth = VIEWPORT_WIDTH) {
  const popupLeft = viewportWidth - POPUP_RIGHT - POPUP_WIDTH;
  const inputWidth = POPUP_WIDTH - INPUT_PADDING * 2;
  const inputHeight = INPUT_CONTENT_HEIGHT + INPUT_PADDING * 2;

  const buttonCenterX =
    popupLeft + INPUT_PADDING + (inputWidth - BUTTON_OFFSET - BUTTON_SIZE / 2);

  const buttonCenterY =
    POPUP_TOP +
    HEADER_HEIGHT +
    TABS_HEIGHT +
    LANGUAGE_HEIGHT +
    INPUT_CONTAINER_TOP_PADDING +
    (inputHeight - BUTTON_OFFSET - BUTTON_SIZE / 2);

  return { x: buttonCenterX, y: buttonCenterY };
}

export function computeSendButtonCursorTarget(options?: {
  viewportWidth?: number;
  cursorAnchorX?: number;
  cursorAnchorY?: number;
}) {
  // cursorAnchor tweaks align the arrow tip (top-left anchored) to the button center
  const { viewportWidth = VIEWPORT_WIDTH, cursorAnchorX = -21, cursorAnchorY = 4 } = options ?? {};
  const center = computeSendButtonCenter(viewportWidth);
  return { x: center.x + cursorAnchorX, y: center.y + cursorAnchorY };
}
