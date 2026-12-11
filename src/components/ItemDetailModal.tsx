import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileCheck2,
  Lock,
  MapPin,
  MessageSquareLock,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { formatBRL, simulateFinancing } from '../services/deterministicEngine';
import { runClosingGuardianAgent } from '../services/participantAgents';
import type { CatalogItem, EscrowContract, EventBlueprint } from '../types/participant';

interface ItemDetailModalProps {
  item: CatalogItem;
  blueprint: EventBlueprint;
  isOffline: boolean;
  onClose: () => void;
  onOpenMap: (item: CatalogItem) => void;
  onOpenDossier: (item: CatalogItem) => void;
  onOpenChat: (item: CatalogItem) => void;
  onPreApprove: (params: {
    sponsorId: string;
    amountBRL: number;
    termMonths: number;
    monthlyRatePct: number;
    installmentBRL: number;
    item: CatalogItem;
  }) => void;
  onCreateEscrow: (params: {
    item: CatalogItem;
    depositBRL: number;
    includeInsurance: boolean;
    warrantyPlan: EscrowContract['warrantyPlan'];
    consentCascade: boolean;
  }) => EscrowContract;
  onScheduleContract: (contract: EscrowContract) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  blueprint,
  isOffline,
  onClose,
  onOpenMap,
  onOpenDossier,
  onOpenChat,
  onPreApprove,
  onCreateEscrow,
  onScheduleContract,
}) => {
  const masterSponsor = blueprint.sponsors[0];
  const [photoView, setPhotoView] = useState<'estudio' | 'evento'>('estudio');
  const [downPaymentPct, setDownPaymentPct] = useState(blueprint.defaultDownPaymentPct);
  const [termMonths, setTermMonths] = useState(
    blueprint.termOptionsMonths[blueprint.termOptionsMonths.length - 1] ?? 48
  );
  const [preApprovedDone, setPreApprovedDone] = useState(false);

  const [includeInsurance, setIncludeInsurance] = useState(true);
  const [warrantyPlan, setWarrantyPlan] = useState<EscrowContract['warrantyPlan']>('1-ano');
  const [consentCascade, setConsentCascade] = useState(true);
  const [createdContract, setCreatedContract] = useState<EscrowContract | null>(null);

  const [shareText, setShareText] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const rate = masterSponsor.defaultRateMonthlyPct ?? 1.29;
  const simulation = useMemo(
    () =>
      simulateFinancing(
        item.priceBRL,
        item.benchmarkValueBRL,
        downPaymentPct,
        termMonths,
        rate
      ),
    [item.priceBRL, item.benchmarkValueBRL, downPaymentPct, termMonths, rate]
  );

  const escrowDepositBRL = useMemo(
    () => Math.max(1500, Math.round(item.priceBRL * 0.05)),
    [item.priceBRL]
  );

  const handlePreApproveClick = () => {
    onPreApprove({
      sponsorId: masterSponsor.id,
      amountBRL: Math.min(masterSponsor.maxLimitBRL ?? item.priceBRL, simulation.financedAmountBRL || item.priceBRL),
      termMonths,
      monthlyRatePct: rate,
      installmentBRL: simulation.monthlyInstallmentBRL,
      item,
    });
    setPreApprovedDone(true);
  };

  const handleConfirmEscrow = () => {
    const contract = onCreateEscrow({
      item,
      depositBRL: escrowDepositBRL,
      includeInsurance,
      warrantyPlan,
      consentCascade,
    });
    setCreatedContract(contract);
  };

  const handleShareDecisionCard = async () => {
    const res = await runClosingGuardianAgent(item, blueprint, isOffline);
    setShareText(res.shareCardText);
    setCopiedShare(false);
  };

  const handleCopyShare = async () => {
    if (!shareText) return;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // Fallback visual
    }
    setCopiedShare(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#F4F7FB] dark:bg-[#0B1120] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Topo fixo do modal */}
        <div className="px-4 py-3 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {item.locationCode} · {item.maskedCode}
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Visualização: Apresentação Estúdio ↔ Foto Real no Evento */}
          <div className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10">
            <div className="relative aspect-[16/10] bg-slate-200 dark:bg-slate-800 overflow-hidden">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-all duration-300 ${
                    photoView === 'evento' ? 'scale-105 contrast-105 saturate-110' : ''
                  }`}
                />
              ) : (
                <div
                  className={`w-full h-full bg-gradient-to-br ${item.visualAccent} p-5 flex flex-col justify-between`}
                >
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {photoView === 'estudio' ? item.studioCaption : item.liveVenueCaption}
                  </span>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </div>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3 flex items-end justify-between gap-2 text-white">
                <span className="text-xs font-medium">
                  {photoView === 'estudio' ? item.studioCaption : item.liveVenueCaption}
                </span>
                <Camera className="w-4 h-4 shrink-0 text-emerald-300" />
              </div>
            </div>

            <div className="p-2 flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => setPhotoView('estudio')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                  photoView === 'estudio'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Apresentação Estúdio
              </button>
              <button
                type="button"
                onClick={() => setPhotoView('evento')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                  photoView === 'evento'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Foto Real no Evento
              </button>
            </div>
          </div>

          {/* Preço & Comparativo Objetivo de Mercado */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 p-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatBRL(item.priceBRL, false)}
                  {item.priceSuffix && (
                    <span className="text-xs font-sans font-medium text-slate-500">
                      {item.priceSuffix}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {item.benchmarkNote}
                </div>
              </div>
              <div className="text-right text-xs text-slate-600 dark:text-slate-400">
                <div>Referência mercado</div>
                <div className="font-mono font-semibold tabular-nums line-through">
                  {formatBRL(item.benchmarkValueBRL, false)}
                </div>
              </div>
            </div>

            {simulation.marketSavingsBRL > 0 && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                Economia direta de{' '}
                <strong className="font-mono tabular-nums">
                  {formatBRL(simulation.marketSavingsBRL, false)}
                </strong>{' '}
                (<strong className="font-mono tabular-nums">{simulation.marketSavingsPct}%</strong>) nesta condição de evento · Expositor:{' '}
                <strong>{item.exhibitorName}</strong>
              </div>
            )}

            <ul className="pt-1 space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {item.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Simulador Interativo Determinístico (Patrocinador Master) */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {blueprint.terminology.simulatorTitle}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {masterSponsor.name} · Taxa {rate.toFixed(2).replace('.', ',')}% a.m.
                </h3>
              </div>
              <CreditCard className="w-5 h-5 text-amber-600 shrink-0" />
            </div>

            {/* Slider de Entrada */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Entrada ({downPaymentPct}%)</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBRL(simulation.downPaymentBRL, false)}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={70}
                step={5}
                value={downPaymentPct}
                onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                className="w-full accent-emerald-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
              />
            </div>

            {/* Botões de Prazo */}
            <div className="space-y-1">
              <div className="text-xs text-slate-600 dark:text-slate-400">Prazo (meses)</div>
              <div className="grid grid-cols-4 gap-1.5">
                {blueprint.termOptionsMonths.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTermMonths(m)}
                    className={`min-h-[40px] rounded-xl font-mono text-xs font-bold tabular-nums transition-colors ${
                      termMonths === m
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>
            </div>

            {/* Resultado determinístico */}
            <div className="rounded-xl bg-slate-50 dark:bg-white/5 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Valor financiado
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBRL(simulation.financedAmountBRL, false)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Parcela estimada
                </div>
                <div className="text-lg font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatBRL(simulation.monthlyInstallmentBRL)}/mês
                </div>
              </div>
            </div>

            {preApprovedDone ? (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 p-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Pré-aprovação registrada no seu Perfil e enviada à Tela Agora do {masterSponsor.name}.
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePreApproveClick}
                className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                Pré-Aprovar em 1 Toque ({masterSponsor.name})
              </button>
            )}
          </section>

          {/* Fechamento Protegido — Conta Garantia Digital (Escrow) */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Fechamento Protegido pelo Agente Guardião</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  {blueprint.terminology.escrowTitle}
                </h3>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-500">Sinal protegido (5%)</div>
                <div className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBRL(escrowDepositBRL, false)}
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 cursor-pointer">
              <div className="text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {blueprint.terminology.insuranceLabel}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cobertura ativada automaticamente na entrega
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeInsurance}
                onChange={(e) => setIncludeInsurance(e.target.checked)}
                className="w-5 h-5 accent-emerald-600"
              />
            </label>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {blueprint.terminology.warrantyLabel}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['nenhuma', 'Padrão'],
                    ['90-dias', '90 dias'],
                    ['1-ano', '1 ano'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setWarrantyPlan(key)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                      warrantyPlan === key
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={consentCascade}
                onChange={(e) => setConsentCascade(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600"
              />
              <span>
                Autorizo acionar a Cascata de Patrocinadores (Seguro e Garantia Oficial) vinculada a esta reserva (LGPD).
              </span>
            </label>

            {createdContract ? (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Contrato Protegido Ativo · {createdContract.protocol}</span>
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Salvo no seu Perfil com custódia blindada. Agende agora a data e o local de conclusão.
                </p>
                <button
                  type="button"
                  onClick={() => onScheduleContract(createdContract)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>{blueprint.terminology.deliveryActionLabel}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConfirmEscrow}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                <span>Ativar Contrato Protegido (Escrow)</span>
              </button>
            )}
          </section>

          {/* Cartão Limpo Compartilhável (Agente Guardião) */}
          {shareText && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Cartão Limpo p/ Cônjuge ou Sócio
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedShare ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <pre className="text-[11px] font-sans whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-white/5 p-3 rounded-xl">
                {shareText}
              </pre>
            </section>
          )}
        </div>

        {/* Rodapé Fixo com 4 Ações Rápidas (Thumb-Zone) */}
        <div className="p-3 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200/80 dark:border-white/10 grid grid-cols-4 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenMap(item)}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold"
          >
            <MapPin className="w-4 h-4 text-emerald-600" />
            <span>Mapa</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDossier(item)}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold"
          >
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
            <span>Dossiê</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenChat(item)}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold"
          >
            <MessageSquareLock className="w-4 h-4 text-sky-600" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShareDecisionCard()}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold"
          >
            <Share2 className="w-4 h-4 text-amber-600" />
            <span>Decisor</span>
          </button>
        </div>
      </div>
    </div>
  );
};
