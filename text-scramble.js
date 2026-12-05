import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";

gsap.registerPlugin(ScrambleTextPlugin);

// animate one word into its already chosen replacement
export function animateScramble(element, replacement) {
  return gsap.to(element, {
    duration: 0.45,
    ease: "none",
    scrambleText: {
      text: replacement,
      chars: "abcdefghijklmnopqrstuvwxyz!@#$%&*?",
    },
    onComplete: () => {
      element.textContent = replacement;
    },
  });
}
