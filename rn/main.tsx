// Ziran's counterpart of the stock project's MainActivity: it starts the app that
// index.js registers and shows it in the window. The app itself never imports it.
import { AppRegistry } from "react-native";
import { renderApplication } from "ziran/react/native";
import "./index.js";
import { displayName, name } from "./app.json";

const ROOT = 1;

AppRegistry.runApplication(name, { rootTag: ROOT }, 1);

export default () => (
  <window title={displayName} w={412} h={892}>
    {renderApplication(ROOT)}
  </window>
);
