// Cadre du site : navigation et écran en cours.
//
// Sections : Imports · Composant

// ─── Imports ───
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { ComparePage } from "../features/compare/compare-page";
import { CompressPage } from "../features/compress/compress-page";
import { HOME, PATHS, SCREENS } from "../features/navigation/screens";
import { Sidebar } from "../features/navigation/sidebar";
import { TabBar } from "../features/navigation/tab-bar";
import { PlaceholderPage } from "../features/placeholder/placeholder-page";
import { rememberScreen, useLastScreen, useTheme } from "../features/settings/preferences.store";
import { SettingsPage } from "../features/settings/settings-page";
import { dismissToast, useToasts } from "../features/toasts/toast.store";
import { ToastList } from "../features/toasts/toast-list";
import { UpdatesPage } from "../features/updates/updates-page";
import { fr } from "../texts/fr";
import styles from "./app.module.css";

// ─── Composant ───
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
          <Route path={`${PATHS.compress}/:id`} element={<ComparePage />} />
          <Route path={PATHS.compress} element={<CompressPage />} />
          <Route path={`${PATHS.settings}/*`} element={<SettingsPage />} />
          <Route path={`${PATHS.updates}/:version?`} element={<UpdatesPage />} />
          <Route
            path={`${PATHS.save}/*`}
            element={<PlaceholderPage title={fr.navigation.save} />}
          />
          <Route
            path={`${PATHS.support}/*`}
            element={<PlaceholderPage title={fr.navigation.support} />}
          />
          <Route
            path={`${PATHS.about}/*`}
            element={<PlaceholderPage title={fr.navigation.about} />}
          />
          <Route path="*" element={<Navigate to={lastScreen ?? HOME} replace />} />
        </Routes>
      </main>
      <TabBar />
      <ToastList toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
