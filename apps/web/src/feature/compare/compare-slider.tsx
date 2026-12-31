// L'original et le résultat superposés, séparés par un curseur.
//
// Souris et doigt : glisser le curseur, glisser l'image quand elle est zoomée, molette ou deux
// doigts pour zoomer. Clavier : flèches pour le curseur, maj + flèches pour se déplacer.
//
// Sections : 1. Imports · 2. Props · 3. Composant

// ─── 1. Imports ───
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Switcher } from "../../shared/ui/switcher";
import { fr } from "../../texts/fr";
import { classNames } from "../../utils/class-names.utils";
import {
  START,
  clampSplit,
  moveBy,
  zoomTo,
  type Framing,
  type Point,
} from "../../utils/compare.utils";
import styles from "./compare-slider.module.css";

// ─── 2. Props ───
type CompareSliderProps = {
  readonly beforeUrl: string;
  readonly afterUrl: string;
  /** « original · 10,7 Mo » */
  readonly beforeLabel: string;
  readonly afterLabel: string;
};

const ZOOMS = [
  { value: "1", label: "100 %" },
  { value: "2", label: "200 %" },
  { value: "4", label: "400 %" },
] as const;
/** Distance, en pixels, à laquelle le curseur s'attrape quand l'image est zoomée. */
const GRAB_DISTANCE = 28;
const KEYBOARD_STEP = 0.1;
const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: KEYBOARD_STEP, y: 0 },
  ArrowRight: { x: -KEYBOARD_STEP, y: 0 },
  ArrowUp: { x: 0, y: KEYBOARD_STEP },
  ArrowDown: { x: 0, y: -KEYBOARD_STEP },
};

// ─── 3. Composant ───
export function CompareSlider({
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
}: CompareSliderProps) {
  const [split, setSplit] = useState(50);
  const [framing, setFraming] = useState<Framing>(START);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const isSliding = useRef(false);

  /** Position dans le cadre, en fraction depuis le centre. */
  const locate = (event: { readonly clientX: number; readonly clientY: number }): Point => {
    const box = stageRef.current?.getBoundingClientRect();
    if (box === undefined || box.width === 0 || box.height === 0) return { x: 0, y: 0 };
    return {
      x: (event.clientX - box.left) / box.width - 0.5,
      y: (event.clientY - box.top) / box.height - 0.5,
    };
  };

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    const point = locate(event);
    setFraming((current) => zoomTo(current, current.zoom * 2 ** (-event.deltaY / 400), point));
  });

  // React écoute la molette sans pouvoir bloquer le défilement de la page.
  useEffect(() => {
    const stage = stageRef.current;
    const listen = (event: WheelEvent) => {
      handleWheel(event);
    };
    stage?.addEventListener("wheel", listen, { passive: false });
    return () => {
      stage?.removeEventListener("wheel", listen);
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const point = locate(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, point);
    const distance = Math.abs((point.x + 0.5 - split / 100) * event.currentTarget.clientWidth);
    isSliding.current =
      pointers.current.size === 1 && (framing.zoom === 1 || distance < GRAB_DISTANCE);
    if (isSliding.current) setSplit(clampSplit((point.x + 0.5) * 100));
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (previous === undefined) return;
    const point = locate(event);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, point);
    if (other !== undefined) {
      const spread = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
      const scale = spread(point, other) / Math.max(0.01, spread(previous, other));
      const middle = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 };
      setFraming((current) => zoomTo(current, current.zoom * scale, middle));
    } else if (isSliding.current) {
      setSplit(clampSplit((point.x + 0.5) * 100));
    } else {
      setFraming((current) =>
        moveBy(current, { x: point.x - previous.x, y: point.y - previous.y }),
      );
    }
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    isSliding.current = false;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const delta = ARROWS[event.key];
    if (!event.shiftKey || delta === undefined) return;
    event.preventDefault();
    setFraming((current) => moveBy(current, delta));
  };

  const style: CSSProperties & Record<`--${string}`, string> = {
    "--split": `${String(split)}%`,
    "--zoom": String(framing.zoom),
    "--x": `${String(framing.x * 100)}%`,
    "--y": `${String(framing.y * 100)}%`,
  };
  const zoom = ZOOMS.find(({ value }) => Number(value) === framing.zoom)?.value ?? null;

  return (
    <div className={styles["slider"]}>
      <div
        ref={stageRef}
        className={styles["stage"]}
        style={style}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <img src={afterUrl} alt={afterLabel} draggable={false} className={styles["image"]} />
        <div className={styles["before"]}>
          <img src={beforeUrl} alt={beforeLabel} draggable={false} className={styles["image"]} />
        </div>
        <span aria-hidden="true" className={styles["beforeLabel"]}>
          {beforeLabel}
        </span>
        <span aria-hidden="true" className={styles["afterLabel"]}>
          {afterLabel}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(split)}
          aria-label={fr.compare.slider}
          className="visually-hidden"
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            setSplit(Number(event.target.value));
          }}
        />
        <span aria-hidden="true" className={styles["line"]}>
          <span className={styles["handle"]}>{"<|>"}</span>
        </span>
      </div>
      <div className={styles["controls"]}>
        <div className={styles["zoom"]}>
          <Switcher
            label={fr.compare.zoom}
            options={ZOOMS}
            value={zoom}
            onChange={(value) => {
              setFraming((current) => zoomTo(current, Number(value)));
            }}
          />
        </div>
        <p className={classNames(styles["hint"], styles["mouse"])}>
          {framing.zoom === 1 ? fr.compare.hint : fr.compare.hintZoomed}
        </p>
        <p className={classNames(styles["hint"], styles["touch"])}>{fr.compare.hintTouch}</p>
      </div>
    </div>
  );
}
