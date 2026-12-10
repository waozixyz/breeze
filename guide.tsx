// The Lumi onboarding tab: a four-step tour over the shell.

import { filled } from "ziran/text/format";
import {
  guide,
  guideBack,
  guideFinish,
  guideNext,
  guideReplay,
  guideSteps,
  guideStoreFailed
} from "./state";
import { t } from "./locale";

const stepKeys = [
  "breeze_guide_welcome",
  "breeze_guide_tabs",
  "breeze_guide_account",
  "breeze_guide_done"
];

export function Guide(props: { locale: () => number }) {
  const progress = () => guide.value;
  const locale = props.locale;
  return (
    <section className="breeze-panel">
      <p when={guideStoreFailed.value} role="alert">
        {t(locale(), "breeze_guide_unavailable")}
      </p>
      <div when={!progress().done}>
        <h1>{t(locale(), "breeze_guide_title")}</h1>
        <p className="breeze-guide-text">{t(locale(), stepKeys[progress().step])}</p>
        <p className="breeze-guide-count">
          {filled(t(locale(), "breeze_guide_step"), progress().step + 1, guideSteps)}
        </p>
        <div className="breeze-guide-actions">
          <button
            className="mui-text"
            disabled={progress().step === 0}
            onClick={guideBack}
          >
            {t(locale(), "breeze_guide_back")}
          </button>
          <button className="mui-filled" id="breeze-guide-next" onClick={guideNext}>
            {progress().step + 1 >= guideSteps
              ? t(locale(), "breeze_guide_finish")
              : t(locale(), "breeze_guide_next")}
          </button>
        </div>
      </div>
      <div when={progress().done}>
        <h1>{t(locale(), "breeze_guide_title")}</h1>
        <p className="breeze-guide-text">{t(locale(), "breeze_guide_done")}</p>
        <div className="breeze-guide-actions">
          <button className="mui-text" id="breeze-guide-again" onClick={guideReplay}>
            {t(locale(), "breeze_guide_again")}
          </button>
        </div>
      </div>
    </section>
  );
}
