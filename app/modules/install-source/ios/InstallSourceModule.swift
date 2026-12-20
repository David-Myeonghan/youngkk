import ExpoModulesCore

// 이 설치가 sandbox(TestFlight · Xcode 로 기기에 깐 빌드 · 시뮬레이터)인지 알려 준다.
// 기기: App Store 에서 받은 앱은 영수증 파일 이름이 receipt, TestFlight · Xcode 는 sandboxReceipt 다.
// 영수증 파일이 실제로 있는지는 보지 않고 경로 이름만 본다(TestFlight 첫 실행에 파일이 아직 없을 수 있다).
// 시뮬레이터: 영수증 이름이 receipt 로 나온다(2026-12-21 yk-agent iOS 27.2 실측). 시뮬레이터 빌드는 App Store 로 나갈 수 없으니 sandbox 로 본다.
public class InstallSourceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("InstallSource")

    Function("isSandbox") { () -> Bool in
      #if targetEnvironment(simulator)
      return true
      #else
      return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt"
      #endif
    }
  }
}
