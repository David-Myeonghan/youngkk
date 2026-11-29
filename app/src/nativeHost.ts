import { Platform, Share } from "react-native";
import pkg from "../package.json";
import { createAppHost } from "./host";
import { haptic } from "./native/haptics";

export const appHost = createAppHost({
  appVersion: pkg.version,
  platform: Platform.OS,
  dismissedAction: Share.dismissedAction,
  share: (content) => Share.share(content),
  haptic,
});
