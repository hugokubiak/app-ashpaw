import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom ne fait pas de mise en page.
Element.prototype.scrollIntoView = () => undefined;
window.scrollTo = () => undefined;

afterEach(cleanup);
