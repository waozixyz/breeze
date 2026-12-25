// Stock-toolchain entry for the production components in src/. Unlike App.tsx,
// which duplicates them for comparison, this imports the real source files, so
// Metro has to resolve and bundle imports that reach outside this folder.
import { useState } from "react";
import { AppRegistry, Pressable, Text, View } from "react-native";
import { AppIcon } from "../../src/navigation/app-icon";
import { TabBar } from "../../src/navigation/tab-bar";

const ITEMS = [
  { id: "practice", label: "Practice" },
  { id: "diary", label: "Diary" },
  { id: "habits", label: "Habits" }
];

function SrcEntry() {
  const [selected, select] = useState("practice");
  return (
    <View>
      <TabBar
        items={ITEMS}
        selected={selected}
        compact={false}
        density="standard"
        colors={{
          surface: "#ffffff",
          text: "#101418",
          secondary: "#607080",
          indicator: "#101418",
          onIndicator: "#ffffff"
        }}
        onSelect={select}
      />
      <Pressable testID="src-check-first" onPress={() => select(ITEMS[0].id)}>
        <Text>First</Text>
      </Pressable>
      <Pressable testID="src-check-last" onPress={() => select(ITEMS[ITEMS.length - 1].id)}>
        <Text>Last</Text>
      </Pressable>
      <AppIcon id="more" size={24} color="#101418" />
    </View>
  );
}

AppRegistry.registerComponent("BreezeSrcEntry", () => SrcEntry);
