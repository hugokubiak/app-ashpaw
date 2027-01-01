import { Link } from "react-router";
import { Icon, type IconName } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";
import styles from "./settings-menu.module.css";

export type SettingsSection = "appearance" | "compression" | "privacy" | "reset";

type SettingsMenuProps = {
  readonly groups: readonly {
    readonly title: string;
    readonly items: readonly {
      readonly section: SettingsSection;
      readonly to: string;
      readonly icon: IconName;
    }[];
  }[];
  readonly current: SettingsSection;
};

/** Sous-menu, sur ordinateur seulement. */
export function SettingsMenu({ groups, current }: SettingsMenuProps) {
  return (
    <nav aria-label={fr.settings.menu} className={styles["menu"]}>
      {groups.map(({ title, items }) => (
        <div key={title} className={styles["group"]}>
          <span className={styles["groupTitle"]}>{title}</span>
          {items.map(({ section, to, icon }) => (
            <Link
              key={section}
              to={to}
              aria-current={section === current ? "page" : undefined}
              className={styles["item"]}
            >
              <Icon name={icon} />
              {fr.settings.sections[section]}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
