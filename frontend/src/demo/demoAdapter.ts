import type {
  AskRequest,
  BackgroundOptions,
  BatchRead,
  CareActivityCreate,
  CareActivityRead,
  CultureSystemRead,
  CycleCreate,
  CycleJournalSummary,
  CyclePassportResponse,
  CycleRead,
  ExpenseCreate,
  ExpenseRead,
  FarmCreate,
  FarmMapResponse,
  FarmMapUnit,
  FarmRead,
  FeedingCreate,
  FeedingRead,
  GenerateInput,
  GeometryInput,
  GrowthSampleCreate,
  GrowthSampleRead,
  HarvestCreate,
  LanguageCode,
  LocationInput,
  MentorConversation,
  MentorReply,
  MentorSavedMessage,
  MentorSourceItem,
  MentorStatusResponse,
  PassportTimelineEvent,
  RecordUnitCreate,
  ScenarioAssumptions,
  ScenarioRead,
  ScenarioResult,
  ScenarioSave,
  SensitivityResponse,
  SimPreviewIn,
  SpeciesCatalogEntry,
  SpeciesCatalogSource,
  UnitInfoPatch,
  WaterQualityCreate,
  WaterQualityRead,
} from '../types/api';
import { arrangeUnitsInGrid, clampGeometry, generateGridPositions } from '../utils/farmLayout';
import { calculateScenarioResult, computeSensitivityShocks } from '../utils/simulationMath';
import {
  createInitialDemoState,
  DEMO_CATALOG_SOURCES,
  DEMO_CULTURE_SYSTEMS,
  DEMO_MENTOR_SOURCES,
  DEMO_SPECIES_CATALOG,
  DEMO_USER,
  type DemoStoreState,
} from './demoData';

const SESSION_KEY = 'aquaverse_preview_demo_state_v1';

function loadState(): DemoStoreState {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        return JSON.parse(raw) as DemoStoreState;
      }
    } catch {
      // Ignore storage read issues
    }
  }
  return createInitialDemoState();
}

function saveState(state: DemoStoreState): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }
}

export class DemoPreviewAdapter {
  private state: DemoStoreState;

  constructor(initialState?: DemoStoreState) {
    this.state = initialState ?? loadState();
  }

  private persist(): void {
    saveState(this.state);
  }

  public reset(): void {
    this.state = createInitialDemoState();
    this.persist();
  }

  public getUser() {
    return DEMO_USER;
  }

  public listSpeciesCatalog(): SpeciesCatalogEntry[] {
    return DEMO_SPECIES_CATALOG;
  }

  public listCatalogSources(): Record<string, SpeciesCatalogSource> {
    return DEMO_CATALOG_SOURCES;
  }

  public listCultureSystems(): CultureSystemRead[] {
    return DEMO_CULTURE_SYSTEMS;
  }

  public listFarms(): FarmRead[] {
    return [...this.state.farms];
  }

  public createFarm(payload: FarmCreate): FarmRead {
    const id = this.state.nextIds.farm++;
    const farm: FarmRead = {
      id,
      name: payload.name.trim(),
      region: payload.region?.trim() || null,
      created_at: new Date().toISOString(),
    };
    this.state.farms.push(farm);
    this.state.mapsByFarm[id] = {
      farm_id: id,
      location: null,
      background: { opacity: 0.4, scale: 1, rotation: 0 },
      has_image: false,
      image_url: null,
      units: [],
    };
    this.persist();
    return farm;
  }

  public getFarmMap(farmId: number): FarmMapResponse {
    const map = this.state.mapsByFarm[farmId];
    if (!map) {
      return {
        farm_id: farmId,
        location: null,
        background: { opacity: 0.4, scale: 1, rotation: 0 },
        has_image: false,
        image_url: null,
        units: [],
      };
    }
    const hydratedUnits = map.units.map((u) => {
      const cycles = this.state.cyclesByUnit[u.id] ?? [];
      return {
        ...u,
        latest_cycle: cycles.length > 0 ? cycles[cycles.length - 1] : null,
      };
    });
    return { ...map, units: hydratedUnits };
  }

  public generateUnits(farmId: number, payload: GenerateInput): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    const existingCount = map.units.length;
    const positions = generateGridPositions(
      payload.rows,
      payload.columns,
      payload.prefix,
      payload.unit_type,
      1
    );

    const newUnits: FarmMapUnit[] = positions.map((pos) => {
      const id = this.state.nextIds.unit++;
      this.state.cyclesByUnit[id] = [];
      return {
        id,
        farm_id: farmId,
        name: pos.name,
        unit_type: payload.unit_type,
        culture_system_id: payload.culture_system_id ?? 'record_only_generic',
        water_environment: 'freshwater',
        area_m2: payload.unit_type === 'pond' ? 300 : 12,
        volume_m3: payload.unit_type === 'pond' ? 420 : 8.4,
        geometry: {
          ...pos.geometry,
          y: pos.geometry.y + (existingCount > 0 ? 390 : 0),
        },
        latest_cycle: null,
      };
    });

    this.state.mapsByFarm[farmId] = {
      ...map,
      units: [...map.units, ...newUnits],
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public addUnit(farmId: number, payload: RecordUnitCreate): FarmMapUnit {
    const map = this.getFarmMap(farmId);
    const id = this.state.nextIds.unit++;
    const idx = map.units.length;
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    const unit: FarmMapUnit = {
      id,
      farm_id: farmId,
      name: payload.name.trim(),
      unit_type: payload.unit_type,
      culture_system_id: payload.culture_system_id ?? 'record_only_generic',
      water_environment: payload.water_environment ?? 'freshwater',
      area_m2: payload.area_m2 ?? 12,
      volume_m3: payload.volume_m3 ?? 8.4,
      geometry: {
        x: 74 + col * 164,
        y: 82 + row * 124,
        width: payload.unit_type === 'pond' ? 176 : 136,
        height: payload.unit_type === 'pond' ? 116 : 92,
        shape: payload.unit_type === 'cage' ? 'circle' : 'rectangle',
      },
      latest_cycle: null,
    };
    this.state.cyclesByUnit[id] = [];
    this.state.mapsByFarm[farmId] = {
      ...map,
      units: [...map.units, unit],
    };
    this.persist();
    return unit;
  }

  public arrangeUnits(farmId: number, columns: number): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    this.state.mapsByFarm[farmId] = {
      ...map,
      units: arrangeUnitsInGrid(map.units, columns),
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public saveUnitGeometry(
    farmId: number,
    unitId: number,
    geometry: GeometryInput
  ): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    const clamped = clampGeometry(geometry);
    this.state.mapsByFarm[farmId] = {
      ...map,
      units: map.units.map((u) => (u.id === unitId ? { ...u, geometry: clamped } : u)),
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public editUnitInfo(
    farmId: number,
    unitId: number,
    patch: UnitInfoPatch
  ): FarmMapUnit | null {
    const map = this.getFarmMap(farmId);
    let updated: FarmMapUnit | null = null;
    this.state.mapsByFarm[farmId] = {
      ...map,
      units: map.units.map((u) => {
        if (u.id !== unitId) return u;
        const hasCycles = (this.state.cyclesByUnit[unitId]?.length ?? 0) > 0;
        updated = {
          ...u,
          name: patch.name.trim(),
          unit_type: patch.unit_type,
          culture_system_id: hasCycles ? u.culture_system_id : patch.culture_system_id,
        };
        return updated;
      }),
    };
    this.persist();
    return updated;
  }

  public deleteEmptyUnit(farmId: number, unitId: number): { deleted: boolean; reason?: string } {
    const cycles = this.state.cyclesByUnit[unitId] ?? [];
    if (cycles.length > 0) {
      return { deleted: false, reason: 'has_cycles' };
    }
    const map = this.getFarmMap(farmId);
    this.state.mapsByFarm[farmId] = {
      ...map,
      units: map.units.filter((u) => u.id !== unitId),
    };
    delete this.state.cyclesByUnit[unitId];
    this.persist();
    return { deleted: true };
  }

  public setFarmLocation(farmId: number, location: LocationInput): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    this.state.mapsByFarm[farmId] = {
      ...map,
      location,
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public setBackgroundOptions(farmId: number, background: BackgroundOptions): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    this.state.mapsByFarm[farmId] = {
      ...map,
      background,
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public setFarmImageDataUrl(farmId: number, dataUrl: string | null): FarmMapResponse {
    const map = this.getFarmMap(farmId);
    this.state.mapsByFarm[farmId] = {
      ...map,
      has_image: Boolean(dataUrl),
      image_url: dataUrl,
    };
    this.persist();
    return this.getFarmMap(farmId);
  }

  public listCycles(unitId: number): CycleRead[] {
    return [...(this.state.cyclesByUnit[unitId] ?? [])];
  }

  public createCycle(unitId: number, payload: CycleCreate): CycleRead {
    const id = this.state.nextIds.cycle++;
    const cycle: CycleRead = {
      id,
      unit_id: unitId,
      species_id: payload.species_id ?? 'monopterus_albus',
      start_date: payload.start_date,
      planned_end_date: payload.planned_end_date ?? null,
      stocked_count: payload.stocked_count,
      stocked_avg_weight_g: payload.stocked_avg_weight_g ?? null,
      status: 'active',
      version: 1,
    };
    this.state.cyclesByUnit[unitId] = [...(this.state.cyclesByUnit[unitId] ?? []), cycle];
    this.state.feedingsByCycle[id] = [];
    this.state.watersByCycle[id] = [];
    this.state.growthsByCycle[id] = [];
    this.state.expensesByCycle[id] = [];
    this.state.caresByCycle[id] = [];
    this.state.scenariosByCycle[id] = [];
    this.state.batchesByCycle[id] = [];
    this.persist();
    return cycle;
  }

  public listFeedings(cycleId: number): FeedingRead[] {
    return [...(this.state.feedingsByCycle[cycleId] ?? [])];
  }

  public addFeeding(cycleId: number, payload: FeedingCreate): FeedingRead {
    const item: FeedingRead = {
      ...payload,
      id: this.state.nextIds.record++,
      cycle_id: cycleId,
    };
    this.state.feedingsByCycle[cycleId] = [
      ...(this.state.feedingsByCycle[cycleId] ?? []),
      item,
    ];
    this.persist();
    return item;
  }

  public listWaters(cycleId: number): WaterQualityRead[] {
    return [...(this.state.watersByCycle[cycleId] ?? [])];
  }

  public addWater(cycleId: number, payload: WaterQualityCreate): WaterQualityRead {
    const item: WaterQualityRead = {
      ...payload,
      id: this.state.nextIds.record++,
      cycle_id: cycleId,
    };
    this.state.watersByCycle[cycleId] = [
      ...(this.state.watersByCycle[cycleId] ?? []),
      item,
    ];
    this.persist();
    return item;
  }

  public listGrowths(cycleId: number): GrowthSampleRead[] {
    return [...(this.state.growthsByCycle[cycleId] ?? [])];
  }

  public addGrowth(cycleId: number, payload: GrowthSampleCreate): GrowthSampleRead {
    const item: GrowthSampleRead = {
      ...payload,
      id: this.state.nextIds.record++,
      cycle_id: cycleId,
    };
    this.state.growthsByCycle[cycleId] = [
      ...(this.state.growthsByCycle[cycleId] ?? []),
      item,
    ];
    this.persist();
    return item;
  }

  public listExpenses(cycleId: number): ExpenseRead[] {
    return [...(this.state.expensesByCycle[cycleId] ?? [])];
  }

  public addExpense(cycleId: number, payload: ExpenseCreate): ExpenseRead {
    const item: ExpenseRead = {
      ...payload,
      id: this.state.nextIds.record++,
      cycle_id: cycleId,
    };
    this.state.expensesByCycle[cycleId] = [
      ...(this.state.expensesByCycle[cycleId] ?? []),
      item,
    ];
    this.persist();
    return item;
  }

  public listCares(cycleId: number): CareActivityRead[] {
    return [...(this.state.caresByCycle[cycleId] ?? [])];
  }

  public addCare(cycleId: number, payload: CareActivityCreate): CareActivityRead {
    const item: CareActivityRead = {
      ...payload,
      id: this.state.nextIds.record++,
      cycle_id: cycleId,
    };
    this.state.caresByCycle[cycleId] = [
      ...(this.state.caresByCycle[cycleId] ?? []),
      item,
    ];
    this.persist();
    return item;
  }

  public getCycleSummary(cycleId: number): CycleJournalSummary {
    const feedings = this.listFeedings(cycleId);
    const waters = this.listWaters(cycleId);
    const growths = this.listGrowths(cycleId);
    const cares = this.listCares(cycleId);
    const expenses = this.listExpenses(cycleId);

    return {
      cycle_id: cycleId,
      feeding_entries: feedings.length,
      feed_total_kg: Number(
        feedings.reduce((acc, f) => acc + f.amount_kg, 0).toFixed(2)
      ),
      water_entries: waters.length,
      growth_samples: growths.length,
      care_entries: cares.length,
      expense_entries: expenses.length,
      recorded_expenses_vnd: expenses.reduce((acc, e) => acc + e.amount_vnd, 0),
    };
  }

  /* Simulation */
  public previewSimulation(payload: SimPreviewIn): ScenarioResult {
    return calculateScenarioResult(payload.stocked_count, payload.assumptions);
  }

  public previewCycleDecision(
    cycleId: number,
    assumptions: ScenarioAssumptions
  ): ScenarioResult {
    const cycle = this.findCycleById(cycleId);
    const stocked = cycle?.stocked_count ?? 1000;
    return calculateScenarioResult(stocked, assumptions);
  }

  public getSensitivity(
    cycleId: number | null,
    stockedCount: number,
    assumptions: ScenarioAssumptions,
    shockPercent = 10
  ): SensitivityResponse {
    const cycle = cycleId ? this.findCycleById(cycleId) : null;
    return computeSensitivityShocks(
      cycle?.stocked_count ?? stockedCount,
      assumptions,
      shockPercent
    );
  }

  public listScenarios(cycleId: number): ScenarioRead[] {
    return [...(this.state.scenariosByCycle[cycleId] ?? [])];
  }

  public saveScenario(
    cycleId: number,
    payload: ScenarioSave,
    extra?: { durationDays?: number; speciesId?: string; stockedCount?: number }
  ): ScenarioRead {
    const cycle = this.findCycleById(cycleId);
    const stocked = extra?.stockedCount ?? cycle?.stocked_count ?? 1000;
    const scenario: ScenarioRead = {
      id: this.state.nextIds.scenario++,
      cycle_id: cycleId,
      name: payload.name.trim(),
      assumptions: { ...payload.assumptions },
      results: calculateScenarioResult(stocked, payload.assumptions),
      engine_version: 'preview_scenario_finance_v1',
      created_at: new Date().toISOString(),
      duration_days: extra?.durationDays ?? 90,
      species_id: extra?.speciesId ?? cycle?.species_id ?? 'monopterus_albus',
    };
    this.state.scenariosByCycle[cycleId] = [
      ...(this.state.scenariosByCycle[cycleId] ?? []),
      scenario,
    ];
    this.persist();
    return scenario;
  }

  /* AquaMentor */
  public getMentorStatus(): MentorStatusResponse {
    return {
      mode: 'preview_demo',
      provider: 'AQUAVERSE Preview Knowledge Demo',
      knowledge_ready: true,
      source_count: DEMO_MENTOR_SOURCES.length,
    };
  }

  public getMentorSources(): MentorSourceItem[] {
    return DEMO_MENTOR_SOURCES;
  }

  public listConversations(): MentorConversation[] {
    return [...this.state.conversations];
  }

  public createConversation(title: string, cycleId: number | null): MentorConversation {
    const conv: MentorConversation = {
      id: this.state.nextIds.conversation++,
      title: title.trim(),
      cycle_id: cycleId,
      created_at: new Date().toISOString(),
    };
    this.state.conversations = [conv, ...this.state.conversations];
    this.state.messagesByConversation[conv.id] = [];
    this.persist();
    return conv;
  }

  public listMessages(conversationId: number): MentorSavedMessage[] {
    return [...(this.state.messagesByConversation[conversationId] ?? [])];
  }

  public saveMessage(
    conversationId: number,
    role: 'user' | 'assistant',
    content: string,
    reply?: MentorReply | null
  ): MentorSavedMessage {
    const msg: MentorSavedMessage = {
      id: this.state.nextIds.message++,
      conversation_id: conversationId,
      role,
      content,
      reply: reply ?? null,
      created_at: new Date().toISOString(),
    };
    this.state.messagesByConversation[conversationId] = [
      ...(this.state.messagesByConversation[conversationId] ?? []),
      msg,
    ];
    this.persist();
    return msg;
  }

  public deleteConversation(conversationId: number): void {
    this.state.conversations = this.state.conversations.filter(
      (c) => c.id !== conversationId
    );
    delete this.state.messagesByConversation[conversationId];
    this.persist();
  }

  public askMentor(req: AskRequest, lang: LanguageCode): MentorReply {
    const q = req.question.toLowerCase();
    const cycle = req.cycle_id ? this.findCycleById(req.cycle_id) : null;
    const unit = cycle ? this.findUnitById(cycle.unit_id) : null;

    if (
      cycle &&
      (q.includes('thức ăn') ||
        q.includes('ăn bao nhiêu') ||
        q.includes('feed') ||
        q.includes('tuần') ||
        q.includes('week'))
    ) {
      const feedings = this.listFeedings(cycle.id);
      const totalKg = feedings.reduce((s, f) => s + f.amount_kg, 0);
      const latest = feedings[feedings.length - 1];
      const answer =
        lang === 'vi'
          ? `Theo nhật ký chế độ xem trước của ${unit?.name ?? `Vụ #${cycle.id}`}, đã có ${feedings.length} lần ghi thức ăn với tổng khối lượng ${totalKg.toFixed(1)} kg.${
              latest
                ? ` Lần gần nhất ngày ${latest.recorded_on}: ${latest.amount_kg} kg (${latest.feed_name}).`
                : ''
            } Lưu ý: đây là dữ liệu minh họa tổng hợp trong phiên Xem trước.`
          : `Based on Preview Mode journal entries for ${unit?.name ?? `Cycle #${cycle.id}`}, ${feedings.length} feeding records total ${totalKg.toFixed(1)} kg.${
              latest
                ? ` Latest entry on ${latest.recorded_on}: ${latest.amount_kg} kg (${latest.feed_name}).`
                : ''
            } Note: this reflects synthetic Preview Mode records.`;
      return {
        answer,
        basis: ['farm_records'],
        used_farm_context: true,
        context_summary: unit ? `${unit.name} · Cycle #${cycle.id}` : `Cycle #${cycle.id}`,
        sources: [],
      };
    }

    if (
      q.includes('thiếu') ||
      q.includes('môi trường') ||
      q.includes('nước') ||
      q.includes('missing') ||
      q.includes('water')
    ) {
      const waters = cycle ? this.listWaters(cycle.id) : [];
      const latestW = waters[waters.length - 1];
      const answer =
        lang === 'vi'
          ? cycle
            ? `Vụ nuôi tại ${unit?.name ?? 'đơn vị đang chọn'} hiện có ${waters.length} bản ghi môi trường nước.${
                latestW
                  ? ` Lần đo gần nhất (${latestW.recorded_on}): Nhiệt độ ${latestW.temperature_c ?? '—'}°C, pH ${latestW.ph ?? '—'}, DO ${latestW.dissolved_oxygen_mg_l ?? '—'} mg/L, ${latestW.ammonia_type ?? 'NH3'} ${latestW.ammonia_mg_l ?? '—'} mg/L.`
                  : ' Hiện chưa có bản ghi đo nước nào — nên bổ sung Nhiệt độ, pH, DO và NH3/TAN.'
              } Nên ghi thêm độ kiềm/độ trong nếu có thay đổi nguồn nước cấp.`
            : 'Bạn chưa gắn ngữ cảnh vụ nuôi cụ thể. Trong nuôi bể nước ngọt, 4 chỉ tiêu cơ bản nên đo định kỳ gồm: Nhiệt độ (°C), pH, oxy hòa tan (DO) và khí độc amoniac (NH3/TAN).'
          : cycle
            ? `This cycle in ${unit?.name ?? 'the selected unit'} has ${waters.length} water-quality entries.${
                latestW
                  ? ` Most recent check (${latestW.recorded_on}): Temp ${latestW.temperature_c ?? '—'}°C, pH ${latestW.ph ?? '—'}, DO ${latestW.dissolved_oxygen_mg_l ?? '—'} mg/L, ${latestW.ammonia_type ?? 'NH3'} ${latestW.ammonia_mg_l ?? '—'} mg/L.`
                  : ' No water checks are logged yet — start by recording temperature, pH, DO, and NH3/TAN.'
              } Consider tracking water-exchange source changes consistently.`
            : 'No farm cycle is currently attached. Standard freshwater monitoring focuses on temperature (°C), pH, dissolved oxygen (DO), and ammonia (NH3/TAN).';
      return {
        answer,
        basis: cycle ? ['farm_records', 'retrieved_knowledge'] : ['retrieved_knowledge'],
        used_farm_context: Boolean(cycle),
        sources: [DEMO_MENTOR_SOURCES[1]],
      };
    }

    if (
      q.includes('kịch bản') ||
      q.includes('mô phỏng') ||
      q.includes('scenario') ||
      q.includes('different') ||
      q.includes('khác nhau')
    ) {
      const scenarios = cycle ? this.listScenarios(cycle.id) : [];
      const answer =
        lang === 'vi'
          ? scenarios.length >= 2
            ? `Hai kịch bản đã lưu (${scenarios[0].name} và ${scenarios[1].name}) khác nhau chủ yếu do trọng lượng thu hoạch mục tiêu (${scenarios[0].assumptions.harvest_avg_weight_g}g so với ${scenarios[1].assumptions.harvest_avg_weight_g}g), hệ số FCR giả định và giá bán cỡ lớn hơn. Kéo dài vụ giúp tăng doanh thu ước tính nhưng cũng tăng chi phí thức ăn và vận hành.`
            : 'Sự khác biệt giữa các kịch bản nuôi thử bắt nguồn trực tiếp từ giả định người dùng nhập: trọng lượng thu hoạch, tỷ lệ sống, hệ số FCR, giá thức ăn và giá bán. Mọi con số đều là phép tính giả định, không phải dự báo chắc chắn.'
          : scenarios.length >= 2
            ? `The two saved scenarios (${scenarios[0].name} vs. ${scenarios[1].name}) diverge primarily because of target harvest weight (${scenarios[0].assumptions.harvest_avg_weight_g}g vs. ${scenarios[1].assumptions.harvest_avg_weight_g}g), assumed FCR, and price tier. Extending the cycle raises modeled revenue while adding feed and operating costs.`
            : 'Differences between simulation scenarios come directly from user-configured assumptions: target harvest weight, survival rate, FCR, feed price, and selling price. These remain assumption-based financial models, not guarantees.';
      return {
        answer,
        basis: scenarios.length > 0 ? ['saved_simulation', 'retrieved_knowledge'] : ['retrieved_knowledge'],
        used_farm_context: scenarios.length > 0,
        sources: [DEMO_MENTOR_SOURCES[2]],
      };
    }

    if (q.includes('giảm ăn') || q.includes('eating less') || q.includes('bỏ ăn')) {
      const answer =
        lang === 'vi'
          ? 'Khi lươn giảm ăn, ưu tiên kiểm tra theo thứ tự: (1) Biến động nhiệt độ nước đột ngột hoặc nguồn nước cấp mới chưa xử lý clo; (2) Chỉ số pH, DO và tồn dư NH3 do thức ăn thừa; (3) Hiện tượng phân đàn hoặc dấu hiệu tổn thương ngoài da trên giá thể. Không tăng đột ngột khẩu phần khi chưa xác định nguyên nhân.'
          : 'When eels eat less, check in order: (1) Sudden water temperature shifts or untreated incoming water; (2) pH, dissolved oxygen (DO), and ammonia buildup from uneaten feed; (3) Size disparity or visible skin irritation around shelters. Avoid increasing feed rations before checking water quality.';
      return {
        answer,
        basis: ['retrieved_knowledge'],
        used_farm_context: false,
        sources: [DEMO_MENTOR_SOURCES[0], DEMO_MENTOR_SOURCES[1]],
      };
    }

    const answer =
      lang === 'vi'
        ? 'Quy trình cơ bản nuôi lươn đồng không bùn gồm 4 nhóm công việc chính: (1) Chuẩn bị bể xi măng hoặc bạt lót có đáy dốc thoát nước và dây nylon giá thể đã xử lý sạch; (2) Chọn giống nhân tạo đồng cỡ, thuần ăn cám công nghiệp; (3) Cho ăn đúng cữ và thay nước 100% sau ăn 1–2 giờ nhằm giữ nước sạch; (4) Định kỳ cân mẫu, phân cỡ mỗi 30–45 ngày và ghi chép đầy đủ nhật ký nước, thức ăn, chi phí.'
        : 'The core mud-free Asian swamp eel workflow covers four practices: (1) Preparing sloped concrete or lined tanks with cleaned nylon-strand shelters; (2) Stocking uniform hatchery-bred juveniles trained on pellet feed; (3) Feeding on a fixed schedule followed by thorough water exchange 1–2 hours post-feeding; (4) Regular growth sampling, size grading every 30–45 days, and consistent journal tracking.';

    return {
      answer,
      basis: ['retrieved_knowledge'],
      used_farm_context: false,
      sources: [DEMO_MENTOR_SOURCES[0], DEMO_MENTOR_SOURCES[1]],
    };
  }

  /* Stock Passport */
  public getCyclePassport(cycleId: number): CyclePassportResponse | null {
    const cycle = this.findCycleById(cycleId);
    if (!cycle) return null;
    const unit = this.findUnitById(cycle.unit_id);
    if (!unit) return null;
    const farm = this.state.farms.find((f) => f.id === unit.farm_id);
    if (!farm) return null;
    const species =
      DEMO_SPECIES_CATALOG.find((s) => s.id === cycle.species_id) ??
      DEMO_SPECIES_CATALOG[0];

    const summary = this.getCycleSummary(cycleId);
    const batches = [...(this.state.batchesByCycle[cycleId] ?? [])];

    const timeline: PassportTimelineEvent[] = [
      {
        id: `stock-${cycle.id}`,
        date: cycle.start_date,
        kind: 'stocking',
        title_vi: 'Thả giống khởi tạo vụ nuôi',
        title_en: 'Initial Stocking',
        summary_vi: `Thả ${cycle.stocked_count.toLocaleString('vi-VN')} con ${species.common_name_vi}`,
        summary_en: `Stocked ${cycle.stocked_count.toLocaleString('en-US')} ${species.common_name_en}`,
        details: {
          stocked_count: cycle.stocked_count,
          stocked_avg_weight_g: cycle.stocked_avg_weight_g,
          species: species.scientific_name,
        },
      },
    ];

    for (const f of this.listFeedings(cycleId)) {
      timeline.push({
        id: `feed-${f.id}`,
        date: f.recorded_on,
        kind: 'feeding',
        title_vi: 'Ghi nhận cho ăn',
        title_en: 'Feeding Record',
        summary_vi: `${f.amount_kg} kg · ${f.feed_name}`,
        summary_en: `${f.amount_kg} kg · ${f.feed_name}`,
        details: {
          feed_name: f.feed_name,
          amount_kg: f.amount_kg,
          notes: f.notes ?? null,
        },
      });
    }

    for (const w of this.listWaters(cycleId)) {
      timeline.push({
        id: `water-${w.id}`,
        date: w.recorded_on,
        kind: 'water',
        title_vi: 'Quan trắc chất lượng nước',
        title_en: 'Water Quality Check',
        summary_vi: `T: ${w.temperature_c ?? '—'}°C · pH: ${w.ph ?? '—'} · DO: ${w.dissolved_oxygen_mg_l ?? '—'} mg/L`,
        summary_en: `Temp: ${w.temperature_c ?? '—'}°C · pH: ${w.ph ?? '—'} · DO: ${w.dissolved_oxygen_mg_l ?? '—'} mg/L`,
        details: {
          temperature_c: w.temperature_c ?? null,
          ph: w.ph ?? null,
          dissolved_oxygen_mg_l: w.dissolved_oxygen_mg_l ?? null,
          ammonia_mg_l: w.ammonia_mg_l ?? null,
          ammonia_type: w.ammonia_type ?? null,
          notes: w.notes ?? null,
        },
      });
    }

    for (const g of this.listGrowths(cycleId)) {
      timeline.push({
        id: `growth-${g.id}`,
        date: g.recorded_on,
        kind: 'growth',
        title_vi: 'Cân mẫu tăng trưởng',
        title_en: 'Growth Sample',
        summary_vi: `Mẫu ${g.sample_count} con · Trung bình ${g.avg_weight_g} g`,
        summary_en: `${g.sample_count} sampled · Mean ${g.avg_weight_g} g`,
        details: {
          sample_count: g.sample_count,
          avg_weight_g: g.avg_weight_g,
          notes: g.notes ?? null,
        },
      });
    }

    for (const c of this.listCares(cycleId)) {
      timeline.push({
        id: `care-${c.id}`,
        date: c.recorded_on,
        kind: 'care',
        title_vi: 'Hoạt động chăm sóc & bảo trì',
        title_en: 'Care & Maintenance',
        summary_vi: c.notes,
        summary_en: c.notes,
        details: {
          activity_type: c.activity_type,
          water_replaced_percent: c.water_replaced_percent ?? null,
          notes: c.notes,
        },
      });
    }

    for (const b of batches) {
      timeline.push({
        id: `harvest-${b.id}`,
        date: b.harvest_date,
        kind: 'harvest',
        title_vi: `Thu hoạch · Mã lô ${b.batch_code}`,
        title_en: `Harvest · Batch ${b.batch_code}`,
        summary_vi: `${b.quantity_kg} kg · ${b.public_label || b.notes}`,
        summary_en: `${b.quantity_kg} kg · ${b.public_label || b.notes}`,
        details: {
          batch_code: b.batch_code,
          quantity_kg: b.quantity_kg,
          notes: b.notes || null,
        },
      });
    }

    timeline.sort((a, b) => a.date.localeCompare(b.date));

    return {
      cycle,
      farm,
      unit,
      species,
      summary,
      batches,
      timeline,
      is_official_certification: false,
      provenance: 'synthetic_demo',
      generated_at: new Date().toISOString(),
    };
  }

  public recordHarvest(cycleId: number, payload: HarvestCreate): BatchRead {
    const id = this.state.nextIds.batch++;
    const batch: BatchRead = {
      id,
      cycle_id: cycleId,
      batch_code: `AQV-${cycleId}-${String(id).slice(-3)}`,
      harvest_date: payload.recorded_on,
      quantity_kg: payload.quantity_kg,
      source_kind: 'synthetic_demo',
      public_label: payload.notes?.trim() || `Thu hoạch ${payload.recorded_on}`,
      notes: payload.notes?.trim() || '',
      is_published: false,
      public_token: `demo-token-${id}`,
      created_at: new Date().toISOString(),
    };
    this.state.batchesByCycle[cycleId] = [
      ...(this.state.batchesByCycle[cycleId] ?? []),
      batch,
    ];
    this.persist();
    return batch;
  }

  private findCycleById(cycleId: number): CycleRead | null {
    for (const cycles of Object.values(this.state.cyclesByUnit)) {
      const found = cycles.find((c) => c.id === cycleId);
      if (found) return found;
    }
    return null;
  }

  private findUnitById(unitId: number): FarmMapUnit | null {
    for (const map of Object.values(this.state.mapsByFarm)) {
      const found = map.units.find((u) => u.id === unitId);
      if (found) return found;
    }
    return null;
  }
}

export const demoAdapter = new DemoPreviewAdapter();
