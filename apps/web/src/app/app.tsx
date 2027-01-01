// Cadre du site : navigation et écran en cours.
//
// Sections : Imports · Composant

// ─── Imports ───
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import styles from "./app.module.css";
import { rememberScreen, useLastScreen, useTheme } from "../features/settings/preferences.store";
import { dismissToast, useToasts } from "../features/toasts/toast.store";
import { ComparePage } from "../features/compare/compare-page";
import { CompressPage } from "../features/compress/compress-page";
import { HOME, SCREENS } from "../features/navigation/screens";
import { Sidebar } from "../features/navigation/sidebar";
import { TabBar } from "../features/navigation/tab-bar";
import { PlaceholderPage } from "../features/placeholder/placeholder-page";
import { SettingsPage } from "../features/settings/settings-page";
import { UpdatesPage } from "../features/updates/updates-page";
import { ToastList } from "../features/toasts/toast-list";
import { fr } from "../texts/fr";

// ─── Composant ───
const BUILT = [HOME, "/reglages", "/nouveautes"];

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
          <Route path="/nouveautes/:version?" element={<UpdatesPage />} />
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
