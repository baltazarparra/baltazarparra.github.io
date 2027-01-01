import { gsap } from "gsap";
import { BLEED, createSmile } from "../visual/smile.js";
import { createStage, schedule } from "../visual/stage.js";

// The wordmark and its full stop. This is all the opening needs, so it loads first.

const root = document.documentElement;
const clamp = gsap.utils.clamp(0, 1);
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
export const upright = matchMedia("(max-width: 767px) and (min-height: 501px), (max-aspect-ratio: 1/1)"); // the stacked layout in home.css

const flatten = () => root.classList.add("flat");
export const stage = createStage({ onLost: flatten });
if (!stage) flatten();

const TURN = Math.PI * 2;
const ENAMEL = [1.0, 0.135, 0.036];
const COAL = [0.022, 0.024, 0.03];
export const pointer = { x: -1, y: -1, overHero: false };
const view = { pitch: 0, yaw: 0, keyX: 0, keyY: 0, spin: 0 };
let drawSmile = null;

export const wake = () => schedule(render);
const settle = (from, to) =>
  gsap.fromTo(view, { spin: from }, { spin: to, duration: 1.5, ease: "elastic.out(1,.6)", onUpdate: wake });

class Mark {
  constructor(element, { tint, cool }) {
    this.element = element;
    this.tint = tint;
    this.cool = cool;
    this.word = element.querySelector(".word");
    this.ball = element.querySelector("[data-ball]");
    this.letters = [...this.word.querySelectorAll("span")];
    this.visible = false;
    this.open = this.letters.map(() => 0); // the opening, or the footer arriving
    this.fold = this.letters.map(() => 0); // the hero leaving
    this.near = this.letters.map(() => 0); // the cursor pressing on the letters
    const canvas = document.createElement("canvas");
    this.ball.append(canvas);
    this.surface = stage?.surface(canvas) ?? { canvas };
    this.listen();
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) wake();
    }).observe(element);
  }

  // A click or tap spins the Smile. A finger dragged sideways turns it by hand; vertical drags still scroll.
  listen() {
    let hold = null;
    this.ball.addEventListener("pointerdown", (event) => {
      gsap.killTweensOf(view);
      if (event.pointerType === "mouse") settle(0, TURN);
      else hold = { x: event.clientX, spin: view.spin % TURN, travel: 0 };
    });
    this.ball.addEventListener(
      "pointermove",
      (event) => {
        if (!hold) return;
        const distance = event.clientX - hold.x;
        hold.travel = Math.max(hold.travel, Math.abs(distance));
        view.spin = hold.spin + (distance / this.size) * TURN * 0.75;
        wake();
      },
      { passive: true },
    );
    const release = (event) => {
      if (!hold) return;
      const tapped = event.type === "pointerup" && hold.travel < 8;
      hold = null;
      settle(view.spin, (Math.round(view.spin / TURN) + (tapped ? 1 : 0)) * TURN);
    };
    this.ball.addEventListener("pointerup", release);
    this.ball.addEventListener("pointercancel", release);
  }

  measure() {
    const before = this.letters.map((letter) => letter.style.fontVariationSettings);
    for (const letter of this.letters) letter.style.fontVariationSettings = '"wght" 800,"wdth" 125';
    this.size = this.ball.offsetWidth;
    this.stacked = upright.matches;
    this.rest = this.place(this.word.offsetWidth);
    this.centers = this.letters.map((letter) => letter.offsetLeft + letter.offsetWidth / 2);
    this.letters.forEach((letter, index) => {
      letter.style.fontVariationSettings = before[index];
    });
    const pixels = Math.round(this.size * BLEED * Math.min(devicePixelRatio || 1, 2));
    const { canvas } = this.surface;
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
  }

  place(width) {
    return this.stacked ? Math.max(0, width - this.size) : width + innerWidth * 0.004;
  }

  /** Returns true while the letters are still moving towards the cursor's pressure. */
  update() {
    let moving = false;
    const pressed = finePointer.matches && pointer.overHero && this === hero;
    const left = pressed ? this.element.getBoundingClientRect().left : 0;
    this.letters.forEach((letter, index) => {
      const goal = pressed ? clamp((Math.abs(pointer.x - this.centers[index] - left) / innerWidth - 0.06) / 0.34) : 0;
      this.near[index] += (goal - this.near[index]) * 0.11;
      if (Math.abs(goal - this.near[index]) > 0.003) moving = true;
      const open = this.open[index] * (1 - this.fold[index]) * (1 - 0.5 * this.near[index]);
      const width = (62 + 63 * open).toFixed(2);
      if (letter.dataset.width === width) return;
      letter.dataset.width = width;
      letter.style.fontVariationSettings = `"wght" 800,"wdth" ${width}`;
    });
    const x = this.place(this.word.offsetWidth);
    this.roll = -(x - this.rest) / (this.size / 2);
    this.ball.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    this.word.style.setProperty("--lx", `${x + this.size / 2}px`);
    this.word.style.setProperty("--ly", this.stacked ? `${-this.size * 0.5}px` : "52%");
    return moving;
  }

  paint() {
    if (!drawSmile) return;
    stage.paint(this.surface, () =>
      drawSmile({
        pitch: view.pitch,
        yaw: view.yaw + view.spin,
        roll: this.roll,
        keyX: view.keyX,
        keyY: view.keyY,
        tint: this.tint,
        cool: this.cool,
      }),
    );
  }
}

export const hero = new Mark(document.querySelector('[data-mark="hero"]'), { tint: ENAMEL, cool: 0 });
export const foot = new Mark(document.querySelector('[data-mark="foot"]'), { tint: COAL, cool: 1 });
const marks = [hero, foot];

function render() {
  const mark = marks.find((candidate) => candidate.visible);
  if (!mark) return;
  let moving = mark.update();
  let gazeX = 0;
  let gazeY = 0;
  if (pointer.x >= 0) {
    const box = mark.ball.getBoundingClientRect();
    gazeX = (pointer.x - box.left - box.width / 2) / innerWidth;
    gazeY = (pointer.y - box.top - box.height / 2) / innerHeight;
  }
  const goals = { yaw: gazeX * 0.55 - 0.16, pitch: gazeY * 0.5 + 0.06, keyX: gazeX * 1.6, keyY: gazeY * -1.4 };
  for (const key in goals) {
    view[key] += (goals[key] - view[key]) * 0.085;
    if (Math.abs(goals[key] - view[key]) > 0.002) moving = true;
  }
  mark.paint();
  if (moving) wake();
}

for (const mark of marks) {
  mark.measure();
  mark.update();
}
hero.word.classList.add("live");
document.fonts.ready.then(() => {
  for (const mark of marks) mark.measure();
  wake();
});

if (stage) {
  createSmile(stage)
    .then((draw) => {
      drawSmile = draw;
      wake();
    })
    .catch(flatten);
}

// Opening: the word widens and sends the Smile to its place. Nothing blocks reading.
const openingEase = gsap.parseEase("expo.inOut");
const opening = { time: 0 };
gsap.to(opening, {
  time: 1,
  duration: 1.9,
  delay: 0.15,
  ease: "none",
  onUpdate() {
    hero.open = hero.letters.map((_, index) => openingEase(clamp((opening.time - index * 0.07) / 0.72)));
    wake();
  },
});

addEventListener(
  "pointermove",
  (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.overHero = hero.visible && scrollY < innerHeight * 0.5;
    wake();
  },
  { passive: true },
);
const lookAhead = () => {
  pointer.x = -1;
  pointer.overHero = false;
  wake();
};
root.addEventListener("pointerleave", lookAhead); // also fires when a finger lifts

let knownWidth = innerWidth;
addEventListener(
  "resize",
  () => {
    if (knownWidth === innerWidth) return; // a phone's toolbar folding away is not a resize
    knownWidth = innerWidth;
    for (const mark of marks) mark.measure();
    wake();
  },
  { passive: true },
);
