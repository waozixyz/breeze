import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 56,
    flexShrink: 0,
    borderBottomWidth: 1
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    borderWidth: 0
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 28,
    letterSpacing: 0,
    textAlign: "left"
  }
});

export function PageHeader(props: {
  title: string;
  color: string;
  divider: string;
  back?: { label: string; onPress: () => void };
}) {
  return (
    <View style={[styles.row, { borderBottomColor: props.divider }]}>
      {props.back ? (
        <Pressable
          testID="breeze-app-back"
          accessibilityRole="button"
          accessibilityLabel={props.back.label}
          onPress={props.back.onPress}
          style={styles.back}
        >
          <Svg viewBox="0 0 24 24" width={24} height={24}>
            <Path
              d="M20 12H4M11 5L4 12L11 19"
              fill="none"
              stroke={props.color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={[styles.title, { color: props.color }]}>
        {props.title}
      </Text>
    </View>
  );
}
