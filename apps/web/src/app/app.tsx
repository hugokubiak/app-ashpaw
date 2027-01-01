// Cadre du site : navigation et écran en cours.
//
// Sections : 1. Imports · 2. Composant

// ─── 1. Imports ───
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import styles from "./app.module.css";
import { rememberScreen, useLastScreen, useTheme } from "./data/service/preferences.service";
import { dismissToast, useToasts } from "./data/service/toast.service";
import { ComparePage } from "./feature/compare/compare-page";
import { CompressPage } from "./feature/compress/compress-page";
import { HOME, SCREENS } from "./data/entity/screens";
import { Sidebar } from "./feature/navigation/sidebar";
import { TabBar } from "./feature/navigation/tab-bar";
import { PlaceholderPage } from "./feature/placeholder/placeholder-page";
import { SettingsPage } from "./feature/settings/settings-page";
import { ToastList } from "./feature/toasts/toast-list";
import { fr } from "./texts/fr";

// ─── 2. Composant ───
const BUILT = [HOME, "/reglages"];

export function App() {
  const { pathname } = useLocation();
  const toasts = useToasts();
  const theme = useTheme();
  const lastScreen = useLastScreen();
  const screen = SCREENS.find(({ path }) => pathname.startsWith(path));
  const title = screen === undefined ? fr.appName : `${screen.label} · ${fr.appName}`;

  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
  }, [theme]);

  const path = screen?.path;
  useEffect(() => {
    if (path !== undefined) rememberScreen(path);
  }, [path]);

  return (
    <div className={styles["app"]}>
      <Sidebar />
      <main className={styles["main"]}>
        <Routes>
          <Route path={`${HOME}/:id`} element={<ComparePage />} />
          <Route path={HOME} element={<CompressPage />} />
          <Route path="/reglages/*" element={<SettingsPage />} />
          {SCREENS.filter(({ path }) => !BUILT.includes(path)).map(({ path, label }) => (
            <Route key={path} path={`${path}/*`} element={<PlaceholderPage title={label} />} />
          ))}
          <Route path="*" element={<Navigate to={lastScreen ?? HOME} replace />} />
        </Routes>
      </main>
      <TabBar />
      <ToastList toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
