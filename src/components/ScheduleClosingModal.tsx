import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, MapPin, ShieldCheck, X } from 'lucide-react';
import { formatBRL } from '../services/deterministicEngine';
import type { EscrowContract, EventBlueprint } from '../types/participant';

interface ScheduleClosingModalProps {
  contract: EscrowContract;
  blueprint: EventBlueprint;
  onClose: () => void;
  onConfirmSchedule: (
    contractId: string,
    schedule: NonNullable<EscrowContract['scheduledDelivery']>
  ) => void;
}

export const ScheduleClosingModal: React.FC<ScheduleClosingModalProps> = ({
  contract,
  blueprint,
  onClose,
  onConfirmSchedule,
}) => {
  // Próximo dia útil sugerido no formato ISO para input date
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const defaultIsoDate = tomorrow.toISOString().slice(0, 10);

  const [isoDate, setIsoDate] = useState(defaultIsoDate);
  const [period, setPeriod] = useState<
    NonNullable<EscrowContract['scheduledDelivery']>['period']
  >('Manhã (09h–12h)');
  const [location, setLocation] = useState(`Lounge VIP · ${blueprint.venueName}`);
  const [notes, setNotes] = useState('');

  const formatToBR = (iso: string) => {
    const [y, m, d] = iso.split('-');
    if (!y || !m || !d) return '15/12/2026';
    return `${d}/${m}/${y}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmSchedule(contract.id, {
      dateBR: formatToBR(isoDate),
      period,
      location: location.trim() || blueprint.venueName,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  const locationOptions = [
    `Lounge VIP · ${blueprint.venueName}`,
    `Sede / Loja do Expositor (${contract.exhibitorName})`,
    'Entrega Assistida no Endereço do Participante',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Contrato Escrow · {contract.protocol}
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {blueprint.terminology.deliveryActionLabel}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center"
            aria-label="Fechar agendamento"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-white/5 p-3 text-xs space-y-1">
            <div className="font-bold text-slate-900 dark:text-white">{contract.itemTitle}</div>
            <div className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              Sinal protegido: {formatBRL(contract.escrowDepositBRL, false)} · {contract.exhibitorName}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Data preferencial
            </label>
            <input
              type="date"
              value={isoDate}
              onChange={(e) => setIsoDate(e.target.value)}
              required
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Período</div>
            <div className="grid grid-cols-1 gap-1.5">
              {(['Manhã (09h–12h)', 'Tarde (13h–17h)', 'Noite (18h–20h)'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-colors ${
                    period === p
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>{p}</span>
                  {period === p && <CheckCircle2 className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>Local de conclusão segura</span>
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
            >
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Observações (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Levarei cônjuge ou sócio para assinatura final"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>A custódia Escrow só libera os recursos após sua confirmação no check-list final.</span>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Confirmar Agendamento Protegido
          </button>
        </form>
      </div>
    </div>
  );
};
