/**
 * Effects and segmented graphs for the monochrome UI. Every component reads
 * the accent from the theme unless a `color` is passed. Graphs show real data
 * only: callers compute values from pets, applications and notifications.
 */
export { Glow, type GlowProps } from './Glow';
export { SegmentedBar, type SegmentedBarProps } from './SegmentedBar';
export { CapsuleBars, meterValues, type CapsuleBarsProps } from './CapsuleBars';
export { DotGauge, type DotGaugeProps } from './DotGauge';
export { StepTrack, type StepTrackProps } from './StepTrack';
export { StatNumber, type StatNumberProps } from './StatNumber';
export { Shimmer, type ShimmerProps } from './Shimmer';
