import Svg, { Circle, Path } from "react-native-svg";

const filled = {
  pause: "M5 4H10V20H5ZM14 4H19V20H14Z",
  play: "M7 4L20 12L7 20Z"
};

const lined = {
  back: "M20 12H4M11 5l-7 7 7 7",
  settings:
    "M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4z",
  next: "M6 5L15 12L6 19ZM18 5V19",
  previous: "M18 5L9 12L18 19ZM6 5V19",
  minus: "M5 12H19",
  plus: "M5 12H19M12 5V19"
};

export type IconName = keyof typeof filled | keyof typeof lined;

export function Icon(props: { name: IconName; color: string; size?: number }) {
  const { name, color, size = 24 } = props;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name in filled ? (
        <Path d={filled[name as keyof typeof filled]} fill={color} />
      ) : (
        <Path
          d={lined[name as keyof typeof lined]}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

export function ClockIcon(props: { color: string; size?: number }) {
  const { color, size = 18 } = props;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} fill="none" stroke={color} strokeWidth={2} />
      <Path
        d="M12 7v5l3 2"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
