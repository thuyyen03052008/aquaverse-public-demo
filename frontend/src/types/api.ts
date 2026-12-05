/**
 * AQUAVERSE OpenAPI 3.1.0 (v1.0.0-rc) TypeScript Contracts
 * Strictly aligned with AQUAVERSE FastAPI backend schemas.
 */

export type LanguageCode = 'vi' | 'en';
export type AppMode = 'preview' | 'connected';

export interface AuthUser {
  id: number;
  email: string;
  display_name: string;
  experience_level?: 'beginner' | 'intermediate' | 'experienced';
  goal?: string;
  preferred_species_id?: string;
  is_demo?: boolean;
}

export interface AuthSessionResponse {
  user: AuthUser | null;
  csrf_token?: string | null;
  authenticated?: boolean;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  display_name: string;
}

export interface ProfileData {
  display_name: string;
  experience_level: 'beginner' | 'intermediate' | 'experienced';
  goal: string;
  preferred_species_id?: string;
}

export interface SpeciesRead {
  id: string;
  scientific_name: string;
  common_name_vi: string;
  status: string;
}

export type SpeciesGroupId = 'eel' | 'freshwater_fish' | 'shrimp_prawn';
export type SpeciesSupportLevel =
  | 'operational_pilot'
  | 'catalog_only'
  | 'representation_only';

export interface SpeciesCatalogEntry {
  id: string;
  group_id: SpeciesGroupId;
  lineage_id: string;
  entity_type: 'species' | 'strain_or_hybrid';
  common_name_vi: string;
  common_name_en: string;
  scientific_name: string | null;
  accepted_taxonomy: string;
  local_aliases: string[];
  regional_relevance: string;
  water_environment: string[];
  compatible_culture_systems: string[];
  supported_growth_stages: string[];
  knowledge_coverage: Record<string, boolean>;
  support_level: SpeciesSupportLevel;
  validation_status: string;
  last_reviewed: string;
  source_references: string[];
}

export interface SpeciesCatalogSource {
  title: string;
  url: string | null;
  role: string;
}

export interface CultureSystemRead {
  id: string;
  name_vi: string;
  description: string;
}

export interface FarmCreate {
  name: string;
  region?: string | null;
}

export interface FarmRead {
  id: number;
  name: string;
  region: string | null;
  created_at: string;
}

export type UnitType = 'tank' | 'pond' | 'lined_pond' | 'cage' | 'rice_field' | 'other';
export type WaterEnvironment = 'freshwater' | 'brackish' | 'seasonal_transition' | 'unknown';

export interface RecordUnitCreate {
  name: string;
  unit_type: UnitType;
  culture_system_id?: string;
  water_environment?: WaterEnvironment;
  area_m2?: number | null;
  volume_m3?: number | null;
}

export interface RecordUnitRead {
  id: number;
  farm_id: number;
  name: string;
  unit_type: UnitType;
  culture_system_id: string;
  water_environment: WaterEnvironment;
  is_archived?: boolean;
  area_m2: number | null;
  volume_m3: number | null;
}

export interface UnitInfoPatch {
  name: string;
  unit_type: 'tank' | 'pond' | 'cage';
  culture_system_id: 'mudfree_tank' | 'record_only_generic';
}

export type CycleStatus = 'active' | 'harvesting' | 'completed' | 'archived';

export interface CycleCreate {
  species_id?: string;
  start_date: string;
  planned_end_date?: string | null;
  stocked_count: number;
  stocked_avg_weight_g?: number | null;
}

export interface CycleRead {
  id: number;
  unit_id: number;
  species_id: string;
  start_date: string;
  planned_end_date: string | null;
  stocked_count: number;
  stocked_avg_weight_g: number | null;
  status: CycleStatus;
  version: number;
}

export interface CycleTransition {
  expected_version: number;
}

/* Farm Map Contracts */
export interface GeometryInput {
  x: number;
  y: number;
  width: number;
  height: number;
  shape: 'rectangle' | 'circle';
}

export interface FarmMapUnit extends RecordUnitRead {
  geometry: GeometryInput;
  latest_cycle?: CycleRead | null;
}

export interface LocationInput {
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  source: 'manual' | 'map_pin' | 'device_gps' | 'photo_exif';
}

export interface BackgroundOptions {
  opacity: number;
  scale: number;
  rotation: number;
}

export interface GenerateInput {
  rows: number;
  columns: number;
  prefix: string;
  unit_type: 'tank' | 'pond' | 'cage';
  culture_system_id?: 'mudfree_tank' | 'record_only_generic';
}

export interface ArrangeInput {
  columns: number;
}

export interface FarmMapResponse {
  farm_id: number;
  location: LocationInput | null;
  background: BackgroundOptions;
  has_image: boolean;
  image_url?: string | null;
  units: FarmMapUnit[];
}

export interface FarmCycleOverviewItem {
  unit_id: number;
  unit_name: string;
  unit_type: UnitType;
  culture_system_id: string;
  cycle: CycleRead | null;
  species_name_vi?: string;
}

/* Journal Contracts */
export interface FeedingCreate {
  recorded_on: string;
  feed_name: string;
  amount_kg: number;
  notes?: string | null;
}

export interface FeedingRead extends FeedingCreate {
  id: number;
  cycle_id: number;
}

export interface WaterQualityCreate {
  recorded_on: string;
  temperature_c?: number | null;
  ph?: number | null;
  dissolved_oxygen_mg_l?: number | null;
  ammonia_mg_l?: number | null;
  ammonia_type?: 'TAN' | 'NH3' | null;
  notes?: string | null;
}

export interface WaterQualityRead extends WaterQualityCreate {
  id: number;
  cycle_id: number;
}

export interface GrowthSampleCreate {
  recorded_on: string;
  sample_count: number;
  avg_weight_g: number;
  notes?: string | null;
}

export interface GrowthSampleRead extends GrowthSampleCreate {
  id: number;
  cycle_id: number;
}

export type ExpenseCategory =
  | 'feed'
  | 'seed'
  | 'electricity'
  | 'labor'
  | 'equipment'
  | 'treatment'
  | 'testing'
  | 'other';

export interface ExpenseCreate {
  recorded_on: string;
  category: ExpenseCategory;
  amount_vnd: number;
  notes?: string | null;
}

export interface ExpenseRead extends ExpenseCreate {
  id: number;
  cycle_id: number;
}

export type CareActivityType =
  | 'water_change'
  | 'cleaning'
  | 'grading'
  | 'inspection'
  | 'other';

export interface CareActivityCreate {
  recorded_on: string;
  activity_type: CareActivityType;
  water_replaced_percent?: number | null;
  notes: string;
}

export interface CareActivityRead extends CareActivityCreate {
  id: number;
  cycle_id: number;
}

export interface CycleJournalSummary {
  cycle_id: number;
  feeding_entries: number;
  feed_total_kg: number;
  water_entries: number;
  growth_samples: number;
  care_entries: number;
  expense_entries: number;
  recorded_expenses_vnd: number;
}

export interface WaterSnapshot {
  recorded_on: string;
  temperature_c: number | null;
  ph: number | null;
  dissolved_oxygen_mg_l: number | null;
  ammonia_mg_l: number | null;
  ammonia_type: string | null;
}

export interface GrowthTrend {
  from_date: string;
  to_date: string;
  from_avg_weight_g: number;
  to_avg_weight_g: number;
  days: number;
  observed_change_g_per_animal: number;
  observed_change_g_per_day: number;
  from_sample_count: number;
  to_sample_count: number;
}

export interface DailyFeed {
  date: string;
  amount_kg: number;
}

export interface ObservationInsights {
  model_version: string;
  cycle_id: number;
  species_id: string;
  data_origin: string;
  total_feed_recorded_kg: number;
  feed_entry_count: number;
  distinct_feed_days: number;
  feed_last_14_recorded_days: DailyFeed[];
  expense_recorded_vnd: number;
  expense_breakdown_vnd: Record<string, number>;
  expense_entry_count: number;
  water_entry_count: number;
  latest_water_record: WaterSnapshot | null;
  growth_sample_entries: number;
  latest_sample_avg_weight_g: number | null;
  latest_sample_date: string | null;
  latest_sample_count: number | null;
  growth_trend: GrowthTrend | null;
  apparent_fcr: number | null;
  feed_cost_ledger_vnd: number;
  data_quality_notes: string[];
  interpretation: string;
}

/* AquaDecision & Simulation Contracts */
export interface ScenarioAssumptions {
  starting_avg_weight_g: number;
  harvest_avg_weight_g: number;
  survival_percent: number;
  fcr_assumed: number;
  feed_price_vnd_per_kg: number;
  seed_price_vnd_per_animal: number;
  other_cost_vnd: number;
  quality_cost_vnd?: number;
  selling_price_vnd_per_kg: number;
}

export interface ScenarioResult {
  engine_version: string;
  stocked_count: number;
  expected_surviving_animals: number;
  harvest_biomass_kg: number;
  survivor_biomass_gain_kg: number;
  estimated_feed_kg: number;
  feed_cost_vnd: number;
  seed_cost_vnd: number;
  operating_and_quality_cost_vnd: number;
  total_cost_vnd: number;
  estimated_revenue_vnd: number;
  estimated_balance_vnd: number;
  break_even_price_vnd_per_kg: number | null;
  assumptions_warning: string;
}

export interface SimPreviewIn {
  species_id: string;
  stocked_count: number;
  assumptions: ScenarioAssumptions;
}

export interface ScenarioSave {
  name: string;
  assumptions: ScenarioAssumptions;
}

export interface ScenarioRead {
  id: number;
  cycle_id: number;
  name: string;
  assumptions: ScenarioAssumptions;
  results: ScenarioResult;
  engine_version: string;
  created_at: string;
  duration_days?: number;
  species_id?: string;
}

export interface SensitivityRequest {
  assumptions: ScenarioAssumptions;
  shock_percent?: number;
}

export interface SensitivityPoint {
  parameter: string;
  label_vi: string;
  original_value: number;
  lower_assumption: number;
  upper_assumption: number;
  base_balance_vnd: number;
  lower_balance_vnd: number;
  upper_balance_vnd: number;
  lower_delta_vnd: number;
  upper_delta_vnd: number;
  unit: string;
}

export interface SensitivityResponse {
  model_version: string;
  scenario_engine_version: string;
  shock_percent: number;
  baseline_balance_vnd: number;
  factors: SensitivityPoint[];
  note: string;
}

/* AquaMentor Contracts */
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AskRequest {
  question: string;
  species_id?: string;
  history?: ChatTurn[];
  cycle_id?: number | null;
  scenario_ids?: [number, number] | null;
}

export interface MentorSourceItem {
  id: string;
  title: string;
  author?: string | null;
  organization?: string | null;
  year?: number | string | null;
  url?: string | null;
  species_ids?: string[];
  evidence_status?: string;
  excerpt?: string;
}

export interface MentorStatusResponse {
  mode: 'evidence_only' | 'rag_connected' | 'preview_demo' | 'unavailable';
  provider?: string | null;
  knowledge_ready: boolean;
  source_count: number;
  message_vi?: string;
  message_en?: string;
}

export type MentorBasisType =
  | 'farm_records'
  | 'retrieved_knowledge'
  | 'saved_simulation'
  | 'general_explanation'
  | 'limited_evidence';

export interface MentorReply {
  answer: string;
  basis: MentorBasisType[];
  used_farm_context: boolean;
  context_summary?: string | null;
  sources: MentorSourceItem[];
  limitation_note?: string | null;
  mode?: string;
}

export interface MentorConversation {
  id: number;
  title: string;
  cycle_id: number | null;
  created_at: string;
  updated_at?: string;
}

export interface MentorSavedMessage {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant';
  content: string;
  reply?: MentorReply | null;
  created_at: string;
}

/* Stock Passport & Batches Contracts */
export interface BatchRead {
  id: number;
  cycle_id: number;
  batch_code: string;
  harvest_date: string;
  quantity_kg: number;
  source_kind: 'user_reported' | 'synthetic_demo';
  public_label: string;
  notes: string;
  is_published: boolean;
  public_token: string;
  created_at: string;
}

export interface HarvestCreate {
  recorded_on: string;
  quantity_kg: number;
  notes?: string;
}

export interface PassportTimelineEvent {
  id: string;
  date: string;
  kind: 'stocking' | 'feeding' | 'water' | 'growth' | 'care' | 'expense' | 'harvest';
  title_vi: string;
  title_en: string;
  summary_vi: string;
  summary_en: string;
  details: Record<string, string | number | null>;
}

export interface CyclePassportResponse {
  cycle: CycleRead;
  farm: FarmRead;
  unit: RecordUnitRead;
  species: SpeciesCatalogEntry;
  summary: CycleJournalSummary;
  batches: BatchRead[];
  timeline: PassportTimelineEvent[];
  is_official_certification: false;
  provenance: 'farmer_entered_records' | 'synthetic_demo';
  generated_at: string;
}
