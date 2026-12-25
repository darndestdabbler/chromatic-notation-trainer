/** A rectangle of the screen, in pixels from its top-left. */
export type Region = { x: number; y: number; width: number; height: number };

/** The landscape practice screen's regions. */
export type LandscapeRegions = {
  /** One line across the top (session 116): the top line's icon, series and pass, then the chips. */
  topBar: Region;
  /** The measure, between the top bar and the strip: the rhythm graph's region under it too until session 115. */
  staff: Region;
  /** The instrument's strip along the bottom. */
  instrument: Region;
  /** The transport, a column down the right edge, the whole height. */
  transport: Region;
};

/**
 * The top bar's height: one line of 40, the Listen/Your turn toggle's 36 with room round it (session 116,
 * docs/planning/mockups/top-line-and-chips.svg, frame 7).
 */
export const TOP_BAR_PIXELS = 40;
/** The transport column's width: a button and its caption. */
export const TRANSPORT_PIXELS = 64;
/** The instrument's strip's share of the window's height: the mockup's two rows of buttons. */
export const INSTRUMENT_SHARE = 0.4;

/** Whether a window is landscape: wider than it is high. */
export function isLandscape(window: { width: number; height: number }): boolean {
  return window.width > window.height;
}

/**
 * The landscape practice screen's regions on a window, as frame 1 of
 * docs/planning/mockups/landscape.svg draws them on a 640 by 360 phone: the
 * transport a column down the right edge, and to its left, top to bottom, the
 * top bar of one line, the staff and the instrument's strip.
 * Together they fill the window, and none overlaps another.
 */
export function landscapeRegions(window: { width: number; height: number }): LandscapeRegions {
  const { width, height } = window;
  const transportWidth = Math.min(TRANSPORT_PIXELS, width);
  const left = width - transportWidth;
  const top = Math.min(TOP_BAR_PIXELS, height);
  const strip = Math.min(height * INSTRUMENT_SHARE, height - top);
  const middle = height - top - strip;
  return {
    topBar: { x: 0, y: 0, width: left, height: top },
    staff: { x: 0, y: top, width: left, height: middle },
    instrument: { x: 0, y: top + middle, width: left, height: strip },
    transport: { x: left, y: 0, width: transportWidth, height },
  };
}
