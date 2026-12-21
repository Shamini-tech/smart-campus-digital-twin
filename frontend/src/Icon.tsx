import type { ReactElement } from "react";

export type IconName =
  | "campus" | "sliders" | "alert" | "play" | "pause" | "bolt"
  | "cool" | "bulb" | "people" | "device" | "check";

const PATHS: Record<IconName, ReactElement> = {
  campus: (<><path d="M3 21V9l6-3v15" /><path d="M9 21V4l6 3v14" /><path d="M15 21V11l6 2v8" /><path d="M2 21h20" /></>),
  sliders: (<><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0" /><circle cx="15" cy="6" r="2.2" /><circle cx="9" cy="12" r="2.2" /><circle cx="17" cy="18" r="2.2" /></>),
  alert: (<><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18h.01" /></>),
  play: (<path d="M7 4l13 8-13 8V4z" />),
  pause: (<path d="M8 4v16M16 4v16" />),
  bolt: (<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />),
  cool: (<><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" /><path d="M9.5 4L12 6.5 14.5 4M9.5 20L12 17.5 14.5 20" /></>),
  bulb: (<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" /></>),
  people: (<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17.5" cy="9" r="2.4" /><path d="M17 14.2c2.6.2 4.5 2.4 4.5 5.8" /></>),
  device: (<><rect x="5" y="5" width="14" height="14" rx="2" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></>),
  check: (<path d="M5 12.5l4.5 4.5L19 7.5" />),
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}