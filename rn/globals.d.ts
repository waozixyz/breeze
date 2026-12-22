declare module "*.opus" {
  const source: number;
  export default source;
}

// React Native has this clock at run time but leaves it out of its types.
declare const performance: { now(): number };
