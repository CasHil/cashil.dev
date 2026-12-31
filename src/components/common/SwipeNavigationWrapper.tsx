import type { ReactNode } from "react";
import { useSwipeNavigation } from "../../platform/useSwipeNavigation";

interface SwipeNavigationWrapperProps {
  children: ReactNode;
}

export default function SwipeNavigationWrapper({ children }: SwipeNavigationWrapperProps) {
  const wrapper = useSwipeNavigation();

  return (
    <div ref={wrapper} className="relative z-10 w-full">
      {children}
    </div>
  );
}
