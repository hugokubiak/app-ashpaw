import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { Badge } from "../../../../src/shared/ui/badge";
import { Button } from "../../../../src/shared/ui/button";
import { Card } from "../../../../src/shared/ui/card";
import { Field } from "../../../../src/shared/ui/field";
import { Gauge } from "../../../../src/shared/ui/gauge";
import { IconButton } from "../../../../src/shared/ui/icon-button";
import { Logo } from "../../../../src/shared/ui/logo";
import { StatusDot } from "../../../../src/shared/ui/status-dot";
import { Switcher } from "../../../../src/shared/ui/switcher";
import { Toggle } from "../../../../src/shared/ui/toggle";
import { WeightBar } from "../../../../src/shared/ui/weight-bar";

test("Logo est lu par son nom, pas par ses symboles", () => {
  render(<Logo />);
  expect(screen.getByRole("img", { name: "Ashpaw" }).textContent).toBe(">|<");
});

test("Badge et Card affichent leur contenu", () => {
  render(
    <Card title="fichiers" note="2 sur 6">
      <Badge>PNG → WEBP</Badge>
    </Card>,
  );
  expect(screen.getByRole("heading", { name: "fichiers" })).toBeDefined();
  expect(screen.getByText("2 sur 6")).toBeDefined();
  expect(screen.getByText("PNG → WEBP")).toBeDefined();
});

describe("boutons", () => {
  test("Button appelle son action, sauf désactivé", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>tout effacer</Button>);
    fireEvent.click(screen.getByRole("button", { name: "tout effacer" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button onClick={onClick} isDisabled>
        tout effacer
      </Button>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("IconButton a un nom accessible", () => {
    const onClick = vi.fn();
    render(<IconButton icon="download" label="télécharger photo.webp" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "télécharger photo.webp" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

test("Switcher montre le choix actif et rend le nouveau", () => {
  const onChange = vi.fn();
  render(
    <Switcher
      label="mode"
      value="b"
      onChange={onChange}
      options={[
        { value: "a", label: "qualité" },
        { value: "b", label: "équilibré" },
      ]}
    />,
  );
  expect(screen.getByRole("radiogroup", { name: "mode" })).toBeDefined();
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "équilibré" }).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "qualité" }));
  expect(onChange).toHaveBeenCalledWith("a");
});

test("Toggle rend son nouvel état", () => {
  const onChange = vi.fn();
  render(<Toggle label="garder l'original" hint="plus léger" isOn onChange={onChange} />);
  fireEvent.click(screen.getByRole("switch", { name: "garder l'original" }));
  expect(onChange).toHaveBeenCalledWith(false);
  expect(screen.getByText("plus léger")).toBeDefined();
});

test("Field signale une erreur", () => {
  const onChange = vi.fn();
  render(<Field label="montant" value="1" onChange={onChange} error="2 € minimum" />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "3" } });
  expect(onChange).toHaveBeenCalledWith("3");
  expect(screen.getByRole("alert").textContent).toBe("2 € minimum");
});

describe("jauges", () => {
  test("Gauge donne son avancement, ou dit qu'il est inconnu", () => {
    const { rerender } = render(<Gauge label="photo.png" value={0.64} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("64");
    rerender(<Gauge label="photo.png" value={null} />);
    expect(screen.getByRole("progressbar").hasAttribute("aria-valuenow")).toBe(false);
  });

  test("WeightBar suit le rapport de poids", () => {
    const { container } = render(<WeightBar ratio={0.12} />);
    expect(container.querySelector("span")?.style.getPropertyValue("--ratio")).toBe("0.12");
  });
});

test("StatusDot ajoute une icône à une erreur", () => {
  const { container, rerender } = render(<StatusDot tone="danger">erreur</StatusDot>);
  expect(container.querySelector("svg")).not.toBeNull();
  rerender(<StatusDot tone="success">terminé</StatusDot>);
  expect(container.querySelector("svg")).toBeNull();
});
