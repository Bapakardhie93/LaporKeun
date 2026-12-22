import { Profiler, type ReactNode } from 'react';

export function PerformanceProfiler({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const onRender = (
    profilerId: string,
    phase: 'mount' | 'update' | 'nested-update',
    actualDuration: number,
  ) => {
    if (__DEV__ && actualDuration > 16)
      console.debug(
        `[perf] ${profilerId} ${phase} ${actualDuration.toFixed(1)}ms`,
      );
  };
  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  );
}
