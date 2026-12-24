export const EASE_SLEEK = [0.22, 1, 0.36, 1] as const;

export const TRANSITION_DEFAULT = {
  duration: 0.35,
  ease: EASE_SLEEK,
} as const;

export const TRANSITION_FAST = {
  duration: 0.2,
  ease: EASE_SLEEK,
} as const;