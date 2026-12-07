import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, AppState } from "react-native";
import type { NotifyDeps } from "../notify";
import { HIDDEN, readState, rereadView, spokenAfter, turnOff, turnOn, type ReminderPress, type ReminderView } from "./model";

export interface Reminder {
  view: ReminderView;
  /** 누른 쪽. 기기의 답을 기다리는 동안만 있고 그 밖에는 null. */
  pending: ReminderPress | null;
  turnOn(): void;
  turnOff(): void;
}

/**
 * 월요일 알림 줄의 상태. 화면에 올 때마다, 그리고 앱이 뒤에서 앞으로 돌아올 때마다 기기에서 다시 읽는다
 * (기기 설정에서 알림을 켜고 돌아오면 안내 글이 사라지고 스위치를 다시 켤 수 있다). 읽기는 권한을 묻지 않는다.
 * 권한 창은 turnOn 안에서만 뜬다. iOS 는 권한 창 동안 inactive 라 아래의 background → active 조건에 걸리지 않는다.
 * 안드로이드는 권한 창이 앱을 background 로 보낼 수 있어서 돌아올 때 다시 읽기가 불린다. 누르는 중의 다시 읽기는 busyRef 가 막는다.
 */
export function useReminder(deps: NotifyDeps): Reminder {
  const [view, setView] = useState<ReminderView>(HIDDEN);
  const [pending, setPending] = useState<ReminderPress | null>(null);
  const busyRef = useRef(false);
  // 누르기가 시작되면 번호가 바뀐다. 그 전에 시작한 읽기의 답은 버린다(누른 결과를 옛 읽기가 덮지 않게).
  const turn = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reread = useCallback(() => {
    if (busyRef.current) return;
    const ticket = turn.current;
    void readState(deps).then((state) => {
      if (!alive.current || ticket !== turn.current || busyRef.current) return;
      setView((prev) => rereadView(prev, state));
    });
  }, [deps]);

  useFocusEffect(reread);

  useEffect(() => {
    let last = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (last === "background" && next === "active") reread();
      last = next;
    });
    return () => subscription.remove();
  }, [reread]);

  const run = (pressed: ReminderPress, action: (d: NotifyDeps) => Promise<ReminderView>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    turn.current += 1;
    setPending(pressed);
    void action(deps).then((next) => {
      busyRef.current = false;
      if (!alive.current) return;
      setView(next);
      setPending(null);
      const spoken = spokenAfter(pressed, next);
      if (spoken !== null) AccessibilityInfo.announceForAccessibility(spoken);
    });
  };

  return { view, pending, turnOn: () => run("on", turnOn), turnOff: () => run("off", turnOff) };
}
