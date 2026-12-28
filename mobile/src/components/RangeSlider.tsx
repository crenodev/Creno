import { useMemo, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  PanResponder,
  View,
} from "react-native";

type RangeSliderProps = {
  min: number;
  max: number;
  low: number;
  high: number;
  step?: number;
  disabled?: boolean;
  onValueChange: (low: number, high: number) => void;
  onSlidingStart?: () => void;
  onSlidingEnd?: () => void;
};

const THUMB_SIZE = 26;

function snapValue(
  raw: number,
  min: number,
  max: number,
  step: number,
): number {
  if (raw <= min) {
    return min;
  }

  if (raw >= max) {
    return max;
  }

  const stepped = min + Math.round((raw - min) / step) * step;
  return Math.max(min, Math.min(max, stepped));
}

export function RangeSlider({
  min,
  max,
  low,
  high,
  step = 1,
  disabled = false,
  onValueChange,
  onSlidingStart,
  onSlidingEnd,
}: RangeSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthRef = useRef(0);
  const dragStartRef = useRef(0);

  const safeLow = Math.max(min, Math.min(low, max));
  const safeHigh = Math.max(safeLow, Math.min(high, max));
  const isDisabled = disabled || max <= min;

  const latestRef = useRef({
    min,
    max,
    low: safeLow,
    high: safeHigh,
    step,
    isDisabled,
    onValueChange,
    onSlidingStart,
    onSlidingEnd,
  });

  latestRef.current = {
    min,
    max,
    low: safeLow,
    high: safeHigh,
    step,
    isDisabled,
    onValueChange,
    onSlidingStart,
    onSlidingEnd,
  };

  const lowResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () =>
          !latestRef.current.isDisabled,
        onMoveShouldSetPanResponder: () =>
          !latestRef.current.isDisabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          dragStartRef.current = latestRef.current.low;
          latestRef.current.onSlidingStart?.();
        },
        onPanResponderMove: (_, gestureState) => {
          const {
            min: curMin,
            max: curMax,
            low: curLow,
            high: curHigh,
            step: curStep,
            onValueChange: notify,
          } = latestRef.current;

          const width = trackWidthRef.current;
          if (width <= 0 || curMax <= curMin) {
            return;
          }

          const delta =
            (gestureState.dx / width) * (curMax - curMin);
          const snapped = snapValue(
            dragStartRef.current + delta,
            curMin,
            curMax,
            curStep,
          );
          const nextLow = Math.max(
            curMin,
            Math.min(snapped, curHigh),
          );

          if (nextLow !== curLow) {
            notify(nextLow, curHigh);
          }
        },
        onPanResponderRelease: () => {
          latestRef.current.onSlidingEnd?.();
        },
        onPanResponderTerminate: () => {
          latestRef.current.onSlidingEnd?.();
        },
      }),
    [],
  );

  const highResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () =>
          !latestRef.current.isDisabled,
        onMoveShouldSetPanResponder: () =>
          !latestRef.current.isDisabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          dragStartRef.current = latestRef.current.high;
          latestRef.current.onSlidingStart?.();
        },
        onPanResponderMove: (_, gestureState) => {
          const {
            min: curMin,
            max: curMax,
            low: curLow,
            high: curHigh,
            step: curStep,
            onValueChange: notify,
          } = latestRef.current;

          const width = trackWidthRef.current;
          if (width <= 0 || curMax <= curMin) {
            return;
          }

          const delta =
            (gestureState.dx / width) * (curMax - curMin);
          const snapped = snapValue(
            dragStartRef.current + delta,
            curMin,
            curMax,
            curStep,
          );
          const nextHigh = Math.min(
            curMax,
            Math.max(snapped, curLow),
          );

          if (nextHigh !== curHigh) {
            notify(curLow, nextHigh);
          }
        },
        onPanResponderRelease: () => {
          latestRef.current.onSlidingEnd?.();
        },
        onPanResponderTerminate: () => {
          latestRef.current.onSlidingEnd?.();
        },
      }),
    [],
  );

  function handleTrackLayout(event: LayoutChangeEvent) {
    const width = event.nativeEvent.layout.width;
    trackWidthRef.current = width;
    setTrackWidth(width);
  }

  const lowRatio =
    max > min ? (safeLow - min) / (max - min) : 0;
  const highRatio =
    max > min ? (safeHigh - min) / (max - min) : 1;

  const lowX = lowRatio * trackWidth;
  const highX = highRatio * trackWidth;

  return (
    <View
      style={{
        height: 44,
        justifyContent: "center",
        paddingHorizontal: THUMB_SIZE / 2,
        opacity: isDisabled ? 0.5 : 1,
      }}
    >
      <View
        onLayout={handleTrackLayout}
        style={{
          height: 6,
          borderRadius: 999,
          backgroundColor: "#E5E5E5",
          justifyContent: "center",
        }}
      >
        {trackWidth > 0 ? (
          <>
            <View
              style={{
                position: "absolute",
                left: lowX,
                width: Math.max(highX - lowX, 0),
                height: 6,
                borderRadius: 999,
                backgroundColor: "#111111",
              }}
            />

            <View
              {...lowResponder.panHandlers}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={{
                position: "absolute",
                left: lowX - THUMB_SIZE / 2,
                width: THUMB_SIZE,
                height: THUMB_SIZE,
                borderRadius: THUMB_SIZE / 2,
                backgroundColor: "#C7FF3D",
                borderWidth: 2,
                borderColor: "#111111",
                zIndex: safeLow === max ? 3 : 1,
              }}
            />

            <View
              {...highResponder.panHandlers}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={{
                position: "absolute",
                left: highX - THUMB_SIZE / 2,
                width: THUMB_SIZE,
                height: THUMB_SIZE,
                borderRadius: THUMB_SIZE / 2,
                backgroundColor: "#C7FF3D",
                borderWidth: 2,
                borderColor: "#111111",
                zIndex: safeLow === max ? 1 : 2,
              }}
            />
          </>
        ) : null}
      </View>
    </View>
  );
}