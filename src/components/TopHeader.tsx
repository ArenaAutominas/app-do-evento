import React, { useState } from 'react';
import {
  BellOff,
  Briefcase,
  Check,
  ChevronDown,
  ExternalLink,
  MapPin,
  Moon,
  Navigation,
  ShieldCheck,
  Sun,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { VERTICAL_LIST } from '../blueprints/eventBlueprints';
import type {
  EventBlueprint,
  GeofenceMode,
  SoftHandoffOffer,
  ThemeMode,
  UserRoleMode,
  VerticalId,
  ZonePushAlert,
} from '../types/participant';
import { EventBrandLogo } from './EventBrandLogo';

interface TopHeaderProps {
  blueprint: EventBlueprint;
  geofenceMode: GeofenceMode;
  roleMode: UserRoleMode;
  themeMode: ThemeMode;
  isOffline: boolean;
  offlineQueueCount: number;
  liveItemsCount: number;
  minQueueWaitMin: number;
  activeZonePush: ZonePushAlert | null;
  pendingSoftHandoff: SoftHandoffOffer | null;
  onChangeVertical: (id: VerticalId) => void;
  onToggleGeofence: (mode: GeofenceMode) => void;
  onToggleRole: (role: UserRoleMode) => void;
  onToggleTheme: () => void;
  onToggleOffline: () => void;
  onDismissZonePush: () => void;
  onRouteFromZonePush: (push: ZonePushAlert) => void;
  onSilenceNotifications: () => void;
  onRespondSoftHandoff: (accept: boolean) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  blueprint,
  geofenceMode,
  roleMode,
  themeMode,
  isOffline,
  offlineQueueCount,
  liveItemsCount,
  minQueueWaitMin,
  activeZonePush,
  pendingSoftHandoff,
  onChangeVertical,
  onToggleGeofence,
  onToggleRole,
  onToggleTheme,
  onToggleOffline,
  onDismissZonePush,
  onRouteFromZonePush,
  onSilenceNotifications,
  onRespondSoftHandoff,
}) => {
  const [verticalMenuOpen, setVerticalMenuOpen] = useState(false);

  return (
    <div className="sticky top-0 z-30">
      <header className="bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 px-3.5 pt-2.5 pb-2.5">
        {/* Linha 1: Tema à esquerda | Logomarca do Evento centralizada | Site Oficial à direita */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Esquerda: Tema */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onToggleTheme}
              title={themeMode === 'claro' ? 'Ativar Modo Auditório (Escuro)' : 'Ativar Modo Pavilhão (Claro)'}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/15 flex items-center justify-center transition-colors"
              aria-label="Alternar tema claro ou auditório"
            >
              {themeMode === 'claro' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-300" />}
            </button>
          </div>

          {/* Centro: Logomarca exclusiva do evento ativo + seletor de vertical */}
          <div className="relative flex justify-center">
            <button
              type="button"
              onClick={() => setVerticalMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-white/5 transition-colors"
              aria-label="Trocar vertical de evento"
            >
              <EventBrandLogo verticalId={blueprint.id} size="md" />
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            </button>

            {verticalMenuOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-11 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-xl p-1.5 z-50">
                <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Alternar evento ao vivo (White-Label)
                </div>
                {VERTICAL_LIST.map((v) => {
                  const selected = v.id === blueprint.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        onChangeVertical(v.id);
                        setVerticalMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-colors ${
                        selected
                          ? 'bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <EventBrandLogo verticalId={v.id} size="sm" />
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                          {v.sectorLabel} · {v.cityState}
                        </p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direita: Site Oficial */}
          <div className="flex items-center justify-end">
            <a
              href={blueprint.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir site oficial do evento"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/15 flex items-center justify-center transition-colors"
              aria-label="Site oficial do evento"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Linha 2: Geofencing + Dual-Mode */}
        <div className="mt-2 flex items-center justify-between gap-2">
          {/* Alternador de Geofencing */}
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-white/10 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => onToggleGeofence('pre-evento')}
              className={`flex-1 min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap truncate ${
                geofenceMode === 'pre-evento'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Pré-Evento
            </button>
            <button
              type="button"
              onClick={() => onToggleGeofence('ao-vivo')}
              className={`flex-1 min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap truncate flex items-center justify-center gap-1 ${
                geofenceMode === 'ao-vivo'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span>No Evento Ao Vivo</span>
            </button>
          </div>

          {/* Alternador Dual-Mode */}
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-white/10 shrink-0">
            <button
              type="button"
              onClick={() => onToggleRole('visitante')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap ${
                roleMode === 'visitante'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Visitante</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleRole('expositor')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap ${
                roleMode === 'expositor'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Expositor</span>
            </button>
          </div>
        </div>

        {/* Metadados contextuais limpos (sem pílulas) */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <div className="truncate">
            {geofenceMode === 'ao-vivo' ? (
              <span>
                <strong className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {liveItemsCount} {blueprint.terminology.itemPlural} ao vivo
                </strong>
                {' · '}
                Fila serviços a partir de{' '}
                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {minQueueWaitMin} min
                </strong>
              </span>
            ) : (
              <span>
                Descoberta antecipada · {blueprint.venueName} · {blueprint.dateRangeLabel}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Faixa Offline-First */}
      {isOffline && (
        <div className="bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="truncate font-medium">
              Sem sinal · Navegação local ativa ·{' '}
              <strong className="font-mono tabular-nums">{offlineQueueCount}</strong>{' '}
              {offlineQueueCount === 1 ? 'ação salva' : 'ações salvas'} para envio automático
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleOffline}
            className="text-xs font-bold underline shrink-0 whitespace-nowrap"
          >
            Reconectar
          </button>
        </div>
      )}

      {/* Banner de Notificação de Zona (triggerZonePush) */}
      {activeZonePush && (
        <div className="mx-3 mt-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-500/30 shadow-lg p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Aviso de Zona · {activeZonePush.zoneName} · {activeZonePush.sponsorName}
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {activeZonePush.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {activeZonePush.message}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissZonePush}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRouteFromZonePush(activeZonePush)}
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5" />
              Traçar rota no Mapa
            </button>
            <button
              type="button"
              onClick={onSilenceNotifications}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1"
            >
              <BellOff className="w-3.5 h-3.5" />
              Silenciar
            </button>
          </div>
        </div>
      )}

      {/* Cartão Interativo de Soft Handoff (Agente Concierge / Cascata do Patrocinador) */}
      {pendingSoftHandoff && pendingSoftHandoff.status === 'pendente' && (
        <div className="mx-3 mt-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-500/35 shadow-lg p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                Convite Opcional (Soft Handoff) · {pendingSoftHandoff.toSponsorName}
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {pendingSoftHandoff.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {pendingSoftHandoff.description}
              </p>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                {pendingSoftHandoff.benefitHighlight}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRespondSoftHandoff(true)}
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Aceitar oferta (LGPD OK)
            </button>
            <button
              type="button"
              onClick={() => onRespondSoftHandoff(false)}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-semibold"
            >
              Recusar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
