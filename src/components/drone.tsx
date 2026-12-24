import type { State } from "@/lib/status";

export type PartState = "todo" | "ok" | "bad";
/** Keyed by preflight check id. Without it the drone is drawn whole. */
export type Parts = Record<string, PartState>;
type Spin = "off" | "once" | "on";

const MOTORS = [
  [-120, -120],
  [120, -120],
  [-120, 120],
  [120, 120],
];
const HULL = "M-34-92Q0-112 34-92L50-40V58Q48 96 26 104H-26Q-48 96-50 58V-40Z";
const BLADE = "M-5 0C-14-20-13-52-3-66Q0-69 3-66C9-52 8-20 5 0Z";

/** Unchecked parts are dashed outlines, checked parts are solid, failed parts are red. */
const look = (state: PartState | undefined, fill: string) =>
  state === "todo"
    ? { fill: "transparent", stroke: "#fff", strokeWidth: 3, strokeDasharray: "7 6" }
    : { fill: state === "bad" ? "#ff2a4a" : fill };

function DroneArt({ parts, spin }: { parts?: Parts; spin: Spin }) {
  const frame = parts?.frame;
  const props = parts?.props;
  const motors = parts?.motors;
  const cell = parts?.swollen;
  const charge = parts?.charge;
  return (
    <>
      {MOTORS.map(([x, y]) => (
        <line
          key={`${x}${y}`}
          x1={x * 0.2}
          y1={y * 0.3}
          x2={x}
          y2={y}
          stroke={frame === "bad" ? "#ff2a4a" : frame === "todo" ? "#fff" : "#aeb7bf"}
          strokeWidth={frame === "todo" ? 3 : 20}
          strokeDasharray={frame === "todo" ? "7 6" : undefined}
          strokeLinecap="round"
        />
      ))}
      <path d={HULL} {...look(frame, "#fff")} />
      {frame !== "todo" && (
        <>
          <path d="M-34-92Q0-112 34-92L42-66Q0-82-42-66Z" fill="#ff6a1c" />
          <rect x="-15" y="-118" width="30" height="24" rx="6" fill="#1b1e21" />
          <circle cy="-108" r="7" fill="#93d5f7" />
        </>
      )}
      <circle cy="-36" r="19" {...look(parts?.gps, "#1b1e21")} />
      <path d="m0-47 8 19-8-5-8 5Z" fill={parts?.gps === "todo" ? "none" : "#fff"} />
      <rect x="-27" y="6" width="54" height="78" rx="7" {...look(cell, "#2c3035")} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x="-18" y={66 - i * 16} width="36" height="10" rx="2" {...look(charge, "#ff6a1c")} strokeWidth={charge === "todo" ? 1.5 : 0} strokeDasharray={charge === "todo" ? "3 3" : undefined} />
      ))}
      {MOTORS.map(([x, y], i) => (
        <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
          {spin === "on" && <circle r="68" fill="#fff" opacity=".2" />}
          <g transform={`rotate(${[35, -35, -35, 35][i]})`}>
            <g className={spin === "off" ? undefined : `prop-${spin}`}>
              <path d={BLADE} {...look(props, i < 2 ? "#ff6a1c" : "#fff")} />
              <path d={BLADE} transform="rotate(180)" {...look(props, i < 2 ? "#ff6a1c" : "#fff")} />
            </g>
          </g>
          <circle r="15" {...look(motors, "#1b1e21")} stroke={motors === "ok" || !motors ? "#fff" : undefined} strokeWidth={3} />
        </g>
      ))}
    </>
  );
}

function BatteryArt() {
  return (
    <>
      <rect x="-34" y="-168" width="68" height="34" rx="5" fill="#aeb7bf" />
      <path d="M-16-168v-14M16-168v-14" stroke="#ff6a1c" strokeWidth="10" />
      <rect x="-92" y="-140" width="184" height="296" rx="18" fill="#fff" />
      <path d="M-92-92H92V-24H-92Z" fill="#ff6a1c" />
      <path d="M12 6-34 78H-4l-10 52L36 54H4Z" fill="#1b1e21" />
    </>
  );
}

const PAINT: Record<State, string> = { ready: "#fff", soon: "#ffd426", grounded: "#ff2a4a" };

/**
 * A landing pad seen from above. The painted ring is the service gauge: it
 * fills as the interval is used, and the yellow part outside is the last tenth.
 */
export function Pad({
  type = "drone",
  state,
  used,
  parts,
  spin = "off",
  move,
  className = "",
}: {
  type?: "drone" | "battery";
  state: State;
  /** Share of the service interval used, from 0. Leave out when there is nothing to track. */
  used?: number;
  parts?: Parts;
  spin?: Spin;
  move?: "hop" | "climb" | "touch-down" | "hover-drift";
  className?: string;
}) {
  const down = state === "grounded";
  const filled = Math.min(1, Math.max(0, used ?? 0));
  const area = parts?.area;
  return (
    <svg viewBox="-300 -300 600 600" className={`block overflow-visible ${className}`} aria-hidden>
      <g className={move === "climb" ? "recede" : undefined}>
      <g fill="none" transform="rotate(-90)">
        <circle
          r="250"
          strokeWidth="16"
          stroke={area === "bad" ? "#ff2a4a" : "#fff"}
          strokeOpacity={area === "ok" || area === "bad" ? 1 : 0.26}
          strokeDasharray={area === "todo" ? "22 18" : undefined}
        />
        {used !== undefined && (
          <>
            <circle r="272" strokeWidth="8" stroke="#ffd426" pathLength={1} strokeDasharray=".1 .9" strokeDashoffset="-.9" />
            <circle
              r="250"
              strokeWidth="16"
              stroke={PAINT[state]}
              pathLength={1}
              strokeDasharray={`${filled} 1.01`}
              className="transition-[stroke-dasharray] duration-700 ease-out"
            />
          </>
        )}
      </g>
      {parts?.allowed && (
        <path
          d="M-290-220v-70h70M290-220v-70h-70M-290 220v70h70M290 220v70h-70"
          fill="none"
          stroke={parts.allowed === "bad" ? "#ff2a4a" : "#fff"}
          strokeWidth={parts.allowed === "todo" ? 4 : 12}
          strokeDasharray={parts.allowed === "todo" ? "10 9" : undefined}
        />
      )}
      </g>
      {type === "drone" && move !== "climb" && (
        <g className={move === "hop" ? "hop-shadow" : undefined} opacity=".34" transform="translate(12 18)">
          <path d={HULL} fill="#000" />
          <path d="m-120-120 240 240M120-120l-240 240" stroke="#000" strokeWidth="20" strokeLinecap="round" />
        </g>
      )}
      <g className={move} opacity={down ? 0.42 : 1}>
        {type === "drone" ? <DroneArt parts={parts} spin={spin} /> : <BatteryArt />}
      </g>
      {down && (
        // A closed runway is marked with a painted cross.
        <g stroke="#ff2a4a" strokeWidth="38" fill="none">
          <path d="m-158-158 316 316" pathLength={1} className="paint" />
          <path d="m158-158-316 316" pathLength={1} className="paint paint-late" />
        </g>
      )}
    </svg>
  );
}

/** Clouds slide past below the drone while it is out. */
export function Clouds() {
  return [
    ["8%", "12%", "16rem", "0s"],
    ["62%", "48%", "22rem", "-5s"],
    ["24%", "74%", "12rem", "-10s"],
  ].map(([left, top, width, animationDelay]) => (
    <svg key={left} viewBox="0 0 200 90" className="cloud pointer-events-none absolute" style={{ left, top, width, animationDelay }} aria-hidden>
      <path d="M30 86a28 28 0 0 1 0-56 44 44 0 0 1 80-12 36 36 0 0 1 56 22 24 24 0 0 1 4 46Z" fill="#fff" opacity=".55" />
    </svg>
  ));
}

/** Streams out when the weather is fine. Hangs down before it is checked or when it is bad. */
export function Windsock({ state = "ok", className }: { state?: PartState; className?: string }) {
  const bands = [
    ["M0-34 58-29V29L0 34Z", 58],
    ["M0-29 54-24V24L0 29Z", 54],
    ["M0-24 50-19V19L0 24Z", 50],
    ["M0-19 46-14V14L0 19Z", 46],
    ["M0-14 40-10V10L0 14Z", 0],
  ] as const;
  const band = (i: number): React.ReactNode => (
    <g className={i && state === "ok" ? `sock-${i}` : undefined}>
      <path d={bands[i][0]} fill={state === "bad" ? "#ff2a4a" : i % 2 ? "#fff" : "#ff6a1c"} stroke="#1b1e21" strokeWidth="2.5" strokeLinejoin="round" />
      {i < 4 && <g transform={`translate(${bands[i][1]} 0)`}>{band(i + 1)}</g>}
    </g>
  );
  return (
    <svg viewBox="0 0 300 300" className={className} aria-hidden>
      <path d="M22 300V14" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
      <g transform={`translate(26 52) rotate(${state === "ok" ? 4 : 72})`} className="transition-transform duration-700 ease-out">
        {band(0)}
      </g>
    </svg>
  );
}
