/**
 * Guided tours: the app goes from one object to the next and says why each
 * one is worth a look. The list opens from the "Recorridos" button; while a
 * tour runs, its card takes the place of the time control. The stops are
 * chosen for the time shown or, by day, for the coming night
 * (astro/tours.js), and the card's texts come from ui/tours/tourText.js.
 */
import { buildTours, tourMoment } from "../astro/tours.js";
import { currentTime } from "../ui/time/timeState.js";
import { createTourCard } from "../ui/tours/tourCard.js";
import { stopText, tourSummary } from "../ui/tours/tourText.js";
import { createToursPanel } from "../ui/tours/toursPanel.js";
import { placeName } from "../ui/placeChoice.js";

/** Wide enough for the Magellanic Clouds, close enough to see what is pointed at. */
const TOUR_FOV_DEG = 70;

/**
 * @param {object} options
 * @param {{button: HTMLElement, panel: HTMLElement, card: HTMLElement}} options.elements
 * @param {object} options.texts
 * @param {object} options.place the observing place
 * @param {object} options.data the loaded catalogs (stars, starsById, deepSky, deepSkyById, constellations, cards)
 * @param {() => object} options.getState the moment shown (timeState)
 * @param {(target: object, date: Date) => object} options.positionOf
 * @param {(target: object) => string} options.nameOf
 * @param {() => void} options.stopPlaying
 * @param {(date: Date) => void} options.moveTime shows another moment
 * @param {(position: object, target: object, options: object) => void} options.flyTo
 * @param {(target: object) => void} options.openCard
 * @param {() => void} options.closeCard
 * @param {() => void} options.onExit after the tour ends
 */
export function createTours({
  elements,
  texts,
  place,
  data,
  getState,
  positionOf,
  nameOf,
  stopPlaying,
  moveTime,
  flyTo,
  openCard,
  closeCard,
  onExit,
}) {
  let tour = null; // the tour running: { id, name, stops, index }

  const toursAt = (date) =>
    buildTours({
      date,
      location: place,
      stars: data.stars,
      deepSky: data.deepSky,
      constellations: data.constellations,
    });
  const stopName = (stop) => nameOf(stop.target);
  const summaryOf = (found, date) =>
    tourSummary(found, stopName, { texts, date, timeZone: place.timeZone, latDeg: place.latDeg });

  createToursPanel(
    { button: elements.button, panel: elements.panel },
    {
      texts,
      getList() {
        const state = getState();
        const moment = tourMoment(currentTime(state), place);
        const tours = toursAt(moment.date);
        const clock = texts.formatTime(moment.date, place.timeZone);
        const momentLine = !moment.moved
          ? null
          : state.live
            ? texts.tours.moment(clock)
            : texts.tours.momentOther(texts.formatDay(moment.date, place.timeZone), clock);
        return {
          tours,
          summaries: new Map(tours.map((found) => [found.id, summaryOf(found, moment.date)])),
          groupPlace: placeName(texts, place),
          momentLine,
        };
      },
      onStart: (id) => start(id),
    },
  );

  const card = createTourCard(elements.card, {
    texts,
    onPrevious: () => goTo(tour.index - 1),
    onNext: () => goTo(tour.index + 1),
    onCard: () => openCard(tour.stops[tour.index].target),
    onExit() {
      tour = null;
      onExit();
    },
  });

  /** Starts a tour: at night now, by day the coming night (the sky moves to that time). */
  async function start(id) {
    stopPlaying();
    const moment = tourMoment(currentTime(getState()), place);
    const found = toursAt(moment.date).find((candidate) => candidate.id === id);
    if (!found || found.stops.length < 2) return;
    if (moment.moved) moveTime(moment.date);
    const name = summaryOf(found, moment.date).name;
    // A point on the sky (the celestial pole) carries its name, for the ring
    const stops = found.stops.map((stop, index) =>
      stop.target.kind === "point"
        ? { ...stop, target: { ...stop.target, name: texts.tours.pole[stop.hemisphere].titles[index] } }
        : stop,
    );
    await card.open();
    tour = { id, name, stops, index: 0 };
    goTo(0);
  }

  /** The card's texts for the stop, at the time shown. */
  function showStop() {
    const stop = tour.stops[tour.index];
    const state = getState();
    const date = currentTime(state);
    const text = stopText(tour, stop, positionOf(stop.target, date), {
      texts,
      date,
      location: place,
      cards: data.cards,
      starsById: data.starsById,
      deepSkyById: data.deepSkyById,
      simulated: !state.live,
    });
    card.show({ name: tour.name, index: tour.index, total: tour.stops.length, ...text });
  }

  /** Shows a stop and flies there; the object ends up above the card. */
  function goTo(index) {
    if (!tour || index < 0 || index >= tour.stops.length) return;
    tour.index = index;
    closeCard();
    showStop();
    const { target } = tour.stops[index];
    flyTo(positionOf(target, currentTime(getState())), target, { fovDeg: TOUR_FOV_DEG, uncovered: true });
  }

  return {
    get isRunning() {
      return Boolean(tour);
    },
    /** The stop's object, which the sky marks while the tour runs (null with no tour). */
    currentTarget: () => (tour ? tour.stops[tour.index].target : null),
    /** Writes the card again: the time or the loaded texts changed. */
    refresh() {
      if (tour) showStop();
    },
  };
}
