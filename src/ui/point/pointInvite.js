/**
 * The invitation to point the phone at the sky (16/12, chosen by Santiago:
 * option A for the button, with an invitation). The first night the app is
 * opened on a phone, a card over the time control says what pointing does:
 * "¿Qué estrella es esa?", with "Probar" and "Ahora no". It shows once: either
 * answer, or using the "Apuntar" button, puts it away for good.
 *
 * Not on its own pointing on opening: iPhones only give the motion sensors
 * after a tap, and the app is often opened indoors or by day to plan.
 */

export const POINT_INVITE_STORAGE_KEY = "astereon.pointInvite.v1";

/** "Night" for the invitation: the Sun at least this far below the horizon (civil twilight over). */
export const INVITE_MAX_SUN_ALT_DEG = -6;

/**
 * Whether to show the invitation now.
 *
 * @param {object} situation
 * @param {boolean} situation.canPoint a phone with sensors (src/ui/point/pointMode.js)
 * @param {boolean} situation.done already answered, or pointing already used
 * @param {boolean} situation.live the sky shows "now", not a time picked
 * @param {number} situation.sunAltDeg the Sun's altitude now
 * @param {boolean} situation.busy the user is already doing something else
 */
export function shouldInvite({ canPoint, done, live, sunAltDeg, busy }) {
  return canPoint && !done && live && !busy && sunAltDeg <= INVITE_MAX_SUN_ALT_DEG;
}

/** True once the invitation was answered or pointing was used. */
export function inviteDone(storage = globalThis.localStorage) {
  try {
    return storage.getItem(POINT_INVITE_STORAGE_KEY) === "done";
  } catch {
    return true; // storage blocked: better never than every time
  }
}

/** Remembers that the invitation is not needed any more. */
export function markInviteDone(storage = globalThis.localStorage) {
  try {
    storage.setItem(POINT_INVITE_STORAGE_KEY, "done");
  } catch {
    // Storage full or blocked: inviteDone() then says true anyway
  }
}

/**
 * @param {HTMLElement} element empty container, over the sky
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {string} options.icon the "Apuntar" button's icon, larger
 * @param {() => void} options.onTry "Probar": start pointing (right after the tap, as iPhones need)
 * @param {() => void} options.onLater "Ahora no"
 */
export function createPointInvite(element, { texts, icon, onTry, onLater }) {
  const words = texts.pointing.invite;
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-labelledby", "point-invite-title");
  element.innerHTML = `
    <div class="point-invite-row">
      <div class="point-invite-art" aria-hidden="true">${icon}</div>
      <div>
        <h2 id="point-invite-title">${words.title}</h2>
        <p>${words.text}</p>
      </div>
    </div>
    <div class="point-invite-buttons">
      <button type="button" data-action="later">${words.later}</button>
      <button type="button" class="point-invite-try" data-action="try">${words.try}</button>
    </div>`;
  element.hidden = true;

  /** Puts it away for good. */
  function finish() {
    element.hidden = true;
    markInviteDone();
  }

  element.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    finish();
    if (action === "try") onTry();
    else onLater();
  });

  return {
    show() {
      element.hidden = false;
    },
    finish,
    get isOpen() {
      return !element.hidden;
    },
  };
}
