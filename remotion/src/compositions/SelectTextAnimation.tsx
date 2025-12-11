import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from "remotion";
import { ArticlePage } from "../components/ArticlePage";
import { Cursor } from "../components/Cursor";

export const SelectTextAnimation: React.FC = () => {
  const frame = useCurrentFrame();

  // Timeline (150 frames / 5 sec):
  // 0-15:    Page visible, cursor at rest
  // 15-30:   Cursor moves to start of Japanese text
  // 30-65:   Drag to select the full phrase
  // 65-75:   Yori icon appears
  // 75-90:   Cursor moves to click the icon
  // 90-95:   Click animation
  // 95-110:  Translation card appears
  // 110-150: Hold showing result

  // Icon position (where cursor ends selection, where icon appears)
  const iconX = 380;
  const iconY = 210;

  // Cursor path: start → text start → text end → icon → hold
  const cursorPath = [
    { x: 300, y: 80, frame: 0 }, // Start position
    { x: 300, y: 80, frame: 15 }, // Hold
    { x: 45, y: 210, frame: 30 }, // Move to start of Japanese text (lower/left)
    { x: iconX, y: iconY, frame: 65 }, // Drag to end of text
    { x: iconX, y: iconY, frame: 75 }, // Hold (icon appears)
    { x: iconX + 12, y: iconY + 20, frame: 90 }, // Move to click icon
    { x: iconX + 120, y: iconY + 60, frame: 110 }, // Slide right after card shows
    { x: iconX + 120, y: iconY + 60, frame: 150 }, // Hold
  ];

  // Helper to get current cursor position for syncing selection
  const frames = cursorPath.map((p) => p.frame);
  const xs = cursorPath.map((p) => p.x);

  const cursorX = interpolate(frame, frames, xs, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.ease),
  });

  // Text bounds for selection highlight sync
  const textStartX = 45;
  const textEndX = iconX; // end of drag

  // Show card after clicking icon (frame 95)
  const showCard = frame >= 95;

  return (
    <AbsoluteFill>
      <ArticlePage
        selectionStartFrame={30}
        selectionEndFrame={65}
        cursorX={cursorX}
        textStartX={textStartX}
        textEndX={textEndX}
        yoriIconFrame={67}
        yoriIconX={iconX}
        yoriIconY={iconY}
        showCard={showCard}
        cardFrame={95}
        streamingStartFrame={100}
        streamingEndFrame={135}
      />
      <Cursor
        type="text"
        textUntilFrame={68}
        path={cursorPath}
        clicking={true}
        clickFrame={92}
      />
    </AbsoluteFill>
  );
};
