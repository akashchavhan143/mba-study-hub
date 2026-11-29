export const appConfig = {
  appName: "MBA Study Hub",
  dataSource: import.meta.env.VITE_DATA_SOURCE || "JSON",
  jsonFallback:
    (import.meta.env.VITE_ENABLE_JSON_FALLBACK || "true") === "true",
  showLoginRegister:
    (import.meta.env.VITE_SHOW_LOGIN_REGISTER || "true") === "true",
  theme: {
    primary: "#1427ff",
    pinkLight: "#fff0f6",
    borderRadius: 12,
  },
};
