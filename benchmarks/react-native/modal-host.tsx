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
import { useTheme } from "./theme";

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
