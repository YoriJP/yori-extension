import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BrowserChrome } from "../components/BrowserChrome";
import { Cursor } from "../components/Cursor";
import { computeSendButtonCursorTarget } from "../constants/popupLayout";

export const ClickToolbarAnimation: React.FC = () => {
  const frame = useCurrentFrame();

  // Timeline (150 frames / 5 sec):
  // 0-12:    Browser visible, cursor at rest
  // 12-30:   Cursor moves to Yori icon
  // 30-32:   Click icon
  // 32-45:   Popup opens
  // 45-70:   Text appears in input (typing)
  // 70-82:   Cursor moves to send button
  // 82-85:   Click send button
  // 88-120:  Result streams in
  // 120-150: Hold showing completed translation

  // Send button target (uses shared popup layout + cursor anchor correction)
  const { x: sendButtonX, y: sendButtonY } = computeSendButtonCursorTarget();

  // Cursor path
  const cursorPath = [
    { x: 320, y: 240, frame: 0 },           // Start centered
    { x: 320, y: 240, frame: 12 },          // Hold
    { x: 568, y: 22, frame: 30 },           // Move to Yori icon
    { x: 568, y: 22, frame: 70 },           // Hold while typing
    { x: sendButtonX, y: sendButtonY, frame: 82 }, // Move to send button
    { x: sendButtonX, y: sendButtonY, frame: 150 }, // Hold
  ];

  // Input text
  const inputText = "お元気ですか？";

  // Result data (no pronunciation - translating Japanese to English)
  const resultData = {
    translation: "How are you?",
  };

  // Show result after clicking send button
  const showResult = frame >= 88;

  return (
    <AbsoluteFill>
      <BrowserChrome
        showPopup={true}
        popupFrame={40}
        inputText={inputText}
        inputStartFrame={50}
        inputEndFrame={68}
        sendClickFrame={84}
        showResult={showResult}
        resultFrame={88}
        streamingEndFrame={120}
        resultData={resultData}
      />
      <Cursor path={cursorPath} clicking={true} clickFrame={84} />
    </AbsoluteFill>
  );
};
