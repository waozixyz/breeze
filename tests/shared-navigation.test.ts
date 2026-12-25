// Exercise exactly the entry that stock Metro bundles, using Ziran's host.
import { print } from "ziran";
import { exit } from "ziran/process/process";
import { AppRegistry } from "react-native";
import { renderApplication } from "ziran/react/native";
import "../benchmarks/react-native/src-entry";

function collect(node: any, controls: Record<string, any>): void {
  if (typeof node === "function") return collect(node(), controls);
  if (Array.isArray(node)) {
    for (const child of node) collect(child, controls);
  } else if (node && typeof node === "object") {
    if (node.props?.id) controls[node.props.id] = node.props;
    collect(node.children, controls);
  }
}

function screen(selected: string) {
  const controls: Record<string, any> = {};
  collect(renderApplication(1), controls);
  for (const name of ["practice", "habits", "diary"]) {
    const tab = controls["breeze-tab-" + name];
    if (!tab || tab.role !== "tab" || tab["aria-selected"] !== (name === selected)) {
      throw "Unexpected tab state for " + name + " while showing " + selected;
    }
  }
  return controls;
}

AppRegistry.runApplication("BreezeSrcEntry", { rootTag: 1 }, 1);
screen("practice")["breeze-tab-habits"].onClick({});
screen("habits")["breeze-tab-diary"].onClick({});
screen("diary")["breeze-app-back"].onClick({});
const account = screen("practice")["breeze-account"];
if (account["aria-label"] !== "@waozi") throw "Account name missing";
account.onClick({});
const profile = screen("account");
if (!profile["breeze-version"] || profile["breeze-update-available"])
  throw "Unexpected About state";
profile["breeze-report"].onClick({});
screen("support")["breeze-app-back"].onClick({});
screen("practice");
AppRegistry.unmountApplicationComponentAtRootTag(1);
print("PASS shared navigation selection and Back");
exit(0);
