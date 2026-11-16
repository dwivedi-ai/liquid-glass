# Framework integration

The library adds decorative children to an existing semantic host. Keep that host stable while mounted. Use explicit element refs rather than scanning an entire app after every render.

## React example (adapter code, not a bundled React dependency)

```tsx
import { useEffect, useRef } from 'react';
import { createGlass, Glass, type GlassDescriptor } from '@ankit/liquid-glass';
import '@ankit/liquid-glass/style.css';

export function GlassButton({ children, material = Glass.regular, onClick }: {
  children: React.ReactNode;
  material?: GlassDescriptor;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const manager = createGlass();
    manager.mount(ref.current, material);
    return () => manager.destroy();
  }, [material]);
  return <button ref={ref} className="lg-button" onClick={onClick}>
    <span>{children}</span>
  </button>;
}
```

For multiple nearby controls, share one manager through your own context/provider so proximity lighting works across them. Memoize material descriptors instead of constructing a new one on every render. Framework controls own state and actions; the material manager owns only optics and feedback. This example has not been tested inside a React application in this repository; the plain-DOM lifecycle is tested.

## Tokens and layout

- `--lg-radius`: shared geometry; use a pixel radius or a capsule (`999px`).
- `--lg-accent`: default RGB channels for tinted actions.
- `--lg-tint`: CSS color override when using the fluent tint descriptor.
- `--lg-ease`, `--lg-duration`: visual transition tokens.
- `--lg-ink`, `--lg-fill`: material roles managed by appearance rules.

The engine owns `--lg-filter`, `--lg-energy`, `--lg-px`, `--lg-py`, `--lg-shadow`, and `--lg-ambient`. Avoid overriding these as if they were static theme tokens. Radius changes need `handle.refresh()`; size changes are observed automatically.

Put layout in your application stylesheet. No Tailwind is necessary, but its layout utilities can coexist with these classes. Preserve a 44px or larger interactive target, a visible focus indicator, and a semantic accessible name. The showcase CSS is not required by consumers.
