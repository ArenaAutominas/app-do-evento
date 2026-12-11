import React, { useEffect, useState } from 'react';
import {
  BellOff,
  CalendarClock,
  Check,
  Copy,
  CreditCard,
  Heart,
  MapPin,
  Share2,
  ShieldCheck,
  ShieldOff,
  Ticket,
  WifiOff,
} from 'lucide-react';
import { BRAZILIAN_CITIES } from '../blueprints/eventBlueprints';
import { formatBRL, formatTime24h } from '../services/deterministicEngine';
import { runPrivacyConciergeAgent } from '../services/participantAgents';
import type {
  AiEngineSource,
  CatalogItem,
  EscrowContract,
  EventBlueprint,
  PreApprovalRecord,
  ServiceTicket,
} from '../types/participant';

interface PerfilParticipanteScreenProps {
  blueprint: EventBlueprint;
  participantName: string;
  credentialCode: string;
  originCity: string;
  favorites: string[];
  preApprovals: PreApprovalRecord[];
  escrowContracts: EscrowContract[];
  serviceTickets: ServiceTicket[];
  sponsorConsents: Record<string, boolean>;
  globalOptOut: boolean;
  isOffline: boolean;
  onChangeOriginCity: (city: string) => void;
  onQuickPreApproveMaster: () => void;
  onOpenScheduleModal: (contract: EscrowContract) => void;
  onOpenItem: (item: CatalogItem) => void;
  onToggleSponsorConsent: (sponsorId: string) => void;
  onToggleGlobalOptOut: () => void;
}

export const PerfilParticipanteScreen: React.FC<PerfilParticipanteScreenProps> = ({
  blueprint,
  participantName,
  credentialCode,
  originCity,
  favorites,
  preApprovals,
  escrowContracts,
  serviceTickets,
  sponsorConsents,
  globalOptOut,
  isOffline,
  onChangeOriginCity,
  onQuickPreApproveMaster,
  onOpenScheduleModal,
  onOpenItem,
  onToggleSponsorConsent,
  onToggleGlobalOptOut,
}) => {
  const [privacyAdvice, setPrivacyAdvice] = useState('');
  const [privacySource, setPrivacySource] = useState<AiEngineSource>('local');
  const [sharePreviewText, setSharePreviewText] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const verticalPreApprovals = preApprovals.filter((p) => p.verticalId === blueprint.id);
  const verticalEscrows = escrowContracts.filter((c) => c.verticalId === blueprint.id);
  const verticalTickets = serviceTickets.filter((t) => t.verticalId === blueprint.id);
  const favItems = blueprint.catalog.filter((i) => favorites.includes(i.id));
  const masterSponsor = blueprint.sponsors[0];

  const allowedCount = blueprint.sponsors.filter(
    (s) => !globalOptOut && sponsorConsents[s.id] !== false
  ).length;

  useEffect(() => {
    let cancelled = false;
    void runPrivacyConciergeAgent({
      globalOptOut,
      allowedSponsorsCount: allowedCount,
      totalSponsorsCount: blueprint.sponsors.length,
      blueprint,
      isOffline,
    }).then((res) => {
      if (!cancelled) {
        setPrivacyAdvice(res.statusAdvice);
        setPrivacySource(res.engineSource);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [globalOptOut, allowedCount, blueprint, isOffline]);

  const handleBuildSpouseSummary = () => {
    const list = favItems.length > 0 ? favItems : blueprint.catalog.slice(0, 2);
    const lines = [
      `Resumo limpo do ${blueprint.eventName} (${blueprint.venueName})`,
      `Selecionados por ${participantName}:`,
      '',
      ...list.map(
        (item, idx) =>
          `${idx + 1}. ${item.title} — ${formatBRL(item.priceBRL, false)}${item.priceSuffix ?? ''} (${item.benchmarkNote}) · ${item.locationCode} · Dossiê ${item.dossierScore}/100`
      ),
      '',
      verticalPreApprovals[0]
        ? `Pré-aprovação ativa (${verticalPreApprovals[0].sponsorName}): até ${formatBRL(verticalPreApprovals[0].approvedAmountBRL, false)} · Protocolo ${verticalPreApprovals[0].protocol}`
        : `Condição oficial disponível: ${masterSponsor.name} — ${masterSponsor.headlineBenefit}`,
    ];
    setSharePreviewText(lines.join('\n'));
    setCopiedShare(false);
  };

  const handleCopySummary = async () => {
    if (!sharePreviewText) return;
    try {
      await navigator.clipboard.writeText(sharePreviewText);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      setCopiedShare(true);
    }
  };

  return (
    <div className="px-3.5 pt-3 pb-24 space-y-3.5">
      {/* 1. Credencial Digital + Cidade de Origem (Audiência ao Vivo) */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              Credencial Digital Oficial · {blueprint.shortName}
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {participantName}
            </h2>
            <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {credentialCode} · Telefone mascarado nos chats
            </p>
          </div>

          {/* QR vetorial nítido da credencial */}
          <div className="w-16 h-16 rounded-xl bg-white p-1.5 border border-slate-200 shrink-0">
            <svg viewBox="0 0 64 64" className="w-full h-full" aria-label="QR da credencial">
              <rect x="2" y="2" width="18" height="18" fill="#0F172A" rx="2" />
              <rect x="6" y="6" width="10" height="10" fill="#FFFFFF" rx="1" />
              <rect x="9" y="9" width="4" height="4" fill="#0F172A" />
              <rect x="44" y="2" width="18" height="18" fill="#0F172A" rx="2" />
              <rect x="48" y="6" width="10" height="10" fill="#FFFFFF" rx="1" />
              <rect x="51" y="9" width="4" height="4" fill="#0F172A" />
              <rect x="2" y="44" width="18" height="18" fill="#0F172A" rx="2" />
              <rect x="6" y="48" width="10" height="10" fill="#FFFFFF" rx="1" />
              <rect x="9" y="51" width="4" height="4" fill="#0F172A" />
              <rect x="25" y="6" width="5" height="5" fill="#0F172A" />
              <rect x="34" y="10" width="6" height="6" fill="#059669" />
              <rect x="25" y="24" width="14" height="14" fill="#059669" rx="2" />
              <rect x="29" y="28" width="6" height="6" fill="#FFFFFF" />
              <rect x="44" y="26" width="6" height="10" fill="#0F172A" />
              <rect x="54" y="34" width="8" height="6" fill="#0F172A" />
              <rect x="26" y="46" width="8" height="8" fill="#0F172A" />
              <rect x="40" y="46" width="10" height="6" fill="#0F172A" />
              <rect x="52" y="52" width="10" height="10" fill="#0F172A" />
            </svg>
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
          <label
            htmlFor="origin-city-select"
            className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5 shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            <span>Cidade de origem</span>
          </label>
          <select
            id="origin-city-select"
            value={originCity}
            onChange={(e) => onChangeOriginCity(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {BRAZILIAN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 2. Oferta / Crédito Oficial (Patrocinador Master) */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              Patrocinador Master · {masterSponsor.name}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {masterSponsor.serviceTitle}
            </h3>
          </div>
          <CreditCard className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
        </div>

        {verticalPreApprovals.length > 0 ? (
          <div className="space-y-2">
            {verticalPreApprovals.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Crédito Pré-Aprovado
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                    {rec.protocol}
                  </span>
                </div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatBRL(rec.approvedAmountBRL, false)}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                  Taxa {rec.monthlyRatePct.toFixed(2).replace('.', ',')}% a.m. · {rec.termMonths}x de{' '}
                  {formatBRL(rec.estimatedInstallmentBRL)} · {formatTime24h(rec.createdAtIso)}
                </p>
                {rec.syncStatus === 'offline_pendente' && (
                  <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1 pt-0.5">
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Salvo no aparelho · aguardando rede</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {masterSponsor.headlineBenefit}
            </p>
            <button
              type="button"
              onClick={onQuickPreApproveMaster}
              className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              Emitir Pré-Aprovação em 1 Toque
            </button>
          </div>
        )}
      </section>

      {/* 3. Contratos Protegidos (Escrow) & Garantias */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {blueprint.terminology.escrowTitle}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {verticalEscrows.length} {verticalEscrows.length === 1 ? 'ativo' : 'ativos'}
          </span>
        </div>

        {verticalEscrows.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Nenhum contrato ativo nesta vertical. Abra qualquer oferta no Explorar e ative o fechamento protegido com custódia digital.
          </p>
        ) : (
          <div className="space-y-2.5">
            {verticalEscrows.map((contract) => (
              <div
                key={contract.id}
                className="rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {contract.itemTitle}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {contract.protocol} · Sinal blindado: {formatBRL(contract.escrowDepositBRL, false)}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {contract.status === 'entrega_agendada' ? 'Entrega agendada' : 'Custódia ativa'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {contract.includeInsurance ? 'Seguro Oficial incluso' : 'Sem seguro adicional'}
                  {' · '}
                  Garantia:{' '}
                  {contract.warrantyPlan === '1-ano'
                    ? '1 ano'
                    : contract.warrantyPlan === '90-dias'
                      ? '90 dias'
                      : 'Padrão'}
                </div>

                {contract.syncStatus === 'offline_pendente' && (
                  <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Salvo no aparelho · aguardando rede</span>
                  </div>
                )}

                {contract.scheduledDelivery ? (
                  <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                    Agendado para <strong>{contract.scheduledDelivery.dateBR}</strong> ·{' '}
                    {contract.scheduledDelivery.period} · {contract.scheduledDelivery.location}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenScheduleModal(contract)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <CalendarClock className="w-4 h-4" />
                    <span>{blueprint.terminology.deliveryActionLabel}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Fila Digital de Serviços */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Fila Digital de Serviços
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {verticalTickets.length} {verticalTickets.length === 1 ? 'senha' : 'senhas'}
          </span>
        </div>

        {verticalTickets.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Nenhuma senha reservada. Reserve pelo Mapa, Scanner QR ou Copiloto IA para ser chamado sem esperar em pé.
          </p>
        ) : (
          <div className="space-y-2">
            {verticalTickets.map((ticket) => (
              <div
                key={ticket.id}
                className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
                  ticket.status === 'chamado'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700'
                    : 'bg-slate-50 dark:bg-white/5 border-slate-200/80 dark:border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {ticket.serviceName}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    {ticket.status === 'chamado'
                      ? 'Sua vez! Dirija-se ao espaço do patrocinador agora.'
                      : `Espera estimada: ${ticket.waitMinutes} min · Emitida às ${formatTime24h(ticket.createdAtIso)}`}
                  </div>
                  {ticket.syncStatus === 'offline_pendente' && (
                    <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
                      Salvo no aparelho · aguardando rede
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {ticket.ticketCode}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">
                    {ticket.status === 'chamado' ? 'Chamado' : 'Na fila'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Favoritos + Resumo Limpo para Cônjuge / Sócio */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Meus Favoritos ({favItems.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={handleBuildSpouseSummary}
            className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Enviar Resumo p/ Cônjuge ou Sócio</span>
          </button>
        </div>

        {favItems.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {favItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenItem(item)}
                className="w-full py-2.5 flex items-center justify-between gap-2 text-left first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.locationCode} · {item.benchmarkNote}
                  </div>
                </div>
                <div className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                  {formatBRL(item.priceBRL, false)}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Favorite ofertas no Explorar para montar seu roteiro a pé e compartilhar o comparativo.
          </p>
        )}

        {sharePreviewText && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                Cartão Limpo Pronto para Envio
              </span>
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400"
              >
                {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedShare ? 'Copiado!' : 'Copiar texto'}</span>
              </button>
            </div>
            <pre className="text-[11px] whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300 leading-relaxed">
              {sharePreviewText}
            </pre>
          </div>
        )}
      </section>

      {/* 6. Central de Privacidade LGPD — "Quem Pode Falar Comigo" */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
        <div>
          <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              Agente Concierge LGPD · {privacySource === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            Quem Pode Falar Comigo (LGPD)
          </h3>
          {privacyAdvice && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {privacyAdvice}
            </p>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/10">
          {blueprint.sponsors.map((sp) => {
            const enabled = !globalOptOut && sponsorConsents[sp.id] !== false;
            return (
              <div key={sp.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {sp.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Cota {sp.tier} · {sp.serviceTitle}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={globalOptOut}
                  onClick={() => onToggleSponsorConsent(sp.id)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 disabled:opacity-45 ${
                    enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleGlobalOptOut}
          className={`w-full min-h-[48px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
            globalOptOut
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
          }`}
        >
          {globalOptOut ? (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>Reativar Comunicações Autorizadas</span>
            </>
          ) : (
            <>
              {isOffline ? <BellOff className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
              <span>Não quero mais contato (Opt-Out Global)</span>
            </>
          )}
        </button>
      </section>
    </div>
  );
};
