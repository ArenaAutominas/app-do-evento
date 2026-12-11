import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  MapPin,
  MessageSquareLock,
  QrCode,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { formatBRL } from '../services/deterministicEngine';
import type {
  CatalogItem,
  DemoQrShortcut,
  EventBlueprint,
  SponsorQuota,
} from '../types/participant';

interface ScannerQrScreenProps {
  blueprint: EventBlueprint;
  isOffline: boolean;
  globalOptOut: boolean;
  onOpenItemDetail: (item: CatalogItem) => void;
  onOpenDossier: (item: CatalogItem) => void;
  onOpenMaskedChat: (item: CatalogItem) => void;
  onReserveServiceTicket: (sponsorId: string, serviceName: string, itemTitle?: string) => void;
  onCheckInGate: (code: string) => void;
  onActivateSponsorQr: (
    sponsor: SponsorQuota,
    consentContact: boolean,
    consentPriorityOffer: boolean
  ) => void;
}

export const ScannerQrScreen: React.FC<ScannerQrScreenProps> = ({
  blueprint,
  isOffline,
  globalOptOut,
  onOpenItemDetail,
  onOpenDossier,
  onOpenMaskedChat,
  onReserveServiceTicket,
  onCheckInGate,
  onActivateSponsorQr,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraState, setCameraState] = useState<'iniciando' | 'ativa' | 'simulada'>('iniciando');

  const [scannedItem, setScannedItem] = useState<CatalogItem | null>(null);
  const [scannedSponsor, setScannedSponsor] = useState<SponsorQuota | null>(null);
  const [checkInConfirmation, setCheckInConfirmation] = useState<string | null>(null);

  // LGPD estrita: nenhuma caixa pré-marcada
  const [consentContact, setConsentContact] = useState(false);
  const [consentOffer, setConsentOffer] = useState(false);
  const [sponsorSuccess, setSponsorSuccess] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let active = true;

    async function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (active) setCameraState('simulada');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraState('ativa');
      } catch {
        if (active) setCameraState('simulada');
      }
    }

    void initCamera();

    return () => {
      active = false;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Limpa folhas abertas ao mudar de vertical
  useEffect(() => {
    setScannedItem(null);
    setScannedSponsor(null);
    setCheckInConfirmation(null);
    setSponsorSuccess(null);
  }, [blueprint.id]);

  const handleShortcutScan = (shortcut: DemoQrShortcut) => {
    setSponsorSuccess(null);
    setCheckInConfirmation(null);

    if (shortcut.kind === 'item' && shortcut.itemId) {
      const found = blueprint.catalog.find((c) => c.id === shortcut.itemId) ?? null;
      setScannedSponsor(null);
      setScannedItem(found);
      return;
    }

    if (shortcut.kind === 'patrocinador' && shortcut.sponsorId) {
      const sp = blueprint.sponsors.find((s) => s.id === shortcut.sponsorId) ?? blueprint.sponsors[0];
      setScannedItem(null);
      setConsentContact(false);
      setConsentOffer(false);
      setScannedSponsor(sp);
      return;
    }

    if (shortcut.kind === 'portaria') {
      setScannedItem(null);
      setScannedSponsor(null);
      onCheckInGate(shortcut.code);
      setCheckInConfirmation(
        `Check-in confirmado (${shortcut.code}). Modo "No Evento Ao Vivo" ativado com tempos de fila em tempo real.`
      );
    }
  };

  const handleConfirmSponsorConsent = () => {
    if (!scannedSponsor || (!consentContact && !consentOffer)) return;
    onActivateSponsorQr(scannedSponsor, consentContact, consentOffer);
    setSponsorSuccess(
      isOffline
        ? `Benefício do ${scannedSponsor.name} salvo no aparelho · aguardando rede para envio.`
        : `Benefício do ${scannedSponsor.name} ativado com consentimento LGPD registrado.`
    );
    setScannedSponsor(null);
  };

  const techSponsor = blueprint.sponsors[1];

  return (
    <div className="px-3.5 pt-3 pb-24 space-y-3.5">
      {/* Visor de Câmera / Mira QR Esmeralda */}
      <section className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-sm relative">
        <div className="relative aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
          {cameraState === 'ativa' ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/60 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-white/10 text-emerald-400 flex items-center justify-center mb-2">
                <Camera className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-white">
                Visor Inteligente de QR Code Ativo
              </p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-[240px]">
                Câmera indisponível neste navegador — use qualquer um dos 4 atalhos de leitura real abaixo.
              </p>
            </div>
          )}

          {/* Mira Esmeralda animada */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-48 h-48 relative">
              <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
              <div className="absolute inset-x-3 top-2 h-0.5 bg-emerald-400/90 shadow-[0_0_12px_#10B981] animate-scanline" />
            </div>
          </div>

          <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[11px] text-white/90 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-xl">
            <span>Aponte para QR de {blueprint.terminology.locationNoun.toLowerCase()}, patrocinador ou portaria</span>
            <span className="font-mono text-emerald-300 shrink-0 ml-2">
              {cameraState === 'ativa' ? 'Câmera Ao Vivo' : 'Modo Visor'}
            </span>
          </div>
        </div>
      </section>

      {/* Confirmação de check-in ou benefício */}
      {checkInConfirmation && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 p-3.5 flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200 leading-relaxed">
            {checkInConfirmation}
          </p>
        </div>
      )}

      {sponsorSuccess && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 p-3.5 flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200 leading-relaxed">
            {sponsorSuccess}
          </p>
        </div>
      )}

      {/* 4 Atalhos de Leitura Rápida (Demo) */}
      <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-3.5 space-y-2.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Leitura Rápida de Demonstração · {blueprint.shortName}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Simule o escaneamento imediato de placas, estandes, patrocinadores e portaria
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {blueprint.demoQrs.map((qr) => (
            <button
              key={qr.id}
              type="button"
              onClick={() => handleShortcutScan(qr)}
              className="w-full min-h-[56px] p-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    qr.kind === 'patrocinador'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      : qr.kind === 'portaria'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                  }`}
                >
                  {qr.kind === 'portaria' ? (
                    <MapPin className="w-5 h-5" />
                  ) : qr.kind === 'patrocinador' ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <QrCode className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {qr.label}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {qr.subtitle}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                Ler QR
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Folha Inferior Imediata — QR de Item Lido */}
      {scannedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl p-4 space-y-3.5">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  QR identificado · {scannedItem.locationCode} · {scannedItem.maskedCode}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {scannedItem.title}
                </h3>
                <p className="text-sm font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200 mt-0.5">
                  {formatBRL(scannedItem.priceBRL, false)}
                  {scannedItem.priceSuffix ?? ''} ·{' '}
                  <span className="font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {scannedItem.benchmarkNote}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScannedItem(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Fechar leitura"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = scannedItem;
                  setScannedItem(null);
                  onOpenDossier(target);
                }}
                className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <FileCheck2 className="w-4 h-4 text-emerald-600" />
                <span>Dossiê / Laudo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = scannedItem;
                  setScannedItem(null);
                  onOpenMaskedChat(target);
                }}
                className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <MessageSquareLock className="w-4 h-4 text-sky-600" />
                <span>Chat Mascarado</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onReserveServiceTicket(techSponsor.id, techSponsor.serviceTitle, scannedItem.title);
                  setScannedItem(null);
                  setCheckInConfirmation(
                    `Senha reservada para ${techSponsor.serviceTitle} referente a ${scannedItem.title}. Acompanhe na aba Perfil.`
                  );
                }}
                className="min-h-[48px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/50 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Ticket className="w-4 h-4" />
                <span>Fila Digital ({techSponsor.queueWaitMinutes} min)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = scannedItem;
                  setScannedItem(null);
                  onOpenItemDetail(target);
                }}
                className="min-h-[48px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ver Detalhes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Folha Inferior — Consentimento LGPD Granular para QR de Patrocinador */}
      {scannedSponsor && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl p-4 space-y-3.5">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  Consentimento LGPD Granular · Cota {scannedSponsor.tier}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {scannedSponsor.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {scannedSponsor.headlineBenefit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScannedSponsor(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700"
                aria-label="Fechar consentimento"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {globalOptOut && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/50 p-3 text-xs text-rose-800 dark:text-rose-200">
                Seu Opt-Out Global está ativo. Ao marcar e confirmar abaixo, você autoriza apenas este benefício pontual.
              </div>
            )}

            <div className="space-y-2.5">
              <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentOffer}
                  onChange={(e) => setConsentOffer(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-emerald-600 rounded"
                />
                <span className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  Autorizo receber a proposta de <strong>{scannedSponsor.serviceTitle}</strong> dentro do aplicativo durante o evento.
                </span>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentContact}
                  onChange={(e) => setConsentContact(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-emerald-600 rounded"
                />
                <span className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  Autorizo o especialista de <strong>{scannedSponsor.name}</strong> a me atender via chat protegido (posso revogar em 1 toque no Perfil).
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScannedSponsor(null)}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Agora não
              </button>
              <button
                type="button"
                disabled={!consentContact && !consentOffer}
                onClick={handleConfirmSponsorConsent}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold"
              >
                Confirmar consentimento e ativar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
