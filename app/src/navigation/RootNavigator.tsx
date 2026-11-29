import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useColorScheme } from "react-native";
import { HomeScreen } from "../screens/HomeScreen";
import { QuestionScreen } from "../screens/QuestionScreen";
import { ResultScreen } from "../screens/ResultScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { WordCardScreen } from "../screens/WordCardScreen";
import { WordDetailScreen } from "../screens/WordDetailScreen";
import { WordListScreen } from "../screens/WordListScreen";
import { WordStoryScreen } from "../screens/WordStoryScreen";
import { paletteFor } from "../theme";
import { BubbleMark, ListMark } from "../ui/Marks";
import { Text } from "../ui/Text";
import { FONT } from "../ui/tokens";
import { WORDBOOK_COPY } from "../wordbook/model";
import type { RootStackParamList, TabParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function navigationTheme(scheme: string | null | undefined): Theme {
  const palette = paletteFor(scheme);
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: palette.accent, background: palette.background, card: palette.background, text: palette.text, border: palette.line },
  };
}

const QUIZ_TAB = "퀴즈";

// 탭 글은 앱의 Text 로 그려 글자 크기 상한(1.6배)과 한글 줄바꿈을 다른 글과 같게 한다.
const tabLabel =
  (text: string) =>
  ({ color }: { color: string }) => (
    <Text style={{ color, fontSize: FONT.xs, fontWeight: "700" }}>{text}</Text>
  );

function Tabs() {
  const palette = paletteFor(useColorScheme());
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.line },
        sceneStyle: { backgroundColor: palette.background },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarButtonTestID: "tab-quiz",
          tabBarAccessibilityLabel: QUIZ_TAB,
          tabBarLabel: tabLabel(QUIZ_TAB),
          tabBarIcon: ({ color, focused }) => <BubbleMark color={color} filled={focused} />,
        }}
      />
      <Tab.Screen
        name="WordList"
        component={WordListScreen}
        options={{
          tabBarButtonTestID: "tab-wordbook",
          tabBarAccessibilityLabel: WORDBOOK_COPY.title,
          tabBarLabel: tabLabel(WORDBOOK_COPY.title),
          tabBarIcon: ({ color, focused }) => <ListMark color={color} filled={focused} />,
        }}
      />
    </Tab.Navigator>
  );
}

/**
 * 맨 아래는 탭 둘(퀴즈 · 단어장)이고, 나머지 화면은 그 위에 쌓여 탭 막대를 덮는다(React Navigation 의 「탭 위에 쌓기」 구조).
 * 머리줄은 쓰지 않는다(화면마다 Screen 이 그린다). 판을 푸는 화면(문제 · 단어 카드)은 가장자리 밀기로 뒤로 가지 않는다 —
 * 뒤 화면이 이미 바뀐(replace) 문제라서 밀어도 탭이 나오고, 닫기 버튼과 같은 일을 몰래 하게 된다.
 * 결과 · 단어 상세 · 단어 이야기 · 설정은 밀면 아래 화면으로 돌아간다(판 도중에 연 단어 이야기는 그 단어 카드로).
 */
export function RootNavigator() {
  const scheme = useColorScheme();
  const palette = paletteFor(scheme);
  return (
    <NavigationContainer theme={navigationTheme(scheme)}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Question" component={QuestionScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="WordCard" component={WordCardScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Result" component={ResultScreen} />
        <Stack.Screen name="WordDetail" component={WordDetailScreen} />
        <Stack.Screen name="WordStory" component={WordStoryScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
