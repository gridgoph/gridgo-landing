import { PhoneEngine, type EngineOptions } from './engine.ts';
import { createStage, type StageOptions } from './stage';

/**
 * The live phone, started: the one module the page fetches for it, and with
 * it three.js. If any step of starting throws (no WebGL, a software renderer,
 * a failed allocation), whatever was set up is let go before the error
 * reaches the page, which stays on its stills.
 */
export function startPhone(options: Omit<EngineOptions, 'stage'> & StageOptions) {
  const stage = createStage({ screens: options.screens, allowSoftware: options.allowSoftware });
  let engine: PhoneEngine;
  try {
    engine = new PhoneEngine({ ...options, stage });
  } catch (error) {
    stage.dispose();
    throw error;
  }
  // start() lets go of the engine and the stage itself if it throws.
  engine.start();
  return {
    engine,
    /** Renders a still (see createStage), then has the live phone draw itself again. */
    still: async (...args: Parameters<typeof stage.still>) => {
      try {
        return await stage.still(...args);
      } finally {
        engine.refresh();
      }
    },
  };
}
