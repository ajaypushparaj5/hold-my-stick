const { withAppDelegate, withInfoPlist } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

module.exports = function withIosScene(config) {
  withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: "Default",
          UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
        }],
      },
    };
    return mod;
  });
  return withAppDelegate(config, (mod) => {
    let source = mod.modResults.contents;
    if (source.includes("class SceneDelegate:")) return mod;
    const start = source.indexOf("    let delegate = ReactNativeDelegate()");
    const windowInit = "window = UIWindow(frame: UIScreen.main.bounds)";
    if (start < 0 || !source.includes(windowInit)) {
      throw new Error("Review the Expo AppDelegate template before applying scene support.");
    }
    source = source.slice(0, start) + `    initialOptions = launchOptions
    return true
  }

  private var initialOptions: [UIApplication.LaunchOptionsKey: Any]?

  func connect(_ scene: UIWindowScene) {
    if let window {
      window.windowScene = scene
      window.makeKeyAndVisible()
      return
    }
    let application = UIApplication.shared
    let launchOptions = initialOptions
    initialOptions = nil
` + source.slice(start);
    source = source.replace(windowInit, "window = UIWindow(windowScene: scene)")
      .replace("return super.application(application, didFinishLaunchingWithOptions:", "_ = super.application(application, didFinishLaunchingWithOptions:");
    mod.modResults.contents = source + "\n" + fs.readFileSync(path.join(__dirname, "SceneDelegate.swift"), "utf8");
    return mod;
  });
};
