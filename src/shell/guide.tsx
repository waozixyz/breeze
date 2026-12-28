// Lumi's onboarding tour for the Breeze shell.

import { viewport } from "ziran";
import { toast } from "waozi/practice/embedded";
import { Guide as LumiGuide } from "waozi/lumi/guide-view";
import { practiceStartId } from "waozi/practice/embedded";
import { filled } from "ziran/text/format";
import {
  guide,
  guideBack,
  guideFinish,
  guideNext,
  guideOpen,
  guideSteps,
  guideStoreFailed
} from "./state";
import { t } from "../i18n/locale";

const stepKeys = [
  "breeze_guide_welcome",
  "breeze_guide_tabs",
  "breeze_guide_account",
  "breeze_guide_done"
];

export function Guide(props: { locale: () => number }) {
  if (!guideOpen.value) {
    return null;
  }
  const text = (key: string) => t(props.locale(), key);
  return [
    toast("breeze-guide-failed", () =>
      guideStoreFailed.value ? text("breeze_guide_unavailable") : ""
    ),
    <LumiGuide
      id="breeze-guide"
      iconActions
      topLeftPanel={() => guide.value.step === 0}
      avoid={() => guide.value.step === 1 || guide.value.step === 2
        ? practiceStartId().replace("practice-start-", "practice-title-") : ""}
      open={() => guideOpen.value}
      anchor={() =>
        guide.value.step === 0
          ? viewport().height < 480 && viewport().width > viewport().height
            ? "practice-home-carousel-next"
            : practiceStartId()
          : ["breeze-bottom-nav", "breeze-tab-profile", "practice-kinds"][
              guide.value.step - 1
            ]
      }
      index={() => guide.value.step}
      count={guideSteps}
      text={() => text(stepKeys[guide.value.step])}
      labels={{
        title: () => text("breeze_guide_title"),
        previous: () => text("breeze_guide_back"),
        next: () => text("breeze_guide_next"),
        finish: () => text("breeze_guide_finish"),
        close: () => text("breeze_guide_skip"),
        progress: (current, total) => filled(text("breeze_guide_step"), current, total)
      }}
      onPrevious={guideBack}
      onNext={guideNext}
      onClose={guideFinish}
    />
  ];
}
