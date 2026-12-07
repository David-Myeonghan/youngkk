import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, useWindowDimensions } from "react-native";

/** 별이 꺼진 것을 먼저 보이려고 멈추는 시간. */
const SLIDE_HOLD_MS = 150;
/** 오른쪽으로 밀려 나가며 흐려지는 시간. */
const SLIDE_OUT_MS = 200;
/** 줄이 빠진 뒤 아래 줄들이 올라와 빈자리를 메우는 시간. */
const CLOSE_UP_MS = 200;

/**
 * leaving 이 참이 되면 잠깐 멈췄다가 오른쪽으로 밀려 나가며 흐려지고, 끝나면 onGone 을 부른다.
 * onGone 직전에 다음 레이아웃을 부드럽게 해서 아래 줄들이 빈자리로 올라온다.
 * 기기의 「동작 줄이기」가 켜져 있으면 밀지 않고 흐려지기만 하고, 아래 줄도 움직이지 않고 바로 올라선다.
 * 다 끝나기 전에 leaving 이 거짓이 되면(별을 다시 켬) 멈추고 제자리로 돌아온다.
 */
export function SlideAway({ leaving, onGone, children }: { leaving: boolean; onGone: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const gone = useRef(onGone);
  gone.current = onGone;

  useEffect(() => {
    if (!leaving) {
      x.setValue(0);
      opacity.setValue(1);
      return;
    }
    let cancelled = false;
    let animation: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduceMotion) => {
        if (cancelled) return;
        animation = Animated.sequence([
          Animated.delay(SLIDE_HOLD_MS),
          Animated.parallel([
            Animated.timing(x, { toValue: reduceMotion ? 0 : width, duration: SLIDE_OUT_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: SLIDE_OUT_MS, useNativeDriver: true }),
          ]),
        ]);
        animation.start(({ finished }) => {
          if (!finished || cancelled) return;
          if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.create(CLOSE_UP_MS, "easeInEaseOut", "opacity"));
          gone.current();
        });
      });
    return () => {
      cancelled = true;
      animation?.stop();
    };
  }, [leaving, width, x, opacity]);

  return <Animated.View style={{ transform: [{ translateX: x }], opacity }}>{children}</Animated.View>;
}
