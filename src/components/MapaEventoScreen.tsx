import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Coffee,
  Compass,
  DoorOpen,
  LocateFixed,
  MapPin,
  Navigation,
  Sparkles,
  Ticket,
  Trash2,
} from 'lucide-react';
import {
  calculateDistanceMeters,
  calculateWalkingMinutes,
  computeOptimizedWalkingRoute,
  formatBRL,
  formatTime24h,
} from '../services/deterministicEngine';
import { runSpatialGuideAgent } from '../services/participantAgents';
import type {
  AiEngineSource,
  CatalogItem,
  EventBlueprint,
  MapCoordinate,
  UtilityPin,
  ZonePoi,
} from '../types/participant';

interface MapaEventoScreenProps {
  blueprint: EventBlueprint;
  favorites: string[];
  focusedItemId: string | null;
  utilityPin: UtilityPin | null;
  isOffline: boolean;
  onSelectItem: (item: CatalogItem) => void;
  onFocusItem: (itemId: string | null) => void;
  onSaveUtilityPin: (pin: UtilityPin) => void;
  onClearUtilityPin: () => void;
  onReserveServiceTicket: (sponsorId: string, serviceName: string) => void;
}

export const MapaEventoScreen: React.FC<MapaEventoScreenProps> = ({
  blueprint,
  favorites,
  focusedItemId,
  utilityPin,
  isOffline,
  onSelectItem,
  onFocusItem,
  onSaveUtilityPin,
  onClearUtilityPin,
  onReserveServiceTicket,
}) => {
  const [selectedPoi, setSelectedPoi] = useState<ZonePoi | null>(null);
  const [pinLabelInput, setPinLabelInput] = useState('Meu Carro · Setor Estacionamento B');
  const [guideTip, setGuideTip] = useState<string>('');
  const [guideSource, setGuideSource] = useState<AiEngineSource>('local');

  const routePlan = useMemo(
    () => computeOptimizedWalkingRoute(blueprint, favorites, blueprint.userStartPos),
    [blueprint, favorites]
  );

  useEffect(() => {
    let cancelled = false;
    void runSpatialGuideAgent(blueprint, favorites, isOffline).then((res) => {
      if (!cancelled) {
        setGuideTip(res.narrativeTip);
        setGuideSource(res.engineSource);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [blueprint, favorites, isOffline]);

  const focusedItem = useMemo(
    () => blueprint.catalog.find((i) => i.id === focusedItemId) ?? null,
    [blueprint.catalog, focusedItemId]
  );

  // Pontos da linha de rota no SVG
  const routePolylinePoints = useMemo(() => {
    if (focusedItem) {
      return `${blueprint.userStartPos.x},${blueprint.userStartPos.y} ${focusedItem.coord.x},${focusedItem.coord.y}`;
    }
    if (selectedPoi) {
      return `${blueprint.userStartPos.x},${blueprint.userStartPos.y} ${selectedPoi.coord.x},${selectedPoi.coord.y}`;
    }
    const pts: MapCoordinate[] = [
      blueprint.userStartPos,
      ...routePlan.stops.map((s) => s.item.coord),
    ];
    return pts.map((p) => `${p.x},${p.y}`).join(' ');
  }, [blueprint.userStartPos, focusedItem, selectedPoi, routePlan.stops]);

  const handleSavePin = () => {
    // Salva um pino próximo à entrada ou posição atual simulada
    const offsetX = (Math.random() - 0.5) * 90;
    const coord: MapCoordinate = {
      x: Math.max(80, Math.min(920, Math.round(blueprint.userStartPos.x + offsetX))),
      y: Math.max(540, Math.min(610, blueprint.userStartPos.y - 10)),
    };
    onSaveUtilityPin({
      label: pinLabelInput.trim() || 'Onde Estacionei / Ponto de Encontro',
      coord,
      savedAtIso: new Date().toISOString(),
    });
  };

  return (
    <div className="px-3.5 pt-3 pb-24 space-y-3.5">
      {/* Cartão da Planta Oficial Interativa (OfficialEventMapCard) */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm overflow-hidden">
        <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Mapa Oficial · {blueprint.venueName}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Toque em qualquer pino para traçar a rota a pé a partir de você
            </p>
          </div>
          {(focusedItem || selectedPoi) && (
            <button
              type="button"
              onClick={() => {
                onFocusItem(null);
                setSelectedPoi(null);
              }}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 underline shrink-0"
            >
              Ver roteiro completo
            </button>
          )}
        </div>

        {/* SVG Planta Interativa */}
        <div className="px-2 pb-2">
          <div className="rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-[#EEF3F9] dark:bg-slate-950">
            <svg
              viewBox="0 0 1000 640"
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`Planta interativa do evento ${blueprint.eventName}`}
            >
              {/* Malha arquitetônica de piso */}
              <defs>
                <pattern id="gridPav" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-300/60 dark:text-slate-800/70"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="1000" height="640" fill="url(#gridPav)" />

              {/* Corredores centrais de circulação */}
              <rect
                x="468"
                y="30"
                width="64"
                height="580"
                rx="14"
                className="fill-white/80 dark:fill-slate-900/90"
              />
              <rect
                x="30"
                y="298"
                width="940"
                height="54"
                rx="14"
                className="fill-white/80 dark:fill-slate-900/90"
              />

              {/* As 4 Zonas Codificadas por Cor */}
              {blueprint.zones.map((zone) => (
                <g key={zone.id}>
                  <rect
                    x={zone.rect.x}
                    y={zone.rect.y}
                    width={zone.rect.width}
                    height={zone.rect.height}
                    rx="20"
                    fill={zone.softBgHex}
                    stroke={zone.accentHex}
                    strokeWidth="2.5"
                    strokeOpacity="0.55"
                  />
                  <text
                    x={zone.rect.x + 18}
                    y={zone.rect.y + 30}
                    fill={zone.accentHex}
                    fontSize="17"
                    fontWeight="800"
                  >
                    {zone.shortLabel}
                  </text>
                  <text
                    x={zone.rect.x + 18}
                    y={zone.rect.y + 50}
                    className="fill-slate-600 dark:fill-slate-400"
                    fontSize="13"
                    fontWeight="500"
                  >
                    {zone.name.split('—')[1]?.trim() ?? zone.description}
                  </text>
                </g>
              ))}

              {/* Linha da rota a pé otimizada ou direcionada */}
              <polyline
                points={routePolylinePoints}
                fill="none"
                stroke="#059669"
                strokeWidth="5"
                strokeDasharray="10 8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* POIs Centrais (Patrocinadores, Alimentação, Banheiros, Portaria) */}
              {blueprint.centralPois.map((poi) => {
                const isSponsor = poi.kind === 'patrocinador';
                const isSelected = selectedPoi?.id === poi.id;
                return (
                  <g
                    key={poi.id}
                    onClick={() => {
                      onFocusItem(null);
                      setSelectedPoi(poi);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={poi.coord.x}
                      cy={poi.coord.y}
                      r={isSelected ? 22 : isSponsor ? 18 : 14}
                      fill={
                        isSponsor
                          ? '#CA8A04'
                          : poi.kind === 'alimentacao'
                            ? '#0284C7'
                            : poi.kind === 'portaria'
                              ? '#0F172A'
                              : '#64748B'
                      }
                      stroke="#FFFFFF"
                      strokeWidth="3"
                    />
                    <text
                      x={poi.coord.x}
                      y={poi.coord.y + 5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="13"
                      fontWeight="800"
                    >
                      {isSponsor
                        ? `${poi.waitMinutes ?? 2}m`
                        : poi.kind === 'alimentacao'
                          ? 'A'
                          : poi.kind === 'banheiro'
                            ? 'WC'
                            : 'P'}
                    </text>
                    <text
                      x={poi.coord.x}
                      y={poi.coord.y + (isSponsor ? 34 : 29)}
                      textAnchor="middle"
                      className="fill-slate-800 dark:fill-slate-200"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {poi.name.split('(')[0].slice(0, 22)}
                    </text>
                  </g>
                );
              })}

              {/* Pinos dos Itens do Catálogo */}
              {blueprint.catalog.map((item) => {
                const isFav = favorites.includes(item.id);
                const isFocused = focusedItemId === item.id;
                const stopIndex = routePlan.stops.findIndex((s) => s.item.id === item.id);
                const zone = blueprint.zones.find((z) => z.id === item.zoneId);
                return (
                  <g
                    key={item.id}
                    onClick={() => {
                      setSelectedPoi(null);
                      onFocusItem(item.id);
                    }}
                    className="cursor-pointer"
                  >
                    {isFocused && (
                      <circle
                        cx={item.coord.x}
                        cy={item.coord.y}
                        r="30"
                        fill="#10B981"
                        fillOpacity="0.22"
                      />
                    )}
                    <circle
                      cx={item.coord.x}
                      cy={item.coord.y}
                      r={isFocused ? 21 : 17}
                      fill={isFocused ? '#059669' : isFav ? '#E11D48' : zone?.accentHex ?? '#0284C7'}
                      stroke="#FFFFFF"
                      strokeWidth="3.5"
                    />
                    <text
                      x={item.coord.x}
                      y={item.coord.y + 5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="13"
                      fontWeight="800"
                    >
                      {stopIndex >= 0 ? stopIndex + 1 : item.locationCode.split(' ')[1]?.slice(0, 3) ?? '•'}
                    </text>
                    <rect
                      x={item.coord.x - 56}
                      y={item.coord.y + 22}
                      width="112"
                      height="21"
                      rx="6"
                      className="fill-white/95 dark:fill-slate-900/95"
                      stroke="rgba(15,23,42,0.12)"
                    />
                    <text
                      x={item.coord.x}
                      y={item.coord.y + 36}
                      textAnchor="middle"
                      className="fill-slate-900 dark:fill-white"
                      fontSize="11.5"
                      fontWeight="700"
                    >
                      {item.locationCode}
                    </text>
                  </g>
                );
              })}

              {/* Pino "Onde Estacionei / Ponto de Encontro" */}
              {utilityPin && (
                <g>
                  <circle
                    cx={utilityPin.coord.x}
                    cy={utilityPin.coord.y}
                    r="16"
                    fill="#7C3AED"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                  />
                  <text
                    x={utilityPin.coord.x}
                    y={utilityPin.coord.y + 5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="13"
                    fontWeight="800"
                  >
                    E
                  </text>
                </g>
              )}

              {/* USER_POS — Você está aqui */}
              <g>
                <circle
                  cx={blueprint.userStartPos.x}
                  cy={blueprint.userStartPos.y}
                  r="24"
                  fill="#059669"
                  fillOpacity="0.22"
                />
                <circle
                  cx={blueprint.userStartPos.x}
                  cy={blueprint.userStartPos.y}
                  r="13"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                />
                <text
                  x={blueprint.userStartPos.x + 22}
                  y={blueprint.userStartPos.y + 5}
                  className="fill-emerald-800 dark:fill-emerald-300"
                  fontSize="14"
                  fontWeight="800"
                >
                  Você está aqui
                </text>
              </g>
            </svg>
          </div>
        </div>

        {/* Legenda limpa */}
        <div className="px-3.5 pb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Você / Rota
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Favoritos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-600" /> Patrocinadores (fila em min)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Coffee className="w-3 h-3 text-sky-600" /> Alimentação
          </span>
          <span className="inline-flex items-center gap-1.5">
            <DoorOpen className="w-3 h-3 text-slate-600" /> Portaria
          </span>
        </div>
      </section>

      {/* Cartão do Item Focado ou POI Selecionado */}
      {focusedItem && (
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/85 border border-emerald-500/35 shadow-sm p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Rota traçada ·{' '}
                <span className="font-mono tabular-nums">
                  {calculateDistanceMeters(blueprint.userStartPos, focusedItem.coord)} m
                </span>{' '}
                (~
                <span className="font-mono tabular-nums">
                  {calculateWalkingMinutes(calculateDistanceMeters(blueprint.userStartPos, focusedItem.coord))} min
                </span>{' '}
                a pé)
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {focusedItem.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {focusedItem.locationCode} · {formatBRL(focusedItem.priceBRL, false)}
                {focusedItem.priceSuffix ?? ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectItem(focusedItem)}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shrink-0"
            >
              Abrir oferta
            </button>
          </div>
        </section>
      )}

      {selectedPoi && (
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/85 border border-amber-500/35 shadow-sm p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              {selectedPoi.kind === 'patrocinador' ? 'Espaço de Patrocinador Oficial' : 'Ponto de Apoio'} ·{' '}
              <span className="font-mono tabular-nums">
                {calculateDistanceMeters(blueprint.userStartPos, selectedPoi.coord)} m
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {selectedPoi.name}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {selectedPoi.serviceLabel ?? 'Serviço de conveniência do pavilhão'}
              {typeof selectedPoi.waitMinutes === 'number' && ` · Fila atual: ${selectedPoi.waitMinutes} min`}
            </p>
          </div>
          {selectedPoi.sponsorId && (
            <button
              type="button"
              onClick={() =>
                onReserveServiceTicket(
                  selectedPoi.sponsorId!,
                  selectedPoi.serviceLabel ?? selectedPoi.name
                )
              }
              className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Ticket className="w-4 h-4" />
              <span>Pegar senha</span>
            </button>
          )}
        </section>
      )}

      {/* Agente 2: Guia Espacial — Roteiro Otimizado a Pé */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Agente Guia Espacial · {guideSource === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'}
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Roteiro Otimizado pelos Favoritos
            </h3>
          </div>
          <div className="text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 shrink-0">
            <div className="font-bold">{routePlan.totalDistanceMeters} m</div>
            <div className="text-[11px] text-slate-500">~{routePlan.totalWalkMinutes} min</div>
          </div>
        </div>

        {guideTip && (
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-white/5 rounded-xl p-2.5">
            {guideTip}
          </p>
        )}

        {/* Parada estratégica sugerida no Patrocinador */}
        {routePlan.suggestedSponsorStop && (
          <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/40 p-3 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Parada estratégica no caminho</span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5">
                {routePlan.suggestedSponsorStop.recommendationText}
              </p>
            </div>
            {routePlan.suggestedSponsorStop.poi.sponsorId && (
              <button
                type="button"
                onClick={() =>
                  onReserveServiceTicket(
                    routePlan.suggestedSponsorStop!.poi.sponsorId!,
                    routePlan.suggestedSponsorStop!.poi.serviceLabel ??
                      routePlan.suggestedSponsorStop!.poi.name
                  )
                }
                className="min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
              >
                Reservar fila
              </button>
            )}
          </div>
        )}

        {/* Lista de Paradas Ordenadas */}
        <div className="divide-y divide-slate-100 dark:divide-white/10">
          {routePlan.stops.map((stop, idx) => (
            <div
              key={stop.item.id}
              className="py-2.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedPoi(null);
                  onFocusItem(stop.item.id);
                }}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {stop.item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {stop.item.locationCode} · +{stop.distanceFromPrevMeters} m ({stop.walkMinutesFromPrev} min)
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onSelectItem(stop.item)}
                className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 shrink-0"
              >
                Detalhes
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Pino "Onde Estacionei / Ponto de Encontro" */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Onde Estacionei / Ponto de Encontro
            </h3>
          </div>
          {utilityPin && (
            <button
              type="button"
              onClick={onClearUtilityPin}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar pino
            </button>
          )}
        </div>

        {utilityPin ? (
          <div className="rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/50 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-violet-900 dark:text-violet-200 truncate">
                {utilityPin.label}
              </div>
              <div className="text-[11px] text-violet-700 dark:text-violet-300 mt-0.5 font-mono tabular-nums">
                Salvo às {formatTime24h(utilityPin.savedAtIso)} ·{' '}
                {calculateDistanceMeters(blueprint.userStartPos, utilityPin.coord)} m daqui
              </div>
            </div>
            <Navigation className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={pinLabelInput}
              onChange={(e) => setPinLabelInput(e.target.value)}
              placeholder="Ex.: Estacionamento Setor B · Vaga 42"
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
            />
            <button
              type="button"
              onClick={handleSavePin}
              className="min-h-[44px] px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <LocateFixed className="w-4 h-4" />
              <span>Salvar pino</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
