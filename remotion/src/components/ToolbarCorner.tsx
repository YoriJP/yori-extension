import {
  interpolate,
  useCurrentFrame,
  Easing,
  Img,
  staticFile,
} from "remotion";
import { POPUP_WIDTH } from "../constants/popupLayout";

interface ToolbarCornerProps {
  showPopup?: boolean;
  popupFrame?: number;
  inputText?: string;
  inputStartFrame?: number;
  inputEndFrame?: number;
  sendClickFrame?: number;
  showResult?: boolean;
  resultFrame?: number;
  streamingEndFrame?: number;
  resultData?: {
    translation: string;
  };
}

export const ToolbarCorner: React.FC<ToolbarCornerProps> = ({
  showPopup = false,
  popupFrame = 0,
  inputText = "",
  inputStartFrame = 0,
  inputEndFrame = 30,
  sendClickFrame,
  showResult = false,
  resultFrame = 0,
  streamingEndFrame = 120,
  resultData,
}) => {
  const frame = useCurrentFrame();

  const sendButtonScale = sendClickFrame
    ? interpolate(
        frame,
        [sendClickFrame - 2, sendClickFrame, sendClickFrame + 4],
        [1, 0.85, 1],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      )
    : 1;

  const popupOpacity = showPopup
    ? interpolate(frame, [popupFrame, popupFrame + 10], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const popupY = showPopup
    ? interpolate(frame, [popupFrame, popupFrame + 10], [-8, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.ease),
      })
    : -8;

  const inputProgress = interpolate(
    frame,
    [inputStartFrame, inputEndFrame],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const visibleInputChars = Math.floor(inputProgress * inputText.length);
  const displayedInput = inputText.slice(0, visibleInputChars);

  const translationText = resultData?.translation ?? "";
  const streamingProgress = showResult
    ? interpolate(frame, [resultFrame, streamingEndFrame], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;
  const visibleResultChars = Math.floor(
    streamingProgress * translationText.length
  );
  const displayedTranslation = translationText.slice(0, visibleResultChars);
  const isStreaming =
    showResult && frame >= resultFrame && frame < streamingEndFrame;
  const showCursor = isStreaming && Math.floor(frame / 4) % 2 === 0;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          height: 48,
          backgroundColor: "#dee1e6",
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          padding: "0 14px",
          gap: "10px",
          borderBottom: "1px solid #c4c7cc",
          borderTopRightRadius: "12px",
        }}
      >
        <div
          style={{
            flex: 1,
            height: "32px",
            backgroundColor: "#f1f3f4",
            borderRadius: "0 16px 16px 0",
            marginLeft: "-30px",
          }}
        />
        <div
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "6px",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={staticFile("icon/32.png")}
            style={{ width: 28, height: 28 }}
          />
        </div>
        <div
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#5f6368">
            <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z" />
          </svg>
        </div>
        <div
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#5f6368">
            <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
          </svg>
        </div>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          backgroundColor: "#f5f5f5",
          position: "relative",
          display: "flex",
          justifyContent: "flex-end",
          padding: "12px 14px",
        }}
      >
        {showPopup && (
          <div
            style={{
              width: POPUP_WIDTH,
              backgroundColor: "#18181b",
              borderRadius: "12px",
              boxShadow: "0 8px 30px rgba(0,0,0,0.25)",
              border: "1px solid rgba(255,255,255,0.08)",
              opacity: popupOpacity,
              transform: `translateY(${popupY}px)`,
              overflow: "hidden",
              alignSelf: "flex-start",
            }}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 10px 8px 12px",
                borderBottom: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <Img
                  src={staticFile("icon/32.png")}
                  style={{ width: 20, height: 20 }}
                />
                <span
                  style={{
                    color: "#fafafa",
                    fontSize: "13px",
                    fontWeight: "600",
                    letterSpacing: "0.025em",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                  }}
                >
                  Yori
                </span>
              </div>
              <div style={{ display: "flex", gap: "2px" }}>
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#a1a1aa">
                    <path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
                  </svg>
                </div>
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#a1a1aa">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Mode tabs */}
            <div style={{ padding: "12px 12px 0 12px" }}>
              <div
                style={{
                  display: "flex",
                  gap: "4px",
                  backgroundColor: "#27272a",
                  padding: "4px",
                  borderRadius: "8px",
                }}
              >
                {[
                  {
                    label: "Translate",
                    active: true,
                    icon: "M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z",
                  },
                  {
                    label: "Polish",
                    active: false,
                    icon: "M12 2L9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2z",
                  },
                  {
                    label: "Summarize",
                    active: false,
                    icon: "M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z",
                  },
                ].map((tab) => (
                  <div
                    key={tab.label}
                    style={{
                      flex: 1,
                      padding: "6px 8px",
                      borderRadius: "6px",
                      backgroundColor: tab.active ? "#3f3f46" : "transparent",
                      color: tab.active ? "#fff" : "#71717a",
                      fontSize: "11px",
                      fontWeight: "500",
                      textAlign: "center",
                      fontFamily: "system-ui, -apple-system, sans-serif",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill={tab.active ? "#60a5fa" : "#71717a"}
                    >
                      <path d={tab.icon} />
                    </svg>
                    {tab.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Language selectors */}
            <div
              style={{
                padding: "12px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  backgroundColor: "#27272a",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  fontSize: "12px",
                  color: "#fafafa",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  fontWeight: "500",
                }}
              >
                Japanese
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#71717a">
                <path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z" />
              </svg>
              <div
                style={{
                  flex: 1,
                  backgroundColor: "#27272a",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  fontSize: "12px",
                  color: "#fafafa",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  fontWeight: "500",
                }}
              >
                English
              </div>
            </div>

            {/* Input */}
            <div style={{ padding: "0 12px 12px 12px" }}>
              <div
                style={{
                  backgroundColor: "#27272a",
                  borderRadius: "12px",
                  padding: "12px",
                  minHeight: "60px",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    color: displayedInput ? "#fafafa" : "#71717a",
                    fontSize: "14px",
                    fontFamily:
                      '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
                  }}
                >
                  {displayedInput || "Enter text to translate..."}
                </span>
                <div
                  style={{
                    position: "absolute",
                    bottom: "10px",
                    right: "10px",
                    width: "26px",
                    height: "26px",
                    backgroundColor: displayedInput ? "#fff" : "#3f3f46",
                    borderRadius: "6px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `scale(${sendButtonScale})`,
                    transformOrigin: "center center",
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill={displayedInput ? "#18181b" : "#71717a"}
                  >
                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Result */}
            {showResult && frame >= resultFrame && resultData && (
              <div style={{ padding: "0 12px 12px 12px" }}>
                <div
                  style={{
                    backgroundColor: "#27272a",
                    borderRadius: "12px",
                    padding: "14px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: "500",
                      color: "#fafafa",
                      lineHeight: 1.5,
                      fontFamily: "system-ui, -apple-system, sans-serif",
                      minHeight: "24px",
                    }}
                  >
                    {displayedTranslation}
                    {showCursor && (
                      <span
                        style={{
                          borderRight: "2px solid #60a5fa",
                          marginLeft: "1px",
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
