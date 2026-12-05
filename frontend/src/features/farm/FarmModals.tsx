import React, { useEffect, useState } from 'react';
import { LocateFixed, Trash2, Upload } from 'lucide-react';
import type {
  BackgroundOptions,
  CareActivityType,
  ExpenseCategory,
  FarmMapResponse,
  FarmMapUnit,
  GenerateInput,
  GeometryInput,
  LocationInput,
  SpeciesCatalogEntry,
} from '../../types/api';
import { useLanguage } from '../../context/LanguageContext';
import { Modal } from '../../components/UiPrimitives';
import type { JournalActionType } from './FarmUnitPanel';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/* 1. Create Farm Modal */
export function CreateFarmModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string, region: string) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setSubmitting(true);
    try {
      await onSubmit(name.trim(), region.trim());
      setName('');
      setRegion('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('farm.createFarm')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="farm-name-input" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('farm.farmName')} *
          </label>
          <input
            id="farm-name-input"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Trại Lươn Đồng Tháp"
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="farm-region-input" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('farm.farmRegion')}
          </label>
          <input
            id="farm-region-input"
            type="text"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="VD: Cao Lãnh, Đồng Tháp"
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77] disabled:opacity-50"
          >
            {t('common.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* 2. Generate Automatic Layout Modal (Mode A) */
export function GenerateLayoutModal({
  open,
  onClose,
  onGenerate,
}: {
  open: boolean;
  onClose: () => void;
  onGenerate: (payload: GenerateInput) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [rows, setRows] = useState(4);
  const [columns, setColumns] = useState(5);
  const [prefix, setPrefix] = useState('B');
  const [unitType, setUnitType] = useState<'tank' | 'pond' | 'cage'>('tank');
  const [cultureSystem, setCultureSystem] = useState<'mudfree_tank' | 'record_only_generic'>(
    'mudfree_tank'
  );
  const [submitting, setSubmitting] = useState(false);

  const count = Math.max(1, rows) * Math.max(1, columns);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onGenerate({
        rows,
        columns,
        prefix: prefix.trim() || 'A',
        unit_type: unitType,
        culture_system_id: cultureSystem,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('farm.modeGenerate')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="gen-rows" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.rows')}
            </label>
            <input
              id="gen-rows"
              type="number"
              min={1}
              max={15}
              required
              value={rows}
              onChange={(e) => setRows(Number(e.target.value))}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="gen-cols" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.columns')}
            </label>
            <input
              id="gen-cols"
              type="number"
              min={1}
              max={15}
              required
              value={columns}
              onChange={(e) => setColumns(Number(e.target.value))}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="gen-prefix" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.prefix')}
            </label>
            <input
              id="gen-prefix"
              type="text"
              required
              maxLength={12}
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="gen-type" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.unitType')}
            </label>
            <select
              id="gen-type"
              value={unitType}
              onChange={(e) => setUnitType(e.target.value as 'tank' | 'pond' | 'cage')}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="tank">{t('farm.typeTank')}</option>
              <option value="pond">{t('farm.typePond')}</option>
              <option value="cage">{t('farm.typeCage')}</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="gen-system" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('farm.cultureSystem')}
          </label>
          <select
            id="gen-system"
            value={cultureSystem}
            onChange={(e) =>
              setCultureSystem(e.target.value as 'mudfree_tank' | 'record_only_generic')
            }
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          >
            <option value="mudfree_tank">{t('farm.systemMudfree')}</option>
            <option value="record_only_generic">{t('farm.systemGeneric')}</option>
          </select>
        </div>

        <p className="rounded-xl bg-[#EEF9F5] px-3.5 py-2.5 text-xs font-medium text-[#072F3A]">
          {t('farm.generatePreview', { count })} ({rows} × {columns})
        </p>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77] disabled:opacity-50"
          >
            {t('farm.generateAction')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* 3. Reference Photo / Drone Image Modal (Mode B) */
export function BackgroundImageModal({
  open,
  onClose,
  farmMap,
  onUploadImage,
  onDeleteImage,
  onUpdateOptions,
}: {
  open: boolean;
  onClose: () => void;
  farmMap: FarmMapResponse;
  onUploadImage: (file: File) => Promise<void>;
  onDeleteImage: () => Promise<void>;
  onUpdateOptions: (opts: BackgroundOptions) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [opts, setOpts] = useState<BackgroundOptions>(farmMap.background);

  useEffect(() => {
    setOpts(farmMap.background);
  }, [farmMap.background, open]);

  return (
    <Modal open={open} onClose={onClose} title={t('farm.modeImage')}>
      <div className="space-y-4">
        <p className="rounded-xl bg-[#FAF5EB] px-3.5 py-2.5 text-xs leading-relaxed text-[#5C4620]">
          {t('farm.imageDisclaimer')}
        </p>

        <div>
          <label
            htmlFor="farm-bg-upload"
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#0F9F98] bg-[#EEF9F5]/60 px-4 py-5 text-xs font-semibold text-[#072F3A] hover:bg-[#EEF9F5]"
          >
            <Upload className="h-4 w-4 text-[#0F9F98]" />
            {t('farm.imageUploadLabel')}
          </label>
          <input
            id="farm-bg-upload"
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onUploadImage(file);
            }}
          />
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="bg-opacity">{t('farm.imageOpacity')}</label>
              <span className="font-mono tabular-nums">{Math.round(opts.opacity * 100)}%</span>
            </div>
            <input
              id="bg-opacity"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={opts.opacity}
              onChange={(e) => setOpts({ ...opts, opacity: Number(e.target.value) })}
              className="w-full accent-[#0F9F98]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="bg-scale">{t('farm.imageScale')}</label>
              <span className="font-mono tabular-nums">{opts.scale.toFixed(2)}×</span>
            </div>
            <input
              id="bg-scale"
              type="range"
              min={0.25}
              max={3}
              step={0.05}
              value={opts.scale}
              onChange={(e) => setOpts({ ...opts, scale: Number(e.target.value) })}
              className="w-full accent-[#0F9F98]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="bg-rotation">{t('farm.imageRotation')}</label>
              <span className="font-mono tabular-nums">{opts.rotation}°</span>
            </div>
            <input
              id="bg-rotation"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={opts.rotation}
              onChange={(e) => setOpts({ ...opts, rotation: Number(e.target.value) })}
              className="w-full accent-[#0F9F98]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {farmMap.has_image ? (
            <button
              type="button"
              onClick={() => void onDeleteImage()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('farm.imageRemove')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void onUpdateOptions(opts).then(onClose)}
              className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77]"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* 4. GPS / Map Location Modal (Mode C) */
export function GpsLocationModal({
  open,
  onClose,
  location,
  onSaveLocation,
}: {
  open: boolean;
  onClose: () => void;
  location: LocationInput | null;
  onSaveLocation: (loc: LocationInput) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [lat, setLat] = useState(location?.latitude ?? 10.5256);
  const [lng, setLng] = useState(location?.longitude ?? 106.5978);
  const [accuracy, setAccuracy] = useState<number | null>(location?.accuracy_m ?? null);
  const [source, setSource] = useState<LocationInput['source']>(location?.source ?? 'manual');
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);

  useEffect(() => {
    if (location) {
      setLat(location.latitude);
      setLng(location.longitude);
      setAccuracy(location.accuracy_m ?? null);
      setSource(location.source);
    }
  }, [location, open]);

  const handleUseDeviceGps = () => {
    setGpsMsg(null);
    if (!navigator.geolocation) {
      setGpsMsg(t('farm.gpsUnsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setAccuracy(Math.round(pos.coords.accuracy));
        setSource('device_gps');
      },
      () => {
        setGpsMsg(t('farm.gpsUnsupported'));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveLocation({
      latitude: lat,
      longitude: lng,
      accuracy_m: accuracy,
      source,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('farm.gpsTitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Interactive Mekong / Vietnam schematic pin selector */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            const relY = (e.clientY - rect.top) / rect.height;
            setLat(Number((11.6 - relY * 2.4).toFixed(5)));
            setLng(Number((104.8 + relX * 2.8).toFixed(5)));
            setSource('map_pin');
            setAccuracy(null);
          }}
          className="relative h-40 cursor-crosshair overflow-hidden rounded-xl border border-[#17343B]/15 bg-[#DDF1EC]"
          role="button"
          tabIndex={0}
          aria-label={t('farm.gpsMapPin')}
        >
          <svg viewBox="0 0 400 160" className="h-full w-full" aria-hidden="true">
            <path
              d="M0 110 Q95 75 210 92 T400 72 L400 160 L0 160 Z"
              fill="#B3DDD6"
            />
            <path
              d="M45 30 Q140 80 245 64 T390 112"
              fill="none"
              stroke="#0F9F98"
              strokeWidth="4"
              opacity="0.45"
            />
            <circle
              cx={Math.max(16, Math.min(384, ((lng - 104.8) / 2.8) * 400))}
              cy={Math.max(16, Math.min(144, ((11.6 - lat) / 2.4) * 160))}
              r="8"
              fill="#E86F3A"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </svg>
          <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-[#072F3A]/85 px-2 py-0.5 text-[11px] text-white">
            {t('farm.gpsMapPin')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="gps-lat" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.gpsLat')}
            </label>
            <input
              id="gps-lat"
              type="number"
              step="0.00001"
              min={-90}
              max={90}
              required
              value={lat}
              onChange={(e) => {
                setLat(Number(e.target.value));
                setSource('manual');
              }}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="gps-lng" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.gpsLng')}
            </label>
            <input
              id="gps-lng"
              type="number"
              step="0.00001"
              min={-180}
              max={180}
              required
              value={lng}
              onChange={(e) => {
                setLng(Number(e.target.value));
                setSource('manual');
              }}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        {accuracy !== null && (
          <p className="text-xs text-[#4A6A72]">
            {t('farm.gpsAccuracy')}: <span className="font-mono tabular-nums">±{accuracy} m</span>
          </p>
        )}
        {gpsMsg && <p className="text-xs text-amber-800">{gpsMsg}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleUseDeviceGps}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#17343B]/15 bg-white px-3 py-2 text-xs font-semibold text-[#072F3A] hover:bg-[#EEF9F5]"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#0F9F98]" />
            {t('farm.gpsUseDevice')}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77]"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* 5. Edit Unit Info & Accessible Coordinates Modal */
export function EditUnitModal({
  open,
  onClose,
  unit,
  onSave,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  unit: FarmMapUnit | null;
  onSave: (
    patch: { name: string; unit_type: 'tank' | 'pond' | 'cage'; culture_system_id: 'mudfree_tank' | 'record_only_generic' },
    geometry: GeometryInput
  ) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [unitType, setUnitType] = useState<'tank' | 'pond' | 'cage'>('tank');
  const [system, setSystem] = useState<'mudfree_tank' | 'record_only_generic'>('mudfree_tank');
  const [geom, setGeom] = useState<GeometryInput>({
    x: 80,
    y: 80,
    width: 136,
    height: 92,
    shape: 'rectangle',
  });

  useEffect(() => {
    if (!unit) return;
    setName(unit.name);
    setUnitType(
      unit.unit_type === 'pond' || unit.unit_type === 'lined_pond'
        ? 'pond'
        : unit.unit_type === 'cage'
          ? 'cage'
          : 'tank'
    );
    setSystem(
      unit.culture_system_id === 'mudfree_tank'
        ? 'mudfree_tank'
        : 'record_only_generic'
    );
    setGeom(unit.geometry);
  }, [unit, open]);

  if (!unit) return null;
  const hasHistory = Boolean(unit.latest_cycle);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave(
      { name: name.trim(), unit_type: unitType, culture_system_id: system },
      geom
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('farm.editUnitTitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit-unit-name" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.unitName')}
            </label>
            <input
              id="edit-unit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-unit-shape" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.unitShape')}
            </label>
            <select
              id="edit-unit-shape"
              value={geom.shape}
              onChange={(e) =>
                setGeom({ ...geom, shape: e.target.value as 'rectangle' | 'circle' })
              }
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="rectangle">{t('farm.shapeRect')}</option>
              <option value="circle">{t('farm.shapeCircle')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit-unit-type" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.unitType')}
            </label>
            <select
              id="edit-unit-type"
              value={unitType}
              onChange={(e) => setUnitType(e.target.value as 'tank' | 'pond' | 'cage')}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="tank">{t('farm.typeTank')}</option>
              <option value="pond">{t('farm.typePond')}</option>
              <option value="cage">{t('farm.typeCage')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit-unit-system" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.cultureSystem')}
            </label>
            <select
              id="edit-unit-system"
              disabled={hasHistory}
              value={system}
              onChange={(e) =>
                setSystem(e.target.value as 'mudfree_tank' | 'record_only_generic')
              }
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm disabled:opacity-60"
            >
              <option value="mudfree_tank">{t('farm.systemMudfree')}</option>
              <option value="record_only_generic">{t('farm.systemGeneric')}</option>
            </select>
          </div>
        </div>

        {/* Accessible coordinate & size controls (non-drag alternative) */}
        <div className="grid grid-cols-4 gap-2">
          <div>
            <label htmlFor="geom-x" className="mb-1 block text-[11px] font-medium text-[#4A6A72]">
              X
            </label>
            <input
              id="geom-x"
              type="number"
              min={0}
              max={20000}
              value={geom.x}
              onChange={(e) => setGeom({ ...geom, x: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="geom-y" className="mb-1 block text-[11px] font-medium text-[#4A6A72]">
              Y
            </label>
            <input
              id="geom-y"
              type="number"
              min={0}
              max={20000}
              value={geom.y}
              onChange={(e) => setGeom({ ...geom, y: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="geom-w" className="mb-1 block text-[11px] font-medium text-[#4A6A72]">
              {t('farm.unitWidth')}
            </label>
            <input
              id="geom-w"
              type="number"
              min={55}
              max={600}
              value={geom.width}
              onChange={(e) => setGeom({ ...geom, width: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="geom-h" className="mb-1 block text-[11px] font-medium text-[#4A6A72]">
              {t('farm.unitHeight')}
            </label>
            <input
              id="geom-h"
              type="number"
              min={55}
              max={600}
              value={geom.height}
              onChange={(e) => setGeom({ ...geom, height: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#17343B]/10 pt-3">
          {hasHistory ? (
            <span className="text-[11px] text-[#4A6A72]">{t('farm.deleteBlocked')}</span>
          ) : (
            <button
              type="button"
              onClick={() => void onDelete().then(onClose)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('farm.deleteUnit')}
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77]"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* 6. Start New Production Cycle Modal */
export function StartCycleModal({
  open,
  onClose,
  speciesCatalog,
  onCreateCycle,
}: {
  open: boolean;
  onClose: () => void;
  speciesCatalog: SpeciesCatalogEntry[];
  onCreateCycle: (payload: {
    species_id: string;
    start_date: string;
    planned_end_date: string | null;
    stocked_count: number;
    stocked_avg_weight_g: number | null;
  }) => Promise<void>;
}) {
  const { lang, t } = useLanguage();
  const [speciesId, setSpeciesId] = useState('monopterus_albus');
  const [startDate, setStartDate] = useState(todayIso());
  const [stockedCount, setStockedCount] = useState(1000);
  const [avgWeight, setAvgWeight] = useState(15);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stockedCount <= 0) return;
    await onCreateCycle({
      species_id: speciesId,
      start_date: startDate,
      planned_end_date: null,
      stocked_count: stockedCount,
      stocked_avg_weight_g: avgWeight,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('farm.startNewCycle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cycle-species" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('farm.species')}
          </label>
          <select
            id="cycle-species"
            value={speciesId}
            onChange={(e) => setSpeciesId(e.target.value)}
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          >
            {speciesCatalog.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {lang === 'vi' ? sp.common_name_vi : sp.common_name_en}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cycle-date" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.startDate')}
            </label>
            <input
              id="cycle-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="cycle-count" className="mb-1 block text-xs font-semibold text-[#072F3A]">
              {t('farm.stockedCount')}
            </label>
            <input
              id="cycle-count"
              type="number"
              min={1}
              required
              value={stockedCount}
              onChange={(e) => setStockedCount(Number(e.target.value))}
              className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
        </div>
        <div>
          <label htmlFor="cycle-weight" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('farm.initialWeight')}
          </label>
          <input
            id="cycle-weight"
            type="number"
            min={0.1}
            step={0.1}
            value={avgWeight}
            onChange={(e) => setAvgWeight(Number(e.target.value))}
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77]"
          >
            {t('common.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* 7. Journal Entry Modal (Feeding, Water, Growth, Expense, Care) */
export function JournalActionModal({
  action,
  unitName,
  onClose,
  onSubmitFeeding,
  onSubmitWater,
  onSubmitGrowth,
  onSubmitExpense,
  onSubmitCare,
}: {
  action: JournalActionType | null;
  unitName: string;
  onClose: () => void;
  onSubmitFeeding: (data: {
    recorded_on: string;
    feed_name: string;
    amount_kg: number;
    notes: string;
  }) => Promise<void>;
  onSubmitWater: (data: {
    recorded_on: string;
    temperature_c: number | null;
    ph: number | null;
    dissolved_oxygen_mg_l: number | null;
    ammonia_mg_l: number | null;
    ammonia_type: 'TAN' | 'NH3';
    notes: string;
  }) => Promise<void>;
  onSubmitGrowth: (data: {
    recorded_on: string;
    sample_count: number;
    avg_weight_g: number;
    notes: string;
  }) => Promise<void>;
  onSubmitExpense: (data: {
    recorded_on: string;
    category: ExpenseCategory;
    amount_vnd: number;
    notes: string;
  }) => Promise<void>;
  onSubmitCare: (data: {
    recorded_on: string;
    activity_type: CareActivityType;
    water_replaced_percent: number | null;
    notes: string;
  }) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [date, setDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Feeding
  const [feedName, setFeedName] = useState('Cám nổi 42% đạm');
  const [feedAmount, setFeedAmount] = useState('1.5');

  // Water
  const [temp, setTemp] = useState('28.0');
  const [ph, setPh] = useState('7.1');
  const [doVal, setDoVal] = useState('5.3');
  const [ammonia, setAmmonia] = useState('0.03');
  const [ammoniaType, setAmmoniaType] = useState<'TAN' | 'NH3'>('NH3');

  // Growth
  const [sampleCount, setSampleCount] = useState('35');
  const [avgWeight, setAvgWeight] = useState('108');

  // Expense
  const [category, setCategory] = useState<ExpenseCategory>('feed');
  const [expenseAmount, setExpenseAmount] = useState('500000');

  // Care
  const [careType, setCareType] = useState<CareActivityType>('water_change');
  const [waterReplaced, setWaterReplaced] = useState('100');

  if (!action) return null;

  const titleMap: Record<JournalActionType, string> = {
    feeding: t('journal.recordFeeding'),
    water: t('journal.recordWater'),
    growth: t('journal.recordGrowth'),
    expense: t('journal.recordExpense'),
    care: t('journal.recordCare'),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (action === 'feeding') {
        const kg = Number(feedAmount);
        if (!feedName.trim() || !(kg > 0)) return;
        await onSubmitFeeding({
          recorded_on: date,
          feed_name: feedName.trim(),
          amount_kg: kg,
          notes: notes.trim(),
        });
      } else if (action === 'water') {
        await onSubmitWater({
          recorded_on: date,
          temperature_c: temp ? Number(temp) : null,
          ph: ph ? Number(ph) : null,
          dissolved_oxygen_mg_l: doVal ? Number(doVal) : null,
          ammonia_mg_l: ammonia ? Number(ammonia) : null,
          ammonia_type: ammoniaType,
          notes: notes.trim(),
        });
      } else if (action === 'growth') {
        const sc = Number(sampleCount);
        const aw = Number(avgWeight);
        if (!(sc > 0) || !(aw > 0)) return;
        await onSubmitGrowth({
          recorded_on: date,
          sample_count: Math.round(sc),
          avg_weight_g: aw,
          notes: notes.trim(),
        });
      } else if (action === 'expense') {
        const amt = Math.round(Number(expenseAmount));
        if (!(amt > 0)) return;
        await onSubmitExpense({
          recorded_on: date,
          category,
          amount_vnd: amt,
          notes: notes.trim(),
        });
      } else if (action === 'care') {
        const noteVal = notes.trim() || t('journal.careWaterChange');
        await onSubmitCare({
          recorded_on: date,
          activity_type: careType,
          water_replaced_percent: waterReplaced ? Number(waterReplaced) : null,
          notes: noteVal,
        });
      }
      setNotes('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={Boolean(action)} onClose={onClose} title={titleMap[action]} subtitle={unitName}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="journal-date" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('journal.date')}
          </label>
          <input
            id="journal-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          />
        </div>

        {action === 'feeding' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="feed-name" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.feedName')} *
              </label>
              <input
                id="feed-name"
                type="text"
                required
                value={feedName}
                onChange={(e) => setFeedName(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="feed-amount" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.feedAmount')} *
              </label>
              <input
                id="feed-amount"
                type="number"
                step="any"
                min="0.01"
                required
                value={feedAmount}
                onChange={(e) => setFeedAmount(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        )}

        {action === 'water' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="water-temp" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.waterTemp')}
              </label>
              <input
                id="water-temp"
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="water-ph" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.waterPh')}
              </label>
              <input
                id="water-ph"
                type="number"
                step="0.1"
                min="0"
                max="14"
                value={ph}
                onChange={(e) => setPh(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="water-do" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.waterDo')}
              </label>
              <input
                id="water-do"
                type="number"
                step="0.1"
                min="0"
                value={doVal}
                onChange={(e) => setDoVal(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label htmlFor="water-nh3" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                  {t('journal.waterAmmonia')}
                </label>
                <input
                  id="water-nh3"
                  type="number"
                  step="0.01"
                  min="0"
                  value={ammonia}
                  onChange={(e) => setAmmonia(e.target.value)}
                  className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="water-nh3-type" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                  {t('journal.waterAmmoniaType')}
                </label>
                <select
                  id="water-nh3-type"
                  value={ammoniaType}
                  onChange={(e) => setAmmoniaType(e.target.value as 'TAN' | 'NH3')}
                  className="w-full rounded-lg border border-[#17343B]/20 bg-white px-2 py-2 text-sm"
                >
                  <option value="NH3">NH3</option>
                  <option value="TAN">TAN</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {action === 'growth' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="growth-count" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                  {t('journal.sampleCount')} *
                </label>
                <input
                  id="growth-count"
                  type="number"
                  min="1"
                  required
                  value={sampleCount}
                  onChange={(e) => setSampleCount(e.target.value)}
                  className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="growth-weight" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                  {t('journal.avgWeight')} *
                </label>
                <input
                  id="growth-weight"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={avgWeight}
                  onChange={(e) => setAvgWeight(e.target.value)}
                  className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
            <p className="text-xs text-[#4A6A72]">{t('journal.growthSampleDisclaimer')}</p>
          </>
        )}

        {action === 'expense' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="expense-cat" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.expenseCategory')}
              </label>
              <select
                id="expense-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
              >
                <option value="feed">{t('journal.catFeed')}</option>
                <option value="seed">{t('journal.catSeed')}</option>
                <option value="electricity">{t('journal.catElectricity')}</option>
                <option value="labor">{t('journal.catLabor')}</option>
                <option value="equipment">{t('journal.catEquipment')}</option>
                <option value="treatment">{t('journal.catTreatment')}</option>
                <option value="testing">{t('journal.catTesting')}</option>
                <option value="other">{t('journal.catOther')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="expense-amount" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.expenseAmount')} *
              </label>
              <input
                id="expense-amount"
                type="number"
                min="1000"
                step="1000"
                required
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        )}

        {action === 'care' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="care-type" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.careType')}
              </label>
              <select
                id="care-type"
                value={careType}
                onChange={(e) => setCareType(e.target.value as CareActivityType)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
              >
                <option value="water_change">{t('journal.careWaterChange')}</option>
                <option value="cleaning">{t('journal.careCleaning')}</option>
                <option value="grading">{t('journal.careGrading')}</option>
                <option value="inspection">{t('journal.careInspection')}</option>
                <option value="other">{t('journal.careOther')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="care-percent" className="mb-1 block text-xs font-semibold text-[#072F3A]">
                {t('journal.waterReplaced')}
              </label>
              <input
                id="care-percent"
                type="number"
                min="0"
                max="100"
                value={waterReplaced}
                onChange={(e) => setWaterReplaced(e.target.value)}
                className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="journal-notes" className="mb-1 block text-xs font-semibold text-[#072F3A]">
            {t('journal.notes')}
          </label>
          <textarea
            id="journal-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-[#17343B]/20 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#17343B]/15 px-4 py-2 text-xs font-medium text-[#4A6A72]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0F9F98] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A7D77] disabled:opacity-50"
          >
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
