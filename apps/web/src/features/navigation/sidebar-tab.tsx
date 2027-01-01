import { NavLink } from "react-router";
import { classNames } from "../../shared/lib/class-names";
import { Icon, type IconName } from "../../shared/ui/icon";
import styles from "./nav-tab.module.css";

type SidebarTabProps = {
  readonly to: string;
  readonly icon: IconName;
  readonly label: string;
};

export function SidebarTab({ to, icon, label }: SidebarTabProps) {
  return (
    <NavLink to={to} className={classNames(styles["tab"], styles["sidebar"])}>
      {({ isActive }) => (
        <>
          <Icon name={icon} size={22} strokeWidth={isActive ? 1.4 : 1.2} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
