import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";
import { Icon, type IconName } from "./icons";
import { useTheme } from "./theme";

export function Button(props: {
  label: string;
  kind: "filled" | "tonal" | "text";
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { label, kind, onPress, testID } = props;
  const background = { filled: theme.primary, tonal: theme.tonal, text: "transparent" };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background[kind], opacity: pressed ? 0.7 : 1 }
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          { color: kind === "filled" ? theme.onPrimary : theme.primary }
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  filled?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { icon, label, onPress, size = 44, filled = false, disabled = false } = props;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: filled
            ? theme.primary
            : pressed
              ? theme.tonal
              : "transparent",
          opacity: disabled ? 0.38 : filled && pressed ? 0.7 : 1
        }
      ]}
    >
      <Icon name={icon} color={filled ? theme.onPrimary : theme.text} />
    </Pressable>
  );
}

/** A labelled row with its control at the end. */
export function Row(props: { label: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{props.label}</Text>
      {props.children}
    </View>
  );
}

export function Stepper(props: {
  label: string;
  value: number;
  text?: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { label, value, text = String(value), min, max, step = 1, testID } = props;
  return (
    <Row label={label}>
      <IconButton
        testID={testID && `${testID}-less`}
        icon="minus"
        label={`${label} −`}
        disabled={value <= min}
        onPress={() => props.onChange(Math.max(min, value - step))}
      />
      <Text style={[styles.stepperValue, { color: theme.text }]}>{text}</Text>
      <IconButton
        testID={testID && `${testID}-more`}
        icon="plus"
        label={`${label} +`}
        disabled={value >= max}
        onPress={() => props.onChange(Math.min(max, value + step))}
      />
    </Row>
  );
}

export function Dialog(props: {
  visible: boolean;
  title: string;
  onClose: () => void;
  actions: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();
  const window = useWindowDimensions();
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
    >
      <View style={[styles.scrim, { backgroundColor: theme.scrim }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel={props.title}
          onPress={props.onClose}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            { backgroundColor: theme.surface, maxHeight: window.height * 0.8 }
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.dialogTitle, { color: theme.text }]}
          >
            {props.title}
          </Text>
          <ScrollView style={styles.dialogBody}>{props.children}</ScrollView>
          <View style={styles.dialogActions}>{props.actions}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  buttonText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
  iconButton: { alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  rowLabel: { flex: 1, fontSize: 16 },
  stepperValue: { minWidth: 36, fontSize: 16, textAlign: "center" },
  scrim: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16 },
  dialog: {
    width: "100%",
    maxWidth: 480,
    borderRadius: 20,
    padding: 20,
    gap: 12
  },
  dialogTitle: { fontSize: 20, fontWeight: "600" },
  dialogBody: { flexGrow: 0 },
  dialogActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8
  }
});
