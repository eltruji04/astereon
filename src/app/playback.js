/**
 * ▶ in the time control: the night plays from where it is to sunrise in 20
 * seconds (by day it jumps to sunset first), while the stars leave trails
 * like a long-exposure photo. ❚❚, or any time chosen by the user, stops it.
 */
import { playRange, playTime } from "../astro/paths.js";
import { resetTrails } from "../render/trails.js";

/** How often the panels that are slow to fill (the weather, the card) follow the night. */
const REFRESH_MS = 500;

/**
 * @param {object} options
 * @param {object} options.place the observing place
 * @param {object} options.trails from createTrails()
 * @param {() => Date} options.getTime the moment shown
 * @param {(date: Date) => void} options.setTime shows another moment
 * @param {() => void} options.onFrame every frame: draw the sky and move the time control
 * @param {() => void} options.onRefresh twice a second: the other panels
 * @param {() => void} options.onStop when it stops, for any reason
 */
export function createPlayback({ place, trails, getTime, setTime, onFrame, onRefresh, onStop }) {
  let playing = null; // { range, startedAt, refreshedAt }

  function frame(now) {
    if (!playing) return;
    const date = playTime(playing.range, now - playing.startedAt);
    setTime(date);
    onFrame();
    if (now - playing.refreshedAt > REFRESH_MS) {
      playing.refreshedAt = now;
      onRefresh();
    }
    if (+date >= +playing.range.end) stop();
    else requestAnimationFrame(frame);
  }

  /** Stops the night where it is; the trails stay until the view or the time changes. */
  function stop() {
    if (!playing) return;
    playing = null;
    trails.recording = false;
    onStop();
  }

  return {
    get isPlaying() {
      return Boolean(playing);
    },
    stop,
    /** Plays the night, or pauses it if it is playing. */
    toggle() {
      if (playing) {
        stop();
        return;
      }
      const from = getTime();
      const range = playRange(from, place);
      // From another moment (by day, it jumps to sunset) the old trails do not
      // belong; from where it was paused, they go on.
      if (+range.start !== +from) resetTrails(trails);
      setTime(range.start);
      trails.recording = true;
      playing = { range, startedAt: performance.now(), refreshedAt: 0 };
      requestAnimationFrame(frame);
    },
  };
}
