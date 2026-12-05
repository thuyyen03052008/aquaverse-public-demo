import type {
  AppMode,
  BatchRead,
  CyclePassportResponse,
  HarvestCreate,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest } from './client';

export async function getCyclePassport(
  mode: AppMode,
  cycleId: number
): Promise<CyclePassportResponse | null> {
  if (mode === 'preview') {
    return demoAdapter.getCyclePassport(cycleId);
  }
  // The actual FastAPI passport is a compact, self-declared record. Normalize
  // it for the richer Google AI Studio view without inventing production data.
  type BackendPassport = {
    farm: {id:number;name:string;region:string|null};
    unit: {id:number;name:string;type:string};
    species: {id:string;name:string;scientific_name:string|null};
    cycle: {id:number;start_date:string;status:string;stocked_count:number;initial_weight_g:number|null};
    totals:{recorded_feed_kg:number;recorded_expenses_vnd:number};
    timeline: Array<{date:string;kind:string;title:string;description:string}>;
  };
  const [raw, summary, catalog, batches] = await Promise.all([
    apiRequest<BackendPassport>(`/api/cycles/${cycleId}/passport`),
    apiRequest<CyclePassportResponse['summary']>(`/api/cycles/${cycleId}/summary`),
    apiRequest<Array<CyclePassportResponse['species']>>('/api/species/catalog'),
    apiRequest<BatchRead[]>(`/api/cycles/${cycleId}/batches`).catch(() => [] as BatchRead[]),
  ]);
  const [units, cycles, farms] = await Promise.all([
    apiRequest<Array<CyclePassportResponse['unit']>>(`/api/farms/${raw.farm.id}/units`),
    apiRequest<Array<CyclePassportResponse['cycle']>>(`/api/units/${raw.unit.id}/cycles`),
    apiRequest<Array<CyclePassportResponse['farm']>>('/api/farms'),
  ]);
  const species = catalog.find(s => s.id === raw.species.id);
  const unit = units.find(u => u.id === raw.unit.id);
  const cycle = cycles.find(c => c.id === cycleId);
  const farm = farms.find(f => f.id === raw.farm.id);
  if (!unit || !cycle || !farm) {
    throw new Error('Production cycle not found in authorized farm records');
  }
  const kindTitles: Record<string, string> = {
    stocking:'Stocking', feeding:'Feeding', water:'Water measurement',
    growth:'Growth sample', care:'Care activity', expense:'Expense', harvest:'Harvest',
  };
  return {
    cycle,
    farm,
    unit,
    species: species ?? {
      id:raw.species.id, group_id:'eel',lineage_id:raw.species.id,entity_type:'species',
      common_name_vi:raw.species.name,common_name_en:raw.species.name,
      scientific_name:raw.species.scientific_name, accepted_taxonomy:'', local_aliases:[],regional_relevance:'',
      water_environment:[],compatible_culture_systems:[],supported_growth_stages:[],knowledge_coverage:{},
      support_level:'catalog_only',validation_status:'unverified',last_reviewed:'',source_references:[],
    },
    summary,
    batches,
    timeline:raw.timeline.map((ev,index) => ({
      id:`${cycleId}-${index}`, date:ev.date,
      kind:ev.kind as CyclePassportResponse['timeline'][number]['kind'],
      title_vi:ev.title, title_en:kindTitles[ev.kind] ?? ev.title,
      summary_vi:ev.description,summary_en:ev.description,
      details:{},
    })),
    is_official_certification:false,
    provenance:'farmer_entered_records',
    generated_at:new Date().toISOString(),
  };
}

export async function recordPassportHarvest(
  mode: AppMode,
  cycleId: number,
  payload: HarvestCreate
): Promise<BatchRead> {
  if (mode === 'preview') {
    return demoAdapter.recordHarvest(cycleId, payload);
  }
  return apiRequest<BatchRead>(`/api/cycles/${cycleId}/passport-harvest`, {
    method: 'POST',
    body: payload,
  });
}

export async function downloadPassportPdf(
  mode: AppMode,
  cycleId: number
): Promise<{ mode: AppMode; blob?: Blob }> {
  if (mode === 'preview') {
    // Preview mode triggers browser print-ready passport export without claiming backend PDF generation.
    return { mode: 'preview' };
  }
  const blob = await apiRequest<Blob>(`/api/cycles/${cycleId}/passport.pdf`, {
    expectBlob: true,
  });
  return { mode: 'connected', blob };
}
