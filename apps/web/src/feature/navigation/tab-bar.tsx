import { Logo } from "../../shared/ui/logo";
import { TabBarItem } from "../../shared/ui/tab-bar-item";
import { fr } from "../../texts/fr";
import { SCREENS } from "../../data/entity/screens";
import styles from "./tab-bar.module.css";

/** Navigation sur téléphone. */
export function TabBar() {
  return (
    <nav aria-label={fr.navigation.label} className={styles["bar"]}>
      <div className={styles["logo"]}>
        <Logo />
      </div>
      <div className={styles["tabs"]}>
        {SCREENS.map(({ path, icon, label }) => (
          <TabBarItem key={path} to={path} icon={icon} label={label} />
        ))}
      </div>
    </nav>
  );
}
