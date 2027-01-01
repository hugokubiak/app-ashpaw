import { useEffect, useRef } from "react";
import { NavLink, useMatch } from "react-router";
import { classNames } from "../../shared/lib/class-names";
import { Icon, type IconName } from "../../shared/ui/icon";
import styles from "./nav-tab.module.css";

type TabBarItemProps = {
  readonly to: string;
  readonly icon: IconName;
  readonly label: string;
};

export function TabBarItem({ to, icon, label }: TabBarItemProps) {
  const ref = useRef<HTMLAnchorElement>(null);
  const isActive = useMatch(`${to}/*`) !== null;

  // La barre défile : l'onglet actif doit rester visible.
  useEffect(() => {
    if (isActive) ref.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [isActive]);

  return (
    <NavLink ref={ref} to={to} className={classNames(styles["tab"], styles["tabBar"])}>
      <Icon name={icon} size={22} strokeWidth={isActive ? 1.4 : 1.2} />
      <span>{label}</span>
    </NavLink>
  );
}
