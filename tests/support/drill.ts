import { detCos, detSin, detSqrt, HARNESS_ORDER, TWO_PI, type System } from '@/core';
import type { Simulation } from '@/sim';

/** Exercises the seeded generator and the deterministic trig path. Test only. */
export function installDeterminismDrill(simulation: Simulation): void {
  const ball = simulation.spawn('ball');
  const system: System = {
    name: 'determinism-drill',
    order: HARNESS_ORDER,
    update(context): void {
      const transform = context.store.transform(ball);
      const angle = context.rng.nextUnit() * TWO_PI;
      const sine = detSin(angle);
      const cosine = detCos(angle);
      transform.x += cosine * 0.01;
      transform.y += sine * 0.01;
      transform.z = detSqrt(cosine * cosine + sine * sine);
    },
  };
  simulation.register(system);
}
