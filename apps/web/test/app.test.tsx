import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, test } from "vitest";
import { App } from "../src/app";
import { SCREENS } from "../src/feature/navigation/screens";

const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const currentLabels = (): (string | null)[] =>
  screen.getAllByRole("link", { current: "page" }).map((link) => link.textContent);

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

  test("un clic change d'écran", () => {
    show("/compresser");
    const [sidebar] = screen.getAllByRole("navigation");
    if (sidebar === undefined) throw new Error("barre latérale absente");
    fireEvent.click(within(sidebar).getByRole("link", { name: "réglages" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("réglages");
  });
});
