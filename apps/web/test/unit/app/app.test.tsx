import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, test } from "vitest";
import { App } from "../../../src/app/app";
import { SCREENS } from "../../../src/features/navigation/screens";
import { resetAll } from "../../../src/features/settings/mode.store";

beforeEach(resetAll);

const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

/** Onglets actifs de la barre latérale et de la barre d'onglets. */
const currentLabels = (): (string | null)[] =>
  screen
    .getAllByRole("navigation", { name: "écrans" })
    .flatMap((bar) => within(bar).getAllByRole("link", { current: "page" }))
    .map((link) => link.textContent);

describe("navigation", () => {
  test.each(SCREENS.map(({ path, label }) => [path, label] as const))(
    "%s ouvre l'écran %s",
    (path, label) => {
      show(path);
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(label);
      // Barre latérale et barre d'onglets : le style en cache une.
      expect(currentLabels()).toEqual([label, label]);
      expect(document.title).toBe(`${label} · Ashpaw`);
    },
  );

  test.each(["/", "/page-inconnue"])("%s mène à compresser", (path) => {
    show(path);
    expect(currentLabels()).toEqual(["compresser", "compresser"]);
  });

  test("le site rouvre le dernier écran", () => {
    const { unmount } = show("/a-propos");
    unmount();
    show("/");
    expect(currentLabels()).toEqual(["à propos", "à propos"]);
  });

  test("un clic change d'écran", () => {
    show("/compresser");
    const [sidebar] = screen.getAllByRole("navigation");
    if (sidebar === undefined) throw new Error("barre latérale absente");
    fireEvent.click(within(sidebar).getByRole("link", { name: "réglages" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("réglages");
  });
});
