import type { NativeStackScreenProps } from "@react-navigation/native-stack";

/** 쌓기: Home 위에 판 화면 하나(Question · WordCard · Result)가 바뀌어 가며 올라간다. index 는 0부터. */
export type RootStackParamList = {
  Home: undefined;
  Question: { index: number };
  WordCard: { index: number };
  Result: undefined;
};

export type StackScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, Name>;
