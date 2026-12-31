import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

// The About block of the profile: the running version, an update row when a
// newer release was published, and support. The words, the palette colors
// and the actions that open a page all arrive from the caller, so one
// standard component serves every platform: a browser hands over anchors,
// a device hands over the presses of its shell.
export interface AboutTheme {
  /** The usual text color, for the update row. */
  text: string;
  /** The muted color of the version line. */
  secondary: string;
  /** The rule that opens the block, drawn over the caller's surface. */
  divider: string;
}

/** One destination of the block. The component names it and hands over its
    label; the injected action decides how the platform opens it. */
export type AboutAction = (props: { id: string; label: string }) => ReactNode;

export function ProfileAbout(props: {
  version: string;
  updateVisible: boolean;
  newer?: string;
  labels: {
    about: string;
    updateRow: string;
    download: string;
    reportBug: string;
    telegram?: string;
  };
  actions: { download?: AboutAction; report: AboutAction; telegram?: AboutAction };
  theme: AboutTheme;
}): ReactNode {
  const download = props.updateVisible ? props.actions.download : undefined;
  return (
    <View
      testID="breeze-version"
      style={[styles.about, { borderTopColor: props.theme.divider }]}
    >
      <Text style={[styles.line, { color: props.theme.secondary }]}>
        {props.labels.about + " · " + props.version}
      </Text>
      {download === undefined ? undefined : (
        <View testID="breeze-update-available" style={styles.row}>
          <Text style={[styles.notice, { color: props.theme.text }]}>
            {props.labels.updateRow +
              (props.newer === undefined ? "" : " · " + props.newer)}
          </Text>
          {download({ id: "breeze-update-download", label: props.labels.download })}
        </View>
      )}
      <View style={styles.support}>
        {props.actions.report({ id: "breeze-report", label: props.labels.reportBug })}
        {props.actions.telegram && props.labels.telegram
          ? props.actions.telegram({ id: "breeze-telegram", label: props.labels.telegram })
          : undefined}
      </View>
    </View>
  );
}

// The measures of the block this component replaces: a rule after 24px of
// air, muted 13px lines at the shell's 1.5 line height, and a centered
// column with the two actions 8px apart.
const styles = StyleSheet.create({
  about: { marginTop: 24, paddingTop: 16, borderTopWidth: 1 },
  line: { fontSize: 13, lineHeight: 19.5, letterSpacing: 0.15, textAlign: "center" },
  notice: { fontSize: 14, lineHeight: 21, letterSpacing: 0.15 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline" },
  support: { marginTop: 16, alignItems: "center", gap: 8 }
});
