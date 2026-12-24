import type { GearType } from "./status";

/** A problem with a drone or battery grounds it; a problem with the place only stops this flight. */
export const CHECKS: { id: string; about: GearType | "place"; label: string }[] = [
  { id: "props", about: "drone", label: "Propellers have no cracks or chips and are tight" },
  { id: "motors", about: "drone", label: "Motors turn freely, with no grit" },
  { id: "frame", about: "drone", label: "Arms, legs and camera are firm" },
  { id: "gps", about: "drone", label: "GPS is locked and the home point is right" },
  { id: "swollen", about: "battery", label: "Battery is not swollen, dented or wet" },
  { id: "charge", about: "battery", label: "Battery is full and clicked in" },
  { id: "weather", about: "place", label: "Wind and rain are within what the drone can take" },
  { id: "area", about: "place", label: "People, animals and wires are clear of the take-off spot" },
  { id: "allowed", about: "place", label: "We have permission to fly here" },
];
