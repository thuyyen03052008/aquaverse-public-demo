import type {
  AuthUser,
  BatchRead,
  CareActivityRead,
  CultureSystemRead,
  CycleRead,
  ExpenseRead,
  FarmMapResponse,
  FarmRead,
  FeedingRead,
  GrowthSampleRead,
  MentorConversation,
  MentorSavedMessage,
  MentorSourceItem,
  ScenarioRead,
  SpeciesCatalogEntry,
  SpeciesCatalogSource,
  WaterQualityRead,
} from '../types/api';
import { calculateScenarioResult } from '../utils/simulationMath';

/**
 * ISOLATED SYNTHETIC DEMO DATASET — PREVIEW MODE ONLY.
 * Never imported or silently used when Connected Mode is active.
 */

export const DEMO_USER: AuthUser = {
  id: 1,
  email: 'demo@aquaverse.local',
  display_name: 'Minh Khang (Demo)',
  experience_level: 'intermediate',
  goal: 'Quản lý trại lươn không bùn và tối ưu chi phí thức ăn',
  preferred_species_id: 'monopterus_albus',
  is_demo: true,
};

export const DEMO_SPECIES_CATALOG: SpeciesCatalogEntry[] = [
  {
    id: 'monopterus_albus',
    group_id: 'eel',
    lineage_id: 'synbranchidae_monopterus',
    entity_type: 'species',
    common_name_vi: 'Lươn đồng',
    common_name_en: 'Asian Swamp Eel',
    scientific_name: 'Monopterus albus',
    accepted_taxonomy: 'Monopterus albus (Zuiew, 1793)',
    local_aliases: ['Lươn vàng', 'Lươn đồng miền Tây'],
    regional_relevance: 'Đồng bằng sông Cửu Long & Đông Nam Bộ',
    water_environment: ['freshwater'],
    compatible_culture_systems: ['mudfree_tank', 'record_only_generic'],
    supported_growth_stages: ['fingerling', 'growout'],
    knowledge_coverage: {
      husbandry: true,
      water_quality: true,
      feeding: true,
      disease_prevention: true,
    },
    support_level: 'operational_pilot',
    validation_status: 'pilot_reviewed',
    last_reviewed: '2026-10-15',
    source_references: ['mard_eel_2022', 'ctu_mudfree_2023'],
  },
  {
    id: 'oreochromis_niloticus',
    group_id: 'freshwater_fish',
    lineage_id: 'cichlidae_oreochromis',
    entity_type: 'species',
    common_name_vi: 'Cá rô phi vằn',
    common_name_en: 'Nile Tilapia',
    scientific_name: 'Oreochromis niloticus',
    accepted_taxonomy: 'Oreochromis niloticus (Linnaeus, 1758)',
    local_aliases: ['Rô phi đơn tính', 'Cá rô phi'],
    regional_relevance: 'Phổ biến toàn quốc (ao đất & lồng bè)',
    water_environment: ['freshwater', 'brackish'],
    compatible_culture_systems: ['record_only_generic'],
    supported_growth_stages: ['fingerling', 'growout'],
    knowledge_coverage: { husbandry: true, water_quality: true, feeding: true },
    support_level: 'catalog_only',
    validation_status: 'catalog_verified',
    last_reviewed: '2026-09-20',
    source_references: ['fao_tilapia_2024'],
  },
  {
    id: 'litopenaeus_vannamei',
    group_id: 'shrimp_prawn',
    lineage_id: 'penaeidae_litopenaeus',
    entity_type: 'species',
    common_name_vi: 'Tôm thẻ chân trắng',
    common_name_en: 'Whiteleg Shrimp',
    scientific_name: 'Penaeus vannamei',
    accepted_taxonomy: 'Penaeus vannamei (Boone, 1931)',
    local_aliases: ['Tôm thẻ', 'Tôm chân trắng'],
    regional_relevance: 'Ven biển Đồng bằng sông Cửu Long & miền Trung',
    water_environment: ['brackish'],
    compatible_culture_systems: ['record_only_generic'],
    supported_growth_stages: ['postlarvae', 'growout'],
    knowledge_coverage: { husbandry: true, water_quality: true },
    support_level: 'catalog_only',
    validation_status: 'catalog_verified',
    last_reviewed: '2026-09-20',
    source_references: ['fao_shrimp_2024'],
  },
  {
    id: 'macrobrachium_rosenbergii',
    group_id: 'shrimp_prawn',
    lineage_id: 'palaemonidae_macrobrachium',
    entity_type: 'species',
    common_name_vi: 'Tôm càng xanh',
    common_name_en: 'Giant Freshwater Prawn',
    scientific_name: 'Macrobrachium rosenbergii',
    accepted_taxonomy: 'Macrobrachium rosenbergii (De Man, 1879)',
    local_aliases: ['Tôm càng xanh toàn đực'],
    regional_relevance: 'Đồng bằng sông Cửu Long (ao & lúa-tôm)',
    water_environment: ['freshwater', 'seasonal_transition'],
    compatible_culture_systems: ['record_only_generic'],
    supported_growth_stages: ['postlarvae', 'growout'],
    knowledge_coverage: { husbandry: true, water_quality: true },
    support_level: 'catalog_only',
    validation_status: 'catalog_verified',
    last_reviewed: '2026-09-20',
    source_references: ['ctu_prawn_2023'],
  },
  {
    id: 'pangasianodon_hypophthalmus',
    group_id: 'freshwater_fish',
    lineage_id: 'pangasiidae_pangasianodon',
    entity_type: 'species',
    common_name_vi: 'Cá tra',
    common_name_en: 'Striped Catfish',
    scientific_name: 'Pangasianodon hypophthalmus',
    accepted_taxonomy: 'Pangasianodon hypophthalmus (Sauvage, 1878)',
    local_aliases: ['Cá tra xuất khẩu'],
    regional_relevance: 'Lưu vực sông Tiền & sông Hậu',
    water_environment: ['freshwater'],
    compatible_culture_systems: ['record_only_generic'],
    supported_growth_stages: ['fingerling', 'growout'],
    knowledge_coverage: { husbandry: true, water_quality: true },
    support_level: 'catalog_only',
    validation_status: 'catalog_verified',
    last_reviewed: '2026-09-20',
    source_references: ['fao_pangasius_2023'],
  },
];

export const DEMO_CATALOG_SOURCES: Record<string, SpeciesCatalogSource> = {
  mard_eel_2022: {
    title: 'Quy trình kỹ thuật nuôi lươn đồng thương phẩm không bùn (Tổng cục Thủy sản / MARD)',
    url: 'https://tongcucthuysan.gov.vn',
    role: 'national_extension_guideline',
  },
  ctu_mudfree_2023: {
    title: 'Quản lý môi trường nước và thức ăn trong mô hình nuôi lươn không bùn — Khoa Thủy sản, ĐH Cần Thơ',
    url: 'https://caf.ctu.edu.vn',
    role: 'academic_reference',
  },
  fao_tilapia_2024: {
    title: 'FAO Cultured Aquatic Species Information Programme — Oreochromis niloticus',
    url: 'https://www.fao.org/fishery/en/culturedspecies/oreochromis_niloticus/en',
    role: 'international_reference',
  },
  fao_shrimp_2024: {
    title: 'FAO Cultured Aquatic Species Information Programme — Penaeus vannamei',
    url: 'https://www.fao.org/fishery/en/culturedspecies/litopenaeus_vannamei/en',
    role: 'international_reference',
  },
  ctu_prawn_2023: {
    title: 'Kỹ thuật nuôi tôm càng xanh trong ao và ruộng lúa — ĐH Cần Thơ',
    url: 'https://caf.ctu.edu.vn',
    role: 'academic_reference',
  },
  fao_pangasius_2023: {
    title: 'FAO Cultured Aquatic Species — Pangasianodon hypophthalmus',
    url: 'https://www.fao.org/fishery/en/culturedspecies/pangasius_hypophthalmus/en',
    role: 'international_reference',
  },
};

export const DEMO_CULTURE_SYSTEMS: CultureSystemRead[] = [
  {
    id: 'mudfree_tank',
    name_vi: 'Bể nuôi không bùn (có giá thể)',
    description:
      'Bể xi măng hoặc bạt lót có dây nylon làm giá thể, thay nước định kỳ hằng ngày, thuận tiện theo dõi thức ăn và phân cỡ.',
  },
  {
    id: 'record_only_generic',
    name_vi: 'Đơn vị ghi chép tiêu chuẩn',
    description:
      'Ao đất, ao lót bạt, bể hoặc lồng bè dùng để ghi nhận nhật ký sản xuất, chi phí và môi trường nước.',
  },
];

export const DEMO_MENTOR_SOURCES: MentorSourceItem[] = [
  {
    id: 'src-mard-eel',
    title: 'Hướng dẫn kỹ thuật nuôi lươn đồng không bùn đạt năng suất cao',
    author: 'Trung tâm Khuyến nông Quốc gia',
    organization: 'Bộ Nông nghiệp & PTNT Việt Nam',
    year: 2022,
    url: 'https://khuyennongvn.gov.vn',
    species_ids: ['monopterus_albus'],
    evidence_status: 'verified_guideline',
    excerpt:
      'Thay nước 100% mỗi ngày sau khi cho ăn 1–2 giờ; duy trì nhiệt độ 25–30°C, pH 6,5–7,5; phân cỡ lươn định kỳ mỗi 30–45 ngày để hạn chế cạnh tranh thức ăn.',
  },
  {
    id: 'src-ctu-water',
    title: 'Quản lý chất lượng nước ao và bể nuôi thủy sản nước ngọt',
    author: 'Khoa Thủy sản',
    organization: 'Trường Đại học Cần Thơ',
    year: 2023,
    url: 'https://caf.ctu.edu.vn',
    species_ids: ['monopterus_albus', 'oreochromis_niloticus', 'pangasianodon_hypophthalmus'],
    evidence_status: 'academic_reference',
    excerpt:
      'Cần theo dõi song song nhiệt độ, pH, oxy hòa tan (DO) và NH3/TAN. Khi vật nuôi giảm ăn, ưu tiên kiểm tra biến động nhiệt độ, tồn dư thức ăn và khí độc trước khi điều chỉnh khẩu phần.',
  },
  {
    id: 'src-fao-fcr',
    title: 'Aquaculture Feed Management & Economic Sensitivity Principles',
    author: 'FAO Fisheries and Aquaculture Division',
    organization: 'Food and Agriculture Organization (FAO)',
    year: 2024,
    url: 'https://www.fao.org/fishery',
    species_ids: ['monopterus_albus', 'oreochromis_niloticus', 'litopenaeus_vannamei'],
    evidence_status: 'international_reference',
    excerpt:
      'Chi phí thức ăn thường chiếm 50–65% tổng chi phí vận hành; thay đổi nhỏ ở hệ số FCR hoặc giá thức ăn tạo tác động trực tiếp đến giá hòa vốn.',
  },
];

export interface DemoStoreState {
  farms: FarmRead[];
  mapsByFarm: Record<number, FarmMapResponse>;
  cyclesByUnit: Record<number, CycleRead[]>;
  feedingsByCycle: Record<number, FeedingRead[]>;
  watersByCycle: Record<number, WaterQualityRead[]>;
  growthsByCycle: Record<number, GrowthSampleRead[]>;
  expensesByCycle: Record<number, ExpenseRead[]>;
  caresByCycle: Record<number, CareActivityRead[]>;
  scenariosByCycle: Record<number, ScenarioRead[]>;
  batchesByCycle: Record<number, BatchRead[]>;
  conversations: MentorConversation[];
  messagesByConversation: Record<number, MentorSavedMessage[]>;
  nextIds: {
    farm: number;
    unit: number;
    cycle: number;
    record: number;
    scenario: number;
    batch: number;
    conversation: number;
    message: number;
  };
}

export function createInitialDemoState(): DemoStoreState {
  const farm1: FarmRead = {
    id: 1,
    name: 'Trang trại Long An',
    region: 'Cần Đước, Long An',
    created_at: '2026-08-12T08:00:00Z',
  };

  const cycleA01: CycleRead = {
    id: 101,
    unit_id: 11,
    species_id: 'monopterus_albus',
    start_date: '2026-10-05',
    planned_end_date: '2027-02-05',
    stocked_count: 850,
    stocked_avg_weight_g: 12,
    status: 'active',
    version: 1,
  };

  const cycleA05: CycleRead = {
    id: 102,
    unit_id: 15,
    species_id: 'monopterus_albus',
    start_date: '2026-10-18',
    planned_end_date: '2027-02-18',
    stocked_count: 1000,
    stocked_avg_weight_g: 15,
    status: 'active',
    version: 2,
  };

  const cycleP01: CycleRead = {
    id: 103,
    unit_id: 16,
    species_id: 'oreochromis_niloticus',
    start_date: '2026-09-20',
    planned_end_date: '2027-01-25',
    stocked_count: 3500,
    stocked_avg_weight_g: 22,
    status: 'active',
    version: 1,
  };

  const cycleP02: CycleRead = {
    id: 104,
    unit_id: 17,
    species_id: 'litopenaeus_vannamei',
    start_date: '2026-10-25',
    planned_end_date: '2027-01-25',
    stocked_count: 18000,
    stocked_avg_weight_g: 0.8,
    status: 'active',
    version: 1,
  };

  const cycleC01: CycleRead = {
    id: 105,
    unit_id: 18,
    species_id: 'pangasianodon_hypophthalmus',
    start_date: '2026-09-01',
    planned_end_date: '2027-03-01',
    stocked_count: 2400,
    stocked_avg_weight_g: 35,
    status: 'active',
    version: 1,
  };

  const mapFarm1: FarmMapResponse = {
    farm_id: 1,
    location: {
      latitude: 10.5256,
      longitude: 106.5978,
      accuracy_m: 14,
      source: 'map_pin',
    },
    background: {
      opacity: 0.35,
      scale: 1,
      rotation: 0,
    },
    has_image: false,
    image_url: null,
    units: [
      {
        id: 11,
        farm_id: 1,
        name: 'A01',
        unit_type: 'tank',
        culture_system_id: 'mudfree_tank',
        water_environment: 'freshwater',
        area_m2: 12,
        volume_m3: 8.4,
        geometry: { x: 74, y: 82, width: 132, height: 92, shape: 'rectangle' },
        latest_cycle: cycleA01,
      },
      {
        id: 12,
        farm_id: 1,
        name: 'A02',
        unit_type: 'tank',
        culture_system_id: 'mudfree_tank',
        water_environment: 'freshwater',
        area_m2: 12,
        volume_m3: 8.4,
        geometry: { x: 234, y: 82, width: 132, height: 92, shape: 'rectangle' },
        latest_cycle: null,
      },
      {
        id: 13,
        farm_id: 1,
        name: 'A03',
        unit_type: 'tank',
        culture_system_id: 'mudfree_tank',
        water_environment: 'freshwater',
        area_m2: 12,
        volume_m3: 8.4,
        geometry: { x: 394, y: 82, width: 132, height: 92, shape: 'rectangle' },
        latest_cycle: null,
      },
      {
        id: 14,
        farm_id: 1,
        name: 'A04',
        unit_type: 'tank',
        culture_system_id: 'mudfree_tank',
        water_environment: 'freshwater',
        area_m2: 12,
        volume_m3: 8.4,
        geometry: { x: 554, y: 82, width: 132, height: 92, shape: 'rectangle' },
        latest_cycle: null,
      },
      {
        id: 15,
        farm_id: 1,
        name: 'A05',
        unit_type: 'tank',
        culture_system_id: 'mudfree_tank',
        water_environment: 'freshwater',
        area_m2: 15,
        volume_m3: 10.5,
        geometry: { x: 714, y: 82, width: 140, height: 92, shape: 'rectangle' },
        latest_cycle: cycleA05,
      },
      {
        id: 16,
        farm_id: 1,
        name: 'P01',
        unit_type: 'pond',
        culture_system_id: 'record_only_generic',
        water_environment: 'freshwater',
        area_m2: 420,
        volume_m3: 580,
        geometry: { x: 90, y: 244, width: 220, height: 132, shape: 'rectangle' },
        latest_cycle: cycleP01,
      },
      {
        id: 17,
        farm_id: 1,
        name: 'P02',
        unit_type: 'lined_pond',
        culture_system_id: 'record_only_generic',
        water_environment: 'brackish',
        area_m2: 360,
        volume_m3: 480,
        geometry: { x: 356, y: 244, width: 220, height: 132, shape: 'rectangle' },
        latest_cycle: cycleP02,
      },
      {
        id: 18,
        farm_id: 1,
        name: 'C01',
        unit_type: 'cage',
        culture_system_id: 'record_only_generic',
        water_environment: 'freshwater',
        area_m2: 64,
        volume_m3: 128,
        geometry: { x: 648, y: 246, width: 136, height: 126, shape: 'circle' },
        latest_cycle: cycleC01,
      },
    ],
  };

  const scenario90Assumptions = {
    starting_avg_weight_g: 15,
    harvest_avg_weight_g: 220,
    survival_percent: 86,
    fcr_assumed: 1.45,
    feed_price_vnd_per_kg: 38000,
    seed_price_vnd_per_animal: 4500,
    other_cost_vnd: 3200000,
    quality_cost_vnd: 600000,
    selling_price_vnd_per_kg: 145000,
  };

  const scenario120Assumptions = {
    starting_avg_weight_g: 15,
    harvest_avg_weight_g: 280,
    survival_percent: 84,
    fcr_assumed: 1.55,
    feed_price_vnd_per_kg: 38000,
    seed_price_vnd_per_animal: 4500,
    other_cost_vnd: 4400000,
    quality_cost_vnd: 900000,
    selling_price_vnd_per_kg: 158000,
  };

  return {
    farms: [farm1],
    mapsByFarm: {
      1: mapFarm1,
    },
    cyclesByUnit: {
      11: [cycleA01],
      12: [],
      13: [],
      14: [],
      15: [cycleA05],
      16: [cycleP01],
      17: [cycleP02],
      18: [cycleC01],
    },
    feedingsByCycle: {
      101: [
        {
          id: 501,
          cycle_id: 101,
          recorded_on: '2026-12-03',
          feed_name: 'Cám nổi 42% đạm (cỡ 2mm)',
          amount_kg: 1.2,
          notes: 'Lươn ăn mạnh vào buổi chiều mát.',
        },
      ],
      102: [
        {
          id: 502,
          cycle_id: 102,
          recorded_on: '2026-11-28',
          feed_name: 'Cám nổi 42% đạm (cỡ 2mm)',
          amount_kg: 1.4,
          notes: 'Bắt mồi đồng đều sau khi thay nước sáng.',
        },
        {
          id: 503,
          cycle_id: 102,
          recorded_on: '2026-12-01',
          feed_name: 'Cám nổi 42% đạm (cỡ 2mm)',
          amount_kg: 1.6,
          notes: 'Trộn men tiêu hóa buổi sáng.',
        },
        {
          id: 504,
          cycle_id: 102,
          recorded_on: '2026-12-04',
          feed_name: 'Cám nổi 42% đạm (cỡ 3mm)',
          amount_kg: 1.8,
          notes: 'Chuyển dần sang cỡ viên 3mm.',
        },
      ],
      103: [
        {
          id: 505,
          cycle_id: 103,
          recorded_on: '2026-12-04',
          feed_name: 'Thức ăn cá rô phi 30% đạm',
          amount_kg: 11.5,
          notes: 'Chia 2 cữ sáng chiều.',
        },
      ],
    },
    watersByCycle: {
      102: [
        {
          id: 601,
          cycle_id: 102,
          recorded_on: '2026-11-29',
          temperature_c: 27.6,
          ph: 7.1,
          dissolved_oxygen_mg_l: 5.4,
          ammonia_mg_l: 0.04,
          ammonia_type: 'NH3',
          notes: 'Nước trong sau khi thay 100% lúc 17h.',
        },
        {
          id: 602,
          cycle_id: 102,
          recorded_on: '2026-12-04',
          temperature_c: 28.1,
          ph: 7.0,
          dissolved_oxygen_mg_l: 5.2,
          ammonia_mg_l: 0.03,
          ammonia_type: 'NH3',
          notes: 'Đo buổi sáng trước cữ ăn đầu tiên.',
        },
      ],
      103: [
        {
          id: 603,
          cycle_id: 103,
          recorded_on: '2026-12-03',
          temperature_c: 29.2,
          ph: 7.6,
          dissolved_oxygen_mg_l: 5.8,
          ammonia_mg_l: 0.08,
          ammonia_type: 'TAN',
          notes: 'Chạy quạt nước 4 giờ ban đêm.',
        },
      ],
    },
    growthsByCycle: {
      102: [
        {
          id: 701,
          cycle_id: 102,
          recorded_on: '2026-11-05',
          sample_count: 30,
          avg_weight_g: 34,
          notes: 'Cân mẫu sau 18 ngày thả giống.',
        },
        {
          id: 702,
          cycle_id: 102,
          recorded_on: '2026-11-20',
          sample_count: 35,
          avg_weight_g: 62,
          notes: 'Phát triển khá đều, ít phân đàn.',
        },
        {
          id: 703,
          cycle_id: 102,
          recorded_on: '2026-12-03',
          sample_count: 40,
          avg_weight_g: 96,
          notes: 'Cân mẫu ngẫu nhiên 40 con ở góc giá thể.',
        },
      ],
    },
    expensesByCycle: {
      102: [
        {
          id: 801,
          cycle_id: 102,
          recorded_on: '2026-10-18',
          category: 'seed',
          amount_vnd: 4500000,
          notes: '1.000 con giống lươn nhân tạo cỡ 15g.',
        },
        {
          id: 802,
          cycle_id: 102,
          recorded_on: '2026-11-12',
          category: 'feed',
          amount_vnd: 2280000,
          notes: '60 kg thức ăn viên 42% đạm.',
        },
        {
          id: 803,
          cycle_id: 102,
          recorded_on: '2026-12-01',
          category: 'electricity',
          amount_vnd: 640000,
          notes: 'Điện bơm cấp và thoát nước tháng 11.',
        },
      ],
    },
    caresByCycle: {
      102: [
        {
          id: 901,
          cycle_id: 102,
          recorded_on: '2026-11-22',
          activity_type: 'grading',
          water_replaced_percent: 100,
          notes: 'Phân cỡ nhẹ nhóm lươn vượt đàn, rửa sạch chùm dây giá thể.',
        },
        {
          id: 902,
          cycle_id: 102,
          recorded_on: '2026-12-03',
          activity_type: 'water_change',
          water_replaced_percent: 100,
          notes: 'Thay nước hoàn toàn sau cữ ăn chiều 90 phút.',
        },
      ],
    },
    scenariosByCycle: {
      102: [
        {
          id: 201,
          cycle_id: 102,
          name: 'Kịch bản A — 90 ngày (Cỡ 220g)',
          assumptions: scenario90Assumptions,
          results: calculateScenarioResult(1000, scenario90Assumptions),
          engine_version: 'preview_scenario_finance_v1',
          created_at: '2026-12-01T10:20:00Z',
          duration_days: 90,
          species_id: 'monopterus_albus',
        },
        {
          id: 202,
          cycle_id: 102,
          name: 'Kịch bản B — 120 ngày (Cỡ 280g)',
          assumptions: scenario120Assumptions,
          results: calculateScenarioResult(1000, scenario120Assumptions),
          engine_version: 'preview_scenario_finance_v1',
          created_at: '2026-12-02T14:45:00Z',
          duration_days: 120,
          species_id: 'monopterus_albus',
        },
      ],
    },
    batchesByCycle: {
      102: [
        {
          id: 301,
          cycle_id: 102,
          batch_code: 'LA-A05-2026-C02',
          harvest_date: '2026-12-04',
          quantity_kg: 24.5,
          source_kind: 'synthetic_demo',
          public_label: 'Lô thu tỉa đợt 1 — Bể A05',
          notes: 'Thu tỉa nhóm lươn đạt cỡ thương phẩm sớm (dữ liệu minh họa).',
          is_published: false,
          public_token: 'demo-token-a05-c02',
          created_at: '2026-12-04T09:15:00Z',
        },
      ],
    },
    conversations: [
      {
        id: 401,
        title: 'Theo dõi Bể A05 — Vụ 02',
        cycle_id: 102,
        created_at: '2026-12-04T08:30:00Z',
      },
    ],
    messagesByConversation: {
      401: [
        {
          id: 4001,
          conversation_id: 401,
          role: 'assistant',
          content:
            'Chào bạn! Mình là AquaMentor (Chế độ xem trước). Bạn có thể hỏi về nhật ký cho ăn, các thông số nước của bể đang chọn, so sánh kịch bản nuôi thử hoặc kỹ thuật nuôi lươn không bùn.',
          reply: {
            answer:
              'Chào bạn! Mình là AquaMentor (Chế độ xem trước). Bạn có thể hỏi về nhật ký cho ăn, các thông số nước của bể đang chọn, so sánh kịch bản nuôi thử hoặc kỹ thuật nuôi lươn không bùn.',
            basis: ['general_explanation'],
            used_farm_context: false,
            sources: [],
          },
          created_at: '2026-12-04T08:30:00Z',
        },
      ],
    },
    nextIds: {
      farm: 2,
      unit: 19,
      cycle: 106,
      record: 1000,
      scenario: 203,
      batch: 302,
      conversation: 402,
      message: 4002,
    },
  };
}
