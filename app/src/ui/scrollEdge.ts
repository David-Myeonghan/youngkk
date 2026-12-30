/**
 * 스크롤되는 내용이 아래 버튼 자리 밑으로 이어지는지. 이어지면 버튼 자리 위에 가는 선을 그어 내용이 그 밑으로 깔린다는 것을 보인다
 * (iOS 의 아래 막대가 내용이 깔릴 때만 선을 보이는 것과 같다). 1pt 이하의 차이는 반올림 오차로 본다.
 * 화면 높이를 아직 모르면(0, 첫 onLayout 전) 깔리지 않은 것으로 본다. 짧은 화면에서 선이 한 번 깜박이지 않게.
 */
export const coveredBelow = (contentHeight: number, offsetY: number, viewportHeight: number): boolean =>
  viewportHeight > 0 && contentHeight - offsetY - viewportHeight > 1;
