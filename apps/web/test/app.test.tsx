import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "../src/app";
import { fr } from "../src/texts/fr";

test("l'application s'affiche avec son nom", () => {
  render(<App />);
  expect(screen.getByRole("main", { name: fr.appName })).toBeDefined();
});
