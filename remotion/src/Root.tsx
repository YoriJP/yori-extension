import { Composition } from "remotion";
import { SelectTextAnimation } from "./compositions/SelectTextAnimation";
import { ClickToolbarAnimation } from "./compositions/ClickToolbarAnimation";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SelectText"
        component={SelectTextAnimation}
        durationInFrames={150}
        fps={30}
        width={640}
        height={480}
      />
      <Composition
        id="ClickToolbar"
        component={ClickToolbarAnimation}
        durationInFrames={150}
        fps={30}
        width={640}
        height={480}
      />
    </>
  );
};
