import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from "remotion";
import { ArticlePage } from "../components/ArticlePage";
import { Cursor } from "../components/Cursor";

export const SelectTextAnimation: React.FC = () => {
  const frame = useCurrentFrame();

  const iconX = 340;
  const iconY = 205;

  const cursorPath = [
    { x: 300, y: 80, frame: 0 },
    { x: 300, y: 80, frame: 10 },
    { x: 40, y: 240, frame: 25 },
    { x: iconX, y: 240, frame: 55 },
    { x: iconX, y: 240, frame: 60 },
    { x: iconX + 12, y: iconY + 20, frame: 70 },
    { x: iconX + 12, y: iconY + 20, frame: 82 },
    { x: iconX + 120, y: iconY + 60, frame: 100 },
    { x: iconX + 120, y: iconY + 60, frame: 150 },
  ];

  const frames = cursorPath.map((p) => p.frame);
  const xs = cursorPath.map((p) => p.x);

  const cursorX = interpolate(frame, frames, xs, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.ease),
  });

  const textStartX = 40;
  const textEndX = iconX;
  const showCard = frame >= 87;

  return (
    <AbsoluteFill>
      <ArticlePage
        selectionStartFrame={25}
        selectionEndFrame={55}
        cursorX={cursorX}
        textStartX={textStartX}
        textEndX={textEndX}
        yoriIconFrame={57}
        yoriIconX={iconX}
        yoriIconY={iconY}
        showCard={showCard}
        cardFrame={87}
        streamingStartFrame={92}
        streamingEndFrame={130}
      />
      <Cursor
        type="text"
        textUntilFrame={60}
        path={cursorPath}
        clicking={true}
        clickFrame={82}
      />
    </AbsoluteFill>
  );
};
