import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ToolbarCorner } from "../components/ToolbarCorner";
import { Cursor } from "../components/Cursor";

export const ClickToolbarAnimation: React.FC = () => {
  const frame = useCurrentFrame();

  const paddingTop = 24;
  const paddingRight = 24;
  const containerLeft = -30;
  const containerWidth = 640 - paddingRight - containerLeft;
  const containerHeight = 460;

  const yoriIconX = containerWidth - 100;
  const yoriIconY = 24;
  const sendButtonX = containerWidth - 56;
  const sendButtonY = 245;

  const yoriClickFrame = 45;
  const sendClickFrame = 96;

  const cursorPath = [
    { x: containerWidth / 2, y: 180, frame: 0 },
    { x: containerWidth / 2, y: 180, frame: 15 },
    { x: yoriIconX, y: yoriIconY, frame: 35 },
    { x: yoriIconX, y: yoriIconY, frame: 55 },
    { x: yoriIconX, y: yoriIconY, frame: 85 },
    { x: sendButtonX, y: sendButtonY, frame: 95 },
    { x: sendButtonX, y: sendButtonY, frame: 150 },
  ];

  const inputText = "週末は何か予定ありますか？";
  const resultData = { translation: "Do you have any plans for the weekend?" };
  const showResult = frame >= 100;

  return (
    <AbsoluteFill style={{ backgroundColor: "#dbeafe", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: paddingTop,
          left: containerLeft,
          right: paddingRight,
          height: containerHeight,
          borderTopRightRadius: "12px",
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.12)",
          overflow: "hidden",
        }}
      >
        <ToolbarCorner
          showPopup={true}
          popupFrame={50}
          inputText={inputText}
          inputStartFrame={62}
          inputEndFrame={90}
          sendClickFrame={96}
          showResult={showResult}
          resultFrame={100}
          streamingEndFrame={140}
          resultData={resultData}
        />
        <Cursor
          path={cursorPath}
          clicking={true}
          clickFrame={[yoriClickFrame, sendClickFrame]}
        />
      </div>
    </AbsoluteFill>
  );
};
