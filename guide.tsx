// Lumi's onboarding tour for the Breeze shell.

import { viewport } from "ziran";
import { filled } from "ziran/text/format";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import {
  guide,
  guideBack,
  guideFinish,
  guideNext,
  guideOpen,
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
  const text = (key: string) => t(props.locale(), key);
  const step = guide.value.step;
  return (
    <Dialog
      id="breeze-guide"
      open={() => guideOpen.value}
      label={() => text("breeze_guide_title")}
      width={() => Math.min(440, Math.max(0, viewport().width - 32))}
      onCancel={guideFinish}
      scrollable={true}
    >
      <DialogBody>
        <h2>{text("breeze_guide_title")}</h2>
        <p when={guideStoreFailed.value} role="alert">
          {text("breeze_guide_unavailable")}
        </p>
        <p>{text(stepKeys[step])}</p>
        <p className="breeze-guide-count">
          {filled(text("breeze_guide_step"), step + 1, guideSteps)}
        </p>
      </DialogBody>
      <DialogActions>
        <button className="mui-text" id="breeze-guide-skip" onClick={guideFinish}>
          {text("breeze_guide_skip")}
        </button>
        <button className="mui-text" disabled={step === 0} onClick={guideBack}>
          {text("breeze_guide_back")}
        </button>
        <button className="mui-filled" id="breeze-guide-next" onClick={guideNext}>
          {text(step + 1 >= guideSteps ? "breeze_guide_finish" : "breeze_guide_next")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
