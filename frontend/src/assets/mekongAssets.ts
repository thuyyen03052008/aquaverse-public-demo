/**
 * Reusable Mekong Living World illustrated asset registry.
 * All paths resolve cleanly in both Vite dev and production builds via
 * vite.config.ts's copy-unbundled-src-assets plugin.
 */
export const MEKONG_ASSETS = {
  heroWorld: '/src/assets/images/mekong_hero_world_1796452805214.jpg',
  farmPreview: '/src/assets/images/mekong_farm_preview_1796452806468.jpg',
  simCutaway: '/src/assets/images/mekong_sim_cutaway_1796452805952.jpg',
  mentorCompanion: '/src/assets/images/mekong_mentor_companion_1796452809420.jpg',
  speciesEel: '/src/assets/images/mekong_species_eel_1796452809638.jpg',
  passportBanner: '/src/assets/images/mekong_passport_emblem_1796452810866.jpg',
} as const;

export type MekongAssetKey = keyof typeof MEKONG_ASSETS;
