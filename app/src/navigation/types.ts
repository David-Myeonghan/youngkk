import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { CompositeScreenProps, NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";

/** 아래 탭 둘: 퀴즈(홈)와 단어장. */
export type TabParamList = {
  Home: undefined;
  WordList: undefined;
};

/**
 * 쌓기의 맨 아래가 탭이고, 판 화면(Question · WordCard · Result) · 단어 상세 · 설정은 그 위에 올라가 탭 막대를 덮는다.
 * 판 화면은 서로를 바꿔(replace) 가며 한 장만 쌓인다. index 는 0부터.
 * 단어 이야기(WordStory)는 단어 카드 · 단어 상세 위에 쌓이고, 닫으면 그 화면 그대로 돌아온다. word 는 머리줄 제목이다.
 */
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Question: { index: number };
  WordCard: { index: number };
  Result: undefined;
  WordDetail: { wordId: string };
  WordStory: { wordId: string; word: string };
  Settings: undefined;
};

export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

export type StackScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, Name>;

export type TabScreenProps<Name extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, Name>,
  NativeStackScreenProps<RootStackParamList>
>;

