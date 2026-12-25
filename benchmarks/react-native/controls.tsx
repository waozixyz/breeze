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
  iconButton: { alignItems: "center", justifyContent: "center" },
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
