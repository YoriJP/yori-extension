import { interpolate, useCurrentFrame, Easing } from "remotion";

interface CursorProps {
  type?: "arrow" | "text";
  textUntilFrame?: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  startFrame?: number;
  endFrame?: number;
  path?: Array<{ x: number; y: number; frame: number }>;
  clicking?: boolean;
  clickFrame?: number | number[];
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

  const effectiveType =
    textUntilFrame !== undefined && frame > textUntilFrame ? "arrow" : type;

  let x: number;
  let y: number;

  if (path && path.length >= 2) {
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

  let scale = 1;
  if (clicking) {
    const clickFrames = Array.isArray(clickFrame) ? clickFrame : [clickFrame];
    for (const cf of clickFrames) {
      if (frame >= cf - 2 && frame <= cf + 4) {
        scale = interpolate(frame, [cf - 2, cf, cf + 4], [1, 0.85, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        break;
      }
    }
  }

  if (effectiveType === "text") {
    return (
      <svg
        width="20"
        height="24"
        viewBox="0 0 20 24"
        style={{
          position: "absolute",
          left: x - 10,
          top: y - 12,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          filter: "drop-shadow(0px 0px 1px rgba(0,0,0,0.5))",
          zIndex: 1000,
        }}
      >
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
      <path
        d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87c.48 0 .72-.58.38-.92L6.35 2.85a.5.5 0 0 0-.85.36Z"
        fill="#fff"
        stroke="#000"
        strokeWidth="1.5"
      />
    </svg>
  );
};
