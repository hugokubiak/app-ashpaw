import { Logo } from "../../shared/ui/logo";
import { fr } from "../../texts/fr";
import { PAGES, type Screen, TOOLS } from "./screens";
import { SidebarTab } from "./sidebar-tab";
import styles from "./sidebar.module.css";

const renderTabs = (screens: readonly Screen[]) =>
  screens.map(({ path, icon, label }) => (
    <SidebarTab key={path} to={path} icon={icon} label={label} />
  ));

/** Navigation sur ordinateur. */
export function Sidebar() {
  return (
    <nav aria-label={fr.navigation.label} className={styles["sidebar"]}>
      <div className={styles["group"]}>
        <div className={styles["logo"]}>
          <Logo />
        </div>
        {renderTabs(TOOLS)}
      </div>
      <div className={styles["group"]}>{renderTabs(PAGES)}</div>
    </nav>
  );
}
