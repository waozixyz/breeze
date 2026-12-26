import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { accountLabel } from "./account-label";
import { AppIcon } from "./app-icon";

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flexShrink: 0,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1
  },
  label: { minWidth: 0, flexShrink: 1, fontWeight: "500", textTransform: "none" }
});

export function AccountButton(props: {
  signedIn: boolean;
  username: string;
  fallback: string;
  avatar?: ReactNode;
  // Resolve the limit against the launcher width before native button layout.
  maxWidth?: number;
  color: string;
  onPress: () => void;
}) {
  const label = accountLabel(props.signedIn, props.username, props.fallback);
  return (
    <Pressable
      testID="breeze-account"
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, { borderColor: props.color, maxWidth: props.maxWidth }]}
      onPress={props.onPress}
    >
      {props.avatar ?? <AppIcon id="account" size={24} color={props.color} />}
      <Text
        testID="breeze-account-label"
        numberOfLines={1}
        style={[styles.label, { color: props.color }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
