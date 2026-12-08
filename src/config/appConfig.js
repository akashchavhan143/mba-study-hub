export const appConfig = {
  appName: "MBA Study Hub",
  dataSource: import.meta.env.VITE_APP_DATA_SOURCE || import.meta.env.VITE_DATA_SOURCE || "JSON",
  jsonFallback:
    (import.meta.env.VITE_ENABLE_JSON_FALLBACK || "true") === "true",
  showLoginRegister:
    (import.meta.env.VITE_SHOW_LOGIN_REGISTER || "true") === "true",
  theme: {
    primary: "#ff147e",
    pinkLight: "#fff0f6",
    borderRadius: 12,
  },
};
