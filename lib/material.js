/** Immutable fluent descriptors, inspired by the native material vocabulary.
 * A descriptor is configuration, not a rendering engine or a DOM component. */
function descriptor(options) {
  return Object.freeze({
    options: Object.freeze({ ...options }),
    interactive(enabled = true) {
      return descriptor({ ...options, interactive: enabled });
    },
    tinted(color) {
      return descriptor({ ...options, tint: color });
    },
    clarity(amount) {
      return descriptor({ ...options, clarity: Math.max(0, Math.min(1, amount)) });
    },
    sized(size) {
      return descriptor({ ...options, size });
    },
    appearance(mode) {
      return descriptor({ ...options, preferredAppearance: mode });
    },
  });
}
export const Glass = Object.freeze({
  regular: descriptor({ variant: 'regular' }),
  clear: descriptor({ variant: 'clear' }),
});
