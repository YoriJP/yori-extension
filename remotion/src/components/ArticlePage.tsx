import { interpolate, useCurrentFrame, Easing, Img, staticFile } from "remotion";

interface ArticlePageProps {
  // Selection animation - cursor position based
  selectionStartFrame: number;
  selectionEndFrame: number;
  // Cursor X position for synced selection
  cursorX: number;
  textStartX: number;
  textEndX: number;
  // Yori icon appearance
  yoriIconFrame: number;
  yoriIconX: number;
  yoriIconY: number;
  // Translation card
  showCard: boolean;
  cardFrame: number;
  // Streaming result animation
  streamingStartFrame?: number;
  streamingEndFrame?: number;
}

export const ArticlePage: React.FC<ArticlePageProps> = ({
  selectionStartFrame,
  selectionEndFrame,
  cursorX,
  textStartX,
  textEndX,
  yoriIconFrame,
  yoriIconX,
  yoriIconY,
  showCard,
  cardFrame,
  streamingStartFrame = 100,
  streamingEndFrame = 130,
}) => {
  const frame = useCurrentFrame();
  
  // Translation result with streaming animation
  const translationText = "A hidden café tourists haven't discovered yet";
  const streamingProgress = interpolate(
    frame,
    [streamingStartFrame, streamingEndFrame],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const visibleChars = Math.floor(streamingProgress * translationText.length);
  const displayedTranslation = translationText.slice(0, visibleChars);
  const isStreaming = frame >= streamingStartFrame && frame < streamingEndFrame;
  const showCursor = isStreaming && Math.floor(frame / 4) % 2 === 0;

  // Selection progress based on cursor X position (synced with cursor)
  const isSelecting = frame >= selectionStartFrame && frame <= selectionEndFrame;
  const selectionProgress = isSelecting
    ? Math.max(0, Math.min(1, (cursorX - textStartX) / (textEndX - textStartX)))
    : frame > selectionEndFrame
    ? 1
    : 0;

  // Yori icon fade in
  const yoriOpacity = interpolate(
    frame,
    [yoriIconFrame, yoriIconFrame + 8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const yoriScale = interpolate(
    frame,
    [yoriIconFrame, yoriIconFrame + 8],
    [0.8, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.5)),
    }
  );

  // Hide icon when card appears
  const iconVisible = !showCard || frame < cardFrame;

  // Card animation
  const cardOpacity = showCard
    ? interpolate(frame, [cardFrame, cardFrame + 10], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const cardScale = showCard
    ? interpolate(frame, [cardFrame, cardFrame + 10], [0.95, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.ease),
      })
    : 0.95;

  // The selectable Japanese text
  const selectableText = "観光客がまだ発見していない隠れ家カフェ";
  const charsToSelect = Math.floor(selectionProgress * selectableText.length);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: "#ffffff",
        fontFamily: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif',
        padding: "32px 40px",
        boxSizing: "border-box",
        position: "relative",
      }}
    >
      {/* Article Header */}
      <h1
        style={{
          fontSize: "26px",
          fontWeight: "700",
          color: "#242424",
          marginBottom: "12px",
          lineHeight: 1.4,
        }}
      >
        京都の秘密スポット
      </h1>

      {/* Author line */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          marginBottom: "24px",
          fontSize: "13px",
          color: "#6b6b6b",
        }}
      >
        <div
          style={{
            width: "22px",
            height: "22px",
            borderRadius: "50%",
            backgroundColor: "#e0e0e0",
          }}
        />
        <span>Travel Japan</span>
        <span style={{ color: "#b0b0b0" }}>·</span>
        <span>3 min</span>
      </div>

      {/* Article content */}
      <div style={{ fontSize: "17px", color: "#242424", lineHeight: 1.9 }}>
        <p style={{ marginBottom: "16px" }}>
          観光客が知らない京都がある。
        </p>
        <p style={{ marginBottom: "16px" }}>
          {/* Selectable text with progressive highlight synced to cursor */}
          <span
            style={{
              backgroundColor:
                charsToSelect > 0 ? "rgba(66, 133, 244, 0.25)" : "transparent",
              borderRadius: "2px",
              padding: charsToSelect > 0 ? "2px 0" : "0",
            }}
          >
            {selectableText.slice(0, charsToSelect)}
          </span>
          <span>{selectableText.slice(charsToSelect)}</span>
          <span>や静かな路地裏を巡る旅。</span>
        </p>

        {/* Skeleton lines */}
        <div style={{ marginTop: "20px" }}>
          {[100, 85, 70].map((width, i) => (
            <div
              key={i}
              style={{
                height: "14px",
                backgroundColor: "#f0f0f0",
                borderRadius: "4px",
                marginBottom: "10px",
                width: `${width}%`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Yori Icon - positioned at cursor location */}
      {frame >= yoriIconFrame && iconVisible && (
        <div
          style={{
            position: "absolute",
            left: yoriIconX + 8,
            top: yoriIconY + 8,
            transform: `scale(${yoriScale})`,
            transformOrigin: "top left",
            opacity: yoriOpacity,
          }}
        >
          <Img
            src={staticFile("icon/32.png")}
            style={{
              width: 24,
              height: 24,
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.3))",
            }}
          />
        </div>
      )}

      {/* Translation Card - Centered to fit in viewport */}
      {showCard && frame >= cardFrame && (
        <div
          style={{
            position: "absolute",
            left: 140,
            top: 100,
            width: "360px",
            backgroundColor: "#18181b",
            borderRadius: "12px",
            boxShadow: "0 8px 30px rgba(0,0,0,0.3)",
            border: "1px solid rgba(255,255,255,0.08)",
            opacity: cardOpacity,
            transform: `scale(${cardScale})`,
            transformOrigin: "top center",
            overflow: "hidden",
          }}
        >
          {/* Header - Matching DraggableCard exactly */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 10px 8px 12px",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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

          {/* Input area - showing selected text */}
          <div style={{ padding: "0 12px 12px 12px" }}>
            <div
              style={{
                backgroundColor: "#27272a",
                borderRadius: "12px",
                padding: "12px",
                minHeight: "50px",
                position: "relative",
              }}
            >
              <span
                style={{
                  color: "#fafafa",
                  fontSize: "14px",
                  fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
                }}
              >
                {selectableText}
              </span>
            </div>
          </div>

          {/* Result area - with streaming animation */}
          {frame >= streamingStartFrame && (
            <div style={{ padding: "0 12px 12px 12px" }}>
              <div
                style={{
                  backgroundColor: "#27272a",
                  borderRadius: "12px",
                  padding: "14px",
                }}
              >
                {/* Streaming Translation */}
                <div
                  style={{
                    fontSize: "15px",
                    fontWeight: "500",
                    color: "#fafafa",
                    lineHeight: 1.5,
                    fontFamily: "system-ui, -apple-system, sans-serif",
                    minHeight: "24px",
                    marginBottom: "6px",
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
  );
};
