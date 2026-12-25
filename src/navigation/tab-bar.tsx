import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "./app-icon";

export interface TabBarProps {
  items: { id: string; label: string }[];
  selected: string;
  compact: boolean;
  density: "compact" | "standard" | "comfortable";
  colors: {
    surface: string;
    text: string;
    secondary: string;
    indicator: string;
    onIndicator: string;
    inactiveIcon?: string;
  };
  onSelect: (id: string) => void;
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: "row", minWidth: 0 },
  item: {
    flex: 1, minWidth: 0, minHeight: 48, alignItems: "center",
    justifyContent: "center", paddingHorizontal: 2, borderRadius: 0,
    borderWidth: 0, backgroundColor: "transparent"
  },
  compact: { minHeight: 56, paddingVertical: 4, gap: 0 },
  standard: { minHeight: 72, paddingTop: 12, paddingBottom: 16, gap: 4 },
  comfortable: { minHeight: 84, paddingTop: 14, paddingBottom: 18, gap: 8 },
  indicator: {
    width: 64, maxWidth: "100%", height: 32, borderRadius: 16,
    alignItems: "center", justifyContent: "center"
  },
  label: {
    maxWidth: "100%", fontSize: 12, lineHeight: 16, letterSpacing: 0.1,
    textAlign: "center", textTransform: "none"
  }
});

export function TabBar(props: TabBarProps) {
  const { colors, compact, density, items, onSelect, selected } = props;
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: colors.surface }]}>
      {items.map(({ id, label }) => {
        const active = selected === id;
        return (
          <Pressable
            key={id}
            testID={"breeze-tab-" + (id === "apps" ? "profile" : id)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(id)}
            style={[styles.item, styles[density]]}
          >
            <View style={[styles.indicator, active && { backgroundColor: colors.indicator }]}>
              <AppIcon id={id} size={24} color={active ? colors.onIndicator : (colors.inactiveIcon ?? colors.secondary)} />
            </View>
            {compact ? null : (
              <Text numberOfLines={1} style={[styles.label, {
                color: active ? colors.text : colors.secondary,
                fontWeight: active ? "700" : "500"
              }]}>{label}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
