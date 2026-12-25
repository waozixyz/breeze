// Stock Android bundle check for the production navigation components.
import { useState } from "react";
import { AppRegistry, View } from "react-native";
import { AccountButton } from "../../src/navigation/account-button";
import { PageHeader } from "../../src/navigation/page-header";
import { TabBar } from "../../src/navigation/tab-bar";

const ITEMS = [
  { id: "practice", label: "Practice" },
  { id: "diary", label: "Diary" },
  { id: "habits", label: "Habits" }
];

function SrcEntry() {
  const [selected, select] = useState("practice");
  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title={selected}
        color="#101418"
        divider="#607080"
        back={{ label: "Back", onPress: () => select(ITEMS[0].id) }}
      />
      <AccountButton
        signedIn={true}
        username="waozi"
        fallback="Profile"
        color="#101418"
        onPress={() => select("account")}
      />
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
    </View>
  );
}

AppRegistry.registerComponent("BreezeSrcEntry", () => SrcEntry);
