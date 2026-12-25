import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { PatternAction } from "../../../practice/runners/pattern-actions";
import { clockText, patternTitle } from "./pattern";
import { SessionScreen, type Result } from "./session-screen";
import { useSettings } from "./settings";
import { SettingsPanel } from "./settings-panel";
import { loadCues } from "./sounds";
import { filled, strings } from "./strings";
import { useTheme } from "./theme";

const RESULTS = "breathing-sessions";

async function saveResult(result: Result): Promise<void> {
  const saved = JSON.parse((await AsyncStorage.getItem(RESULTS)) ?? "[]") as unknown[];
  saved.push({ ...result, endedAt: Date.now() });
  await AsyncStorage.setItem(RESULTS, JSON.stringify(saved));
}

export default function App() {
  const theme = useTheme();
  useEffect(() => {
    loadCues(() => Alert.alert(strings.sounds, strings.soundFailed));
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={theme.dark ? "light-content" : "dark-content"} />
      <Patterns />
    </SafeAreaProvider>
  );
}

function Patterns() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [settings, change] = useSettings();
  const [active, setActive] = useState(false);
  const [result, setResult] = useState<Result>();

  const onEnd = useCallback((ended?: Result) => {
    setActive(false);
    setResult(ended);
    if (ended) {
      saveResult(ended);
    }
  }, []);

  if (settings === undefined) {
    return <View style={[styles.fill, { backgroundColor: theme.background }]} />;
  }
  if (active) {
    return <SessionScreen settings={settings} onChange={change} onEnd={onEnd} />;
  }
  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.home,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }
      ]}
    >
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
        {strings.title}
      </Text>
      {result ? (
        <Text testID="result" style={[styles.result, { color: theme.muted }]}>
          {[
            filled(strings.resultsPattern, patternTitle(result.pattern)),
            filled(strings.resultsCycles, result.cycles),
            filled(strings.resultsDuration, clockText(result.seconds))
          ].join(" · ")}
        </Text>
      ) : null}
      <PatternAction
        id="start"
        colors={theme}
        label={strings.start}
        onPress={() => setActive(true)}
      />
      <SettingsPanel settings={settings} onChange={change} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  home: { gap: 12, paddingHorizontal: 16 },
  title: { fontSize: 20, fontWeight: "600", textAlign: "center" },
  result: { fontSize: 16, textAlign: "center" }
});
