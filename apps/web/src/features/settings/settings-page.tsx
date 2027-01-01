// Écran Réglages : un sous-menu sur ordinateur, tout à la suite sur téléphone.
//
// Sections : 1. Imports · 2. Sous-menu · 3. Composant

// ─── 1. Imports ───
import type { ReactNode } from "react";
import { useParams } from "react-router";
import { resetAll, setDefaultMode } from "../../data/service/queue.service";
import { setTheme, useTheme } from "../../data/service/preferences.service";
import { changeSettings, useSettings } from "../../data/service/settings.service";
import { MODES } from "@ashpaw/core";
import { ANIMATION_CHOICES } from "../../data/entity/settings";
import { THEMES } from "../../data/entity/preferences";
import { Button } from "../../shared/ui/button";
import { Switcher } from "../../shared/ui/switcher";
import { Toggle } from "../../shared/ui/toggle";
import { fr } from "../../texts/fr";
import { classNames } from "../../utils/class-names.utils";
import { Setting } from "./setting";
import { SettingsMenu, type SettingsSection } from "./settings-menu";
import styles from "./settings-page.module.css";

// ─── 2. Sous-menu ───
const ROOT = "/reglages";
const SLUGS: Readonly<Record<SettingsSection, string>> = {
  appearance: "apparence",
  compression: "compression",
  privacy: "confidentialite",
  reset: "reinitialiser",
};
const SECTIONS: readonly SettingsSection[] = ["appearance", "compression", "privacy", "reset"];

const GROUPS = [
  {
    title: fr.settings.groups.general,
    items: [
      { section: "appearance", to: `${ROOT}/${SLUGS.appearance}`, icon: "appearance" },
      { section: "compression", to: `${ROOT}/${SLUGS.compression}`, icon: "compress" },
    ],
  },
  {
    title: fr.settings.groups.advanced,
    items: [
      { section: "privacy", to: `${ROOT}/${SLUGS.privacy}`, icon: "shield" },
      { section: "reset", to: `${ROOT}/${SLUGS.reset}`, icon: "reset" },
    ],
  },
] as const;

const THEME_OPTIONS = THEMES.map((value) => ({ value, label: fr.settings.themes[value] }));
const MODE_OPTIONS = MODES.map((value) => ({ value, label: fr.modes.names[value] }));
const ANIMATION_OPTIONS = ANIMATION_CHOICES.map((value) => ({
  value,
  label: fr.settings.animationChoices[value],
}));

// ─── 3. Composant ───
export function SettingsPage() {
  const slug = useParams()["*"];
  const current = SECTIONS.find((section) => SLUGS[section] === slug) ?? "appearance";
  const theme = useTheme();
  const settings = useSettings();

  const contents: Readonly<Record<SettingsSection, ReactNode>> = {
    appearance: (
      <Setting title={fr.settings.theme} note={fr.settings.themeNote}>
        <Switcher
          label={fr.settings.theme}
          options={THEME_OPTIONS}
          value={theme}
          onChange={setTheme}
        />
      </Setting>
    ),
    compression: (
      <>
        <Setting title={fr.settings.defaultMode} note={fr.settings.defaultModeNote}>
          <Switcher
            label={fr.settings.defaultMode}
            options={MODE_OPTIONS}
            value={settings.mode}
            onChange={setDefaultMode}
          />
        </Setting>
        <Setting title={fr.settings.heavier}>
          <div className={styles["surface"]}>
            <Toggle
              label={fr.settings.keepOriginal}
              hint={fr.settings.keepOriginalNote}
              isOn={settings.keepLighterOriginal}
              onChange={(keepLighterOriginal) => {
                changeSettings({ keepLighterOriginal });
              }}
            />
          </div>
        </Setting>
        <Setting title={fr.settings.animations} note={fr.settings.animationsNote}>
          <Switcher
            label={fr.settings.animations}
            options={ANIMATION_OPTIONS}
            value={settings.animations}
            onChange={(animations) => {
              changeSettings({ animations });
            }}
          />
        </Setting>
      </>
    ),
    privacy: (
      <Setting title={fr.settings.sections.privacy}>
        <p>{fr.settings.privacyText}</p>
      </Setting>
    ),
    reset: (
      <Setting title={fr.settings.sections.reset} note={fr.settings.resetNote}>
        <div>
          <Button onClick={resetAll}>{fr.settings.reset}</Button>
        </div>
      </Setting>
    ),
  };

  return (
    <div className={styles["page"]}>
      <div className={styles["side"]}>
        <h1 className={styles["title"]}>{fr.navigation.settings}</h1>
        <SettingsMenu groups={GROUPS} current={current} />
      </div>
      <div className={styles["content"]}>
        {SECTIONS.map((section) => (
          <div
            key={section}
            className={classNames(styles["section"], section === current && styles["current"])}
          >
            {contents[section]}
          </div>
        ))}
      </div>
    </div>
  );
}
