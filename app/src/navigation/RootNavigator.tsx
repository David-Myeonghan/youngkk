import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useColorScheme } from "react-native";
import { HomeScreen } from "../screens/HomeScreen";
import { QuestionScreen } from "../screens/QuestionScreen";
import { ResultScreen } from "../screens/ResultScreen";
import { WordCardScreen } from "../screens/WordCardScreen";
import { paletteFor } from "../theme";
import type { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

function navigationTheme(scheme: string | null | undefined): Theme {
  const palette = paletteFor(scheme);
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: palette.accent, background: palette.background, card: palette.background, text: palette.text, border: palette.line },
  };
}

/**
 * 머리줄은 쓰지 않는다(화면마다 Screen 이 그린다). 판을 푸는 화면(문제 · 단어 카드)은 가장자리 밀기로 뒤로 가지 않는다 —
 * 뒤 화면이 이미 바뀐(replace) 문제라서 밀어도 홈이 나오고, 닫기 버튼과 같은 일을 몰래 하게 된다.
 * 결과에서 밀면 홈이다(문제로 돌아가지 않는다).
 */
export function RootNavigator() {
  const scheme = useColorScheme();
  const palette = paletteFor(scheme);
  return (
    <NavigationContainer theme={navigationTheme(scheme)}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Question" component={QuestionScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="WordCard" component={WordCardScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Result" component={ResultScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
