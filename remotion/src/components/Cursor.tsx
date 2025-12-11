import { interpolate, useCurrentFrame, Easing } from "remotion";

interface CursorProps {
  // Cursor type
  type?: "arrow" | "text";
  // Switch from text to arrow at this frame (for selection → click flow)
  textUntilFrame?: number;
  // For simple move
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  startFrame?: number;
  endFrame?: number;
  // For drag selection (multiple waypoints)
  path?: Array<{ x: number; y: number; frame: number }>;
  // Click animation
  clicking?: boolean;
  clickFrame?: number;
}

export const Cursor: React.FC<CursorProps> = ({
  type = "arrow",
  textUntilFrame,
  startX = 0,
  startY = 0,
  endX = 0,
  endY = 0,
  startFrame = 0,
  endFrame = 30,
  path,
  clicking = false,
  clickFrame = 0,
}) => {
  const frame = useCurrentFrame();
  
  // Determine effective cursor type (switch from text to arrow at textUntilFrame)
  const effectiveType = textUntilFrame !== undefined && frame > textUntilFrame 
    ? "arrow" 
    : type;

  let x: number;
  let y: number;

  if (path && path.length >= 2) {
    // Interpolate through path waypoints
    const frames = path.map((p) => p.frame);
    const xValues = path.map((p) => p.x);
    const yValues = path.map((p) => p.y);

    x = interpolate(frame, frames, xValues, {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.ease),
    });
    y = interpolate(frame, frames, yValues, {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.ease),
    });
  } else {
    x = interpolate(frame, [startFrame, endFrame], [startX, endX], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.ease),
    });
    y = interpolate(frame, [startFrame, endFrame], [startY, endY], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.ease),
    });
  }

  // Click animation - scale down briefly
  const scale = clicking
    ? interpolate(
        frame,
        [clickFrame - 2, clickFrame, clickFrame + 4],
        [1, 0.85, 1],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      )
    : 1;

  if (effectiveType === "text") {
    // I-beam text cursor
    return (
      <svg
        width="20"
        height="24"
        viewBox="0 0 20 24"
        style={{
          position: "absolute",
          left: x - 10, // Center the I-beam horizontally
          top: y - 12, // Center the I-beam vertically
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          filter: "drop-shadow(0px 0px 1px rgba(0,0,0,0.5))",
          zIndex: 1000,
        }}
      >
        {/* I-beam cursor */}
        <path
          d="M6 2h8M6 22h8M10 2v20"
          stroke="#000"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  // Arrow cursor (default)
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `scale(${scale})`,
        transformOrigin: "top left",
        filter: "drop-shadow(1px 1px 2px rgba(0,0,0,0.3))",
        zIndex: 1000,
      }}
    >
      {/* Classic cursor arrow */}
      <path
        d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87c.48 0 .72-.58.38-.92L6.35 2.85a.5.5 0 0 0-.85.36Z"
        fill="#fff"
        stroke="#000"
        strokeWidth="1.5"
      />
    </svg>
  );
};
