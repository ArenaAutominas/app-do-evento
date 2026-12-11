import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Compass,
  Map as MapIcon,
  QrCode,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { EVENT_BLUEPRINTS } from './blueprints/eventBlueprints';
import { CopilotoIaScreen } from './components/CopilotoIaScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExhibitorModeView } from './components/ExhibitorModeView';
import { ExplorarScreen } from './components/ExplorarScreen';
import { ItemDetailModal } from './components/ItemDetailModal';
import { MapaEventoScreen } from './components/MapaEventoScreen';
import { MaskedChatModal } from './components/MaskedChatModal';
import { PerfilParticipanteScreen } from './components/PerfilParticipanteScreen';
import { ScannerQrScreen } from './components/ScannerQrScreen';
import { ScheduleClosingModal } from './components/ScheduleClosingModal';
import { TopHeader } from './components/TopHeader';
import { VerificationDossierModal } from './components/VerificationDossierModal';
import {
  computeLeadScore,
  formatBRL,
  generateProtocol,
  simulateFinancing,
} from './services/deterministicEngine';
import {
  createBridgeEventRecord,
  flushOfflineQueue,
  loadParticipantState,
  saveParticipantState,
} from './services/eventBridgeBus';
import type {
  BridgeEvent,
  CatalogItem,
  CopilotMessage,
  EscrowContract,
  ExhibitorDeal,
  ExhibitorTab,
  GeofenceMode,
  MaskedMessage,
  ParticipantState,
  PreApprovalRecord,
  ServiceTicket,
  SponsorQuota,
  UserRoleMode,
  UtilityPin,
  VerticalId,
  VisitorTab,
} from './types/participant';

export default function App() {
  const [state, setState] = useState<ParticipantState>(() => loadParticipantState());
  const [visitorTab, setVisitorTab] = useState<VisitorTab>('explorar');
  const [exhibitorTab, setExhibitorTab] = useState<ExhibitorTab>('negociacoes');
  const [focusedMapItemId, setFocusedMapItemId] = useState<string | null>(null);

  // Modais universais
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [dossierItem, setDossierItem] = useState<CatalogItem | null>(null);
  const [chatItem, setChatItem] = useState<CatalogItem | null>(null);
  const [scheduleContract, setScheduleContract] = useState<EscrowContract | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const blueprint = EVENT_BLUEPRINTS[state.activeVerticalId];

  // Persistência automática em localStorage (evento_participante_state_v1)
  useEffect(() => {
    saveParticipantState(state);
  }, [state]);

  // Sincronização do tema claro (Pavilhão) / escuro (Auditório) no <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.themeMode === 'auditorio') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.themeMode]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  const emitEvent = (
    prev: ParticipantState,
    payload: Omit<BridgeEvent, 'id' | 'timestampIso' | 'status'>,
    explicitStatus?: BridgeEvent['status']
  ): ParticipantState => {
    const { event, queueItem } = createBridgeEventRecord(payload, prev.isOffline, explicitStatus);
    const nextQueue =
      queueItem && !prev.offlineQueue.some((q) => q.idempotencyKey === queueItem.idempotencyKey)
        ? [queueItem, ...prev.offlineQueue]
        : prev.offlineQueue;
    return {
      ...prev,
      bridgeEvents: [event, ...prev.bridgeEvents].slice(0, 80),
      offlineQueue: nextQueue,
    };
  };

  const favoritesForVertical = state.favoritesByVertical[blueprint.id] ?? [];

  const liveItemsCount = useMemo(
    () =>
      blueprint.catalog.filter((i) =>
        typeof state.liveOverrideByItem[i.id] === 'boolean'
          ? state.liveOverrideByItem[i.id]
          : i.isLiveOnVenue
      ).length,
    [blueprint.catalog, state.liveOverrideByItem]
  );

  const minQueueWaitMin = useMemo(() => {
    const waits = blueprint.sponsors.map((s) => s.queueWaitMinutes);
    return Math.min(...waits, 2);
  }, [blueprint.sponsors]);

  // Handlers globais
  const handleChangeVertical = (verticalId: VerticalId) => {
    const nextBp = EVENT_BLUEPRINTS[verticalId];
    setFocusedMapItemId(null);
    setDetailItem(null);
    setDossierItem(null);
    setChatItem(null);
    setScheduleContract(null);

    setState((prev) =>
      emitEvent(
        {
          ...prev,
          activeVerticalId: verticalId,
          activeZonePush: null,
          pendingSoftHandoff: null,
        },
        {
          idempotencyKey: `vertical-${verticalId}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId,
          channel: 'Audiência ao Vivo',
          title: `Vertical alternada para ${nextBp.shortName}`,
          detail: `Vitrine, mapa, Copiloto IA e cotas sincronizados com ${nextBp.venueName}.`,
          privacyTag: 'Anônimo Agregado',
        }
      )
    );
    showToast(`Evento alternado para ${nextBp.shortName}`);
  };

  const handleToggleGeofence = (mode: GeofenceMode) => {
    setState((prev) =>
      emitEvent(
        { ...prev, geofenceMode: mode },
        {
          idempotencyKey: `geo-${prev.activeVerticalId}-${mode}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Audiência ao Vivo',
          title:
            mode === 'ao-vivo'
              ? 'Participante entrou no perímetro (No Evento Ao Vivo)'
              : 'Participante em modo Pré-Evento',
          detail: `Origem agregada: ${prev.originCity} · Sem identificação pessoal.`,
          privacyTag: 'Anônimo Agregado',
        }
      )
    );
  };

  const handleToggleRole = (role: UserRoleMode) => {
    setState((prev) => ({ ...prev, roleMode: role }));
    showToast(
      role === 'expositor'
        ? 'Modo Expositor ativo · Operação comercial do estande'
        : 'Modo Visitante ativo'
    );
  };

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'claro' ? 'auditorio' : 'claro',
    }));
  };

  const handleToggleOffline = () => {
    setState((prev) => {
      if (prev.isOffline) {
        const queuedCount = prev.offlineQueue.length;
        const synced = flushOfflineQueue(prev);
        showToast(
          queuedCount > 0
            ? `Conexão restaurada! ${queuedCount} ${queuedCount === 1 ? 'ação sincronizada' : 'ações sincronizadas'} sem duplicidade.`
            : 'Conexão restaurada · Sincronização ao vivo ativa.'
        );
        return synced;
      }
      showToast('Modo Offline ativado · Ações salvas localmente para envio automático.');
      return { ...prev, isOffline: true };
    });
  };

  const handleToggleFavorite = (item: CatalogItem) => {
    setState((prev) => {
      const current = prev.favoritesByVertical[item.verticalId] ?? [];
      const exists = current.includes(item.id);
      const nextFavs = exists
        ? current.filter((id) => id !== item.id)
        : [...current, item.id];

      const updated: ParticipantState = {
        ...prev,
        favoritesByVertical: {
          ...prev.favoritesByVertical,
          [item.verticalId]: nextFavs,
        },
      };

      return emitEvent(updated, {
        idempotencyKey: `fav-${item.id}-${exists ? 'rem' : 'add'}-${Date.now()}`,
        direction: 'participante_para_patrocinador',
        verticalId: item.verticalId,
        channel: 'Top Buscas & Oportunidades',
        title: exists ? `Removido dos favoritos: ${item.title}` : `Favorito salvo: ${item.title}`,
        detail: `Categoria ${item.category} · Faixa ${formatBRL(item.priceBRL, false)} (sinal agregado).`,
        privacyTag: 'Anônimo Agregado',
      });
    });
  };

  const handleSearchLogged = (query: string, matchCount: number) => {
    setState((prev) =>
      emitEvent(prev, {
        idempotencyKey: `search-${prev.activeVerticalId}-${Date.now()}`,
        direction: 'participante_para_patrocinador',
        verticalId: prev.activeVerticalId,
        channel: 'Top Buscas & Oportunidades',
        title: `Intenção curada pela IA (${matchCount} resultados)`,
        detail: `Busca agregada: “${query.slice(0, 90)}” · Sem dados pessoais.`,
        privacyTag: 'Anônimo Agregado',
      })
    );
  };

  const handleFocusItemOnMap = (item: CatalogItem) => {
    setDetailItem(null);
    setFocusedMapItemId(item.id);
    setVisitorTab('mapa');
  };

  const handleSaveUtilityPin = (pin: UtilityPin) => {
    setState((prev) => ({
      ...prev,
      utilityPinByVertical: {
        ...prev.utilityPinByVertical,
        [prev.activeVerticalId]: pin,
      },
    }));
    showToast('Pino salvo no mapa com segurança.');
  };

  const handleClearUtilityPin = () => {
    setState((prev) => ({
      ...prev,
      utilityPinByVertical: {
        ...prev.utilityPinByVertical,
        [prev.activeVerticalId]: null,
      },
    }));
  };

  const handleReserveServiceTicket = (
    sponsorId: string,
    serviceName: string,
    itemTitle?: string
  ) => {
    const sponsor = blueprint.sponsors.find((s) => s.id === sponsorId) ?? blueprint.sponsors[1];
    const code = `${sponsor.tier.slice(0, 1).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

    setState((prev) => {
      const ticket: ServiceTicket = {
        id: `tkt-${Date.now()}`,
        verticalId: prev.activeVerticalId,
        sponsorId: sponsor.id,
        serviceName,
        ticketCode: code,
        waitMinutes: sponsor.queueWaitMinutes,
        status: 'aguardando',
        itemTitle,
        createdAtIso: new Date().toISOString(),
        syncStatus: prev.isOffline ? 'offline_pendente' : 'sincronizado',
      };

      const nextState: ParticipantState = {
        ...prev,
        serviceTickets: [ticket, ...prev.serviceTickets],
      };

      return emitEvent(nextState, {
        idempotencyKey: `ticket-${code}`,
        direction: 'participante_para_patrocinador',
        verticalId: prev.activeVerticalId,
        channel: 'Fila Digital de Serviços',
        title: `Senha ${code} reservada · ${serviceName}`,
        detail: `${sponsor.name} · Espera estimada ${sponsor.queueWaitMinutes} min${itemTitle ? ` (${itemTitle})` : ''}.`,
        privacyTag: 'Consentimento LGPD OK',
      });
    });

    showToast(`Senha ${code} reservada em ${serviceName}! Acompanhe no Perfil.`);
  };

  const handleIssuePreApproval = (params: {
    sponsorId: string;
    amountBRL: number;
    termMonths?: number;
    monthlyRatePct?: number;
    installmentBRL?: number;
    item?: CatalogItem;
  }) => {
    const sponsor = blueprint.sponsors.find((s) => s.id === params.sponsorId) ?? blueprint.sponsors[0];
    const rate = params.monthlyRatePct ?? sponsor.defaultRateMonthlyPct ?? 1.29;
    const term =
      params.termMonths ?? blueprint.termOptionsMonths[blueprint.termOptionsMonths.length - 1] ?? 48;
    const sim = simulateFinancing(params.amountBRL, params.amountBRL, 0, term, rate);
    const installment = params.installmentBRL ?? sim.monthlyInstallmentBRL;
    const protocol = generateProtocol('PRE');

    setState((prev) => {
      const record: PreApprovalRecord = {
        id: `pre-${Date.now()}`,
        verticalId: prev.activeVerticalId,
        sponsorId: sponsor.id,
        sponsorName: sponsor.name,
        approvedAmountBRL: params.amountBRL,
        monthlyRatePct: rate,
        termMonths: term,
        estimatedInstallmentBRL: installment,
        protocol,
        createdAtIso: new Date().toISOString(),
        itemId: params.item?.id,
        itemTitle: params.item?.title,
        syncStatus: prev.isOffline ? 'offline_pendente' : 'sincronizado',
      };

      const leadScore = computeLeadScore({
        isLiveOnVenue: prev.geofenceMode === 'ao-vivo',
        hasPreApproval: true,
        hasEscrowOrReservation: prev.escrowContracts.length > 0,
        favoritesCount: (prev.favoritesByVertical[prev.activeVerticalId] ?? []).length,
        qrScansCount: 1,
        chatInteractionsCount: Object.keys(prev.maskedChats).length,
        explicitLgpdConsent: !prev.globalOptOut,
      });

      const nextState: ParticipantState = {
        ...prev,
        preApprovals: [record, ...prev.preApprovals],
        sponsorConsents: { ...prev.sponsorConsents, [sponsor.id]: true },
      };

      return emitEvent(nextState, {
        idempotencyKey: `pre-${protocol}`,
        direction: 'participante_para_patrocinador',
        verticalId: prev.activeVerticalId,
        channel: 'Tela Agora (Lead Quente)',
        title: `Pré-Aprovação ${protocol} · ${formatBRL(params.amountBRL, false)}`,
        detail: `${sponsor.name} · ${term}x de ${formatBRL(installment)} · Origem: ${prev.originCity}.`,
        privacyTag: prev.globalOptOut ? 'Bloqueio LGPD Ativo' : 'Consentimento LGPD OK',
        leadScore,
      });
    });

    showToast(`Pré-aprovação ${protocol} emitida no seu Perfil!`);
  };

  const handleCreateEscrowContract = (params: {
    item: CatalogItem;
    depositBRL: number;
    includeInsurance: boolean;
    warrantyPlan: EscrowContract['warrantyPlan'];
    consentCascade: boolean;
  }): EscrowContract => {
    const protocol = generateProtocol('ESC');
    const newContract: EscrowContract = {
      id: `esc-${Date.now()}`,
      verticalId: params.item.verticalId,
      itemId: params.item.id,
      itemTitle: params.item.title,
      exhibitorName: params.item.exhibitorName,
      totalValueBRL: params.item.priceBRL,
      escrowDepositBRL: params.depositBRL,
      includeInsurance: params.includeInsurance,
      warrantyPlan: params.warrantyPlan,
      protocol,
      status: 'garantia_ativa',
      createdAtIso: new Date().toISOString(),
      syncStatus: state.isOffline ? 'offline_pendente' : 'sincronizado',
    };

    setState((prev) => {
      const leadScore = computeLeadScore({
        isLiveOnVenue: prev.geofenceMode === 'ao-vivo',
        hasPreApproval: prev.preApprovals.length > 0,
        hasEscrowOrReservation: true,
        favoritesCount: (prev.favoritesByVertical[prev.activeVerticalId] ?? []).length,
        qrScansCount: 1,
        chatInteractionsCount: Object.keys(prev.maskedChats).length,
        explicitLgpdConsent: params.consentCascade && !prev.globalOptOut,
      });

      const nextState: ParticipantState = {
        ...prev,
        escrowContracts: [newContract, ...prev.escrowContracts],
      };

      return emitEvent(nextState, {
        idempotencyKey: `escrow-${protocol}`,
        direction: 'participante_para_patrocinador',
        verticalId: params.item.verticalId,
        channel: 'Distribuição em Cascata',
        title: `Escrow ${protocol} ativado · ${params.item.title}`,
        detail: params.consentCascade
          ? `Sinal blindado ${formatBRL(params.depositBRL, false)} · Cascata acionada para Seguro/Garantia com vínculo protegido do expositor.`
          : `Sinal blindado ${formatBRL(params.depositBRL, false)} · Sem envio de cascata (preferência do participante).`,
        privacyTag: params.consentCascade ? 'Consentimento LGPD OK' : 'Anônimo Agregado',
        leadScore: params.consentCascade ? leadScore : undefined,
      });
    });

    showToast(`Contrato protegido ${protocol} criado! Veja no seu Perfil.`);
    return newContract;
  };

  const handleConfirmScheduleDelivery = (
    contractId: string,
    schedule: NonNullable<EscrowContract['scheduledDelivery']>
  ) => {
    setState((prev) => {
      const target = prev.escrowContracts.find((c) => c.id === contractId);
      const nextContracts = prev.escrowContracts.map((c) =>
        c.id === contractId
          ? { ...c, status: 'entrega_agendada' as const, scheduledDelivery: schedule }
          : c
      );
      return emitEvent(
        { ...prev, escrowContracts: nextContracts },
        {
          idempotencyKey: `sched-${contractId}-${schedule.dateBR}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Distribuição em Cascata',
          title: `Conclusão agendada · ${target?.itemTitle ?? 'Contrato Escrow'}`,
          detail: `${schedule.dateBR} (${schedule.period}) · ${schedule.location}.`,
          privacyTag: 'Consentimento LGPD OK',
        }
      );
    });
    showToast(`Agendamento confirmado para ${schedule.dateBR}!`);
  };

  const handleSendMaskedMessage = (item: CatalogItem, text: string) => {
    const userMsg: MaskedMessage = {
      id: `mm-u-${Date.now()}`,
      itemId: item.id,
      sender: 'participante',
      senderName: `${state.participantName} (Telefone Oculto)`,
      text,
      timestampIso: new Date().toISOString(),
    };

    const autoReply: MaskedMessage = {
      id: `mm-e-${Date.now() + 1}`,
      itemId: item.id,
      sender: 'expositor',
      senderName: `${item.exhibitorAdvisor} · ${item.exhibitorName}`,
      text: `Recebi sua mensagem aqui em ${item.locationCode}! Sim, estamos com condição ativa de evento e aceitamos fechamento protegido (Escrow). Quer passar aqui ou simular com o patrocinador?`,
      timestampIso: new Date(Date.now() + 800).toISOString(),
    };

    setState((prev) => ({
      ...prev,
      maskedChats: {
        ...prev.maskedChats,
        [item.id]: [...(prev.maskedChats[item.id] ?? []), userMsg, autoReply],
      },
    }));
  };

  const handleSummonMasterSpecialist = (item: CatalogItem) => {
    const master = blueprint.sponsors[0];
    const specialistMsg: MaskedMessage = {
      id: `mm-sp-${Date.now()}`,
      itemId: item.id,
      sender: 'especialista_master',
      senderName: `Especialista · ${master.name}`,
      text: `Olá! Entrei na conversa a pedido do participante. Para ${item.title}, conseguimos ${master.headlineBenefit} mantendo o vínculo comercial de ${item.exhibitorName} 100% protegido.`,
      timestampIso: new Date().toISOString(),
    };

    setState((prev) => {
      const leadScore = computeLeadScore({
        isLiveOnVenue: prev.geofenceMode === 'ao-vivo',
        hasPreApproval: prev.preApprovals.length > 0,
        hasEscrowOrReservation: prev.escrowContracts.length > 0,
        favoritesCount: (prev.favoritesByVertical[prev.activeVerticalId] ?? []).length,
        qrScansCount: 1,
        chatInteractionsCount: 2,
        explicitLgpdConsent: !prev.globalOptOut,
      });

      return emitEvent(
        {
          ...prev,
          maskedChats: {
            ...prev.maskedChats,
            [item.id]: [...(prev.maskedChats[item.id] ?? []), specialistMsg],
          },
        },
        {
          idempotencyKey: `summon-${item.id}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: item.verticalId,
          channel: 'Tela Agora (Lead Quente)',
          title: `Especialista acionado no Chat Mascarado · ${item.title}`,
          detail: `${master.name} entrou no atendimento com telefone do participante oculto.`,
          privacyTag: 'Consentimento LGPD OK',
          leadScore,
        }
      );
    });
  };

  const handleCheckInGate = (code: string) => {
    setState((prev) =>
      emitEvent(
        { ...prev, geofenceMode: 'ao-vivo' },
        {
          idempotencyKey: `checkin-${code}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Audiência ao Vivo',
          title: `Check-in QR Portaria confirmado (${code})`,
          detail: `Geofencing alterado para No Evento Ao Vivo · Origem agregada: ${prev.originCity}.`,
          privacyTag: 'Anônimo Agregado',
        }
      )
    );
  };

  const handleActivateSponsorQr = (
    sponsor: SponsorQuota,
    consentContact: boolean,
    consentPriorityOffer: boolean
  ) => {
    setState((prev) => {
      const leadScore = computeLeadScore({
        isLiveOnVenue: prev.geofenceMode === 'ao-vivo',
        hasPreApproval: prev.preApprovals.length > 0,
        hasEscrowOrReservation: prev.escrowContracts.length > 0,
        favoritesCount: (prev.favoritesByVertical[prev.activeVerticalId] ?? []).length,
        qrScansCount: 2,
        chatInteractionsCount: Object.keys(prev.maskedChats).length,
        explicitLgpdConsent: consentContact || consentPriorityOffer,
      });

      return emitEvent(
        {
          ...prev,
          sponsorConsents: { ...prev.sponsorConsents, [sponsor.id]: true },
        },
        {
          idempotencyKey: `qr-sp-${sponsor.id}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Tela Agora (Lead Quente)',
          title: `QR de Patrocinador lido · ${sponsor.name}`,
          detail: `Consentimento explícito (Oferta: ${consentPriorityOffer ? 'Sim' : 'Não'}, Contato: ${consentContact ? 'Sim' : 'Não'}).`,
          privacyTag: 'Consentimento LGPD OK',
          leadScore,
        }
      );
    });
  };

  const handleAppendCopilotMessages = (msgs: CopilotMessage[]) => {
    setState((prev) => ({
      ...prev,
      copilotHistoryByVertical: {
        ...prev.copilotHistoryByVertical,
        [prev.activeVerticalId]: [
          ...(prev.copilotHistoryByVertical[prev.activeVerticalId] ?? []),
          ...msgs,
        ],
      },
    }));
  };

  const handleResetCopilotConversation = () => {
    const welcomeMsg: CopilotMessage = {
      id: `welcome-${Date.now()}`,
      sender: 'copiloto',
      text: `Olá! Sou o Copiloto IA do ${blueprint.shortName}. Pode perguntar por texto ou áudio — eu lembro do contexto da nossa conversa para comparar opções, simular parcelas e traçar seu roteiro.`,
      timestampIso: new Date().toISOString(),
      engineSource: 'local',
    };
    setState((prev) => ({
      ...prev,
      copilotHistoryByVertical: {
        ...prev.copilotHistoryByVertical,
        [prev.activeVerticalId]: [welcomeMsg],
      },
    }));
    showToast('Nova conversa iniciada com o Copiloto IA.');
  };

  const handleMarkCopilotActionCompleted = (messageId: string, actionId: string) => {
    setState((prev) => {
      const history = prev.copilotHistoryByVertical[prev.activeVerticalId] ?? [];
      const updated = history.map((m) =>
        m.id === messageId && m.actions
          ? {
              ...m,
              actions: m.actions.map((a) =>
                a.id === actionId ? { ...a, completed: true } : a
              ),
            }
          : m
      );
      return {
        ...prev,
        copilotHistoryByVertical: {
          ...prev.copilotHistoryByVertical,
          [prev.activeVerticalId]: updated,
        },
      };
    });
  };

  const handleSendQualifiedLeadFromCopilot = (sponsorId: string, notes: string) => {
    const sponsor = blueprint.sponsors.find((s) => s.id === sponsorId) ?? blueprint.sponsors[0];
    setState((prev) => {
      const leadScore = computeLeadScore({
        isLiveOnVenue: prev.geofenceMode === 'ao-vivo',
        hasPreApproval: prev.preApprovals.length > 0,
        hasEscrowOrReservation: prev.escrowContracts.length > 0,
        favoritesCount: (prev.favoritesByVertical[prev.activeVerticalId] ?? []).length,
        qrScansCount: 1,
        chatInteractionsCount: 2,
        explicitLgpdConsent: true,
      });

      return emitEvent(
        {
          ...prev,
          sponsorConsents: { ...prev.sponsorConsents, [sponsor.id]: true },
        },
        {
          idempotencyKey: `qual-${sponsor.id}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Tela Agora (Lead Quente)',
          title: `Lead Qualificado (20s) enviado para ${sponsor.name}`,
          detail: `${notes} · Cidade: ${prev.originCity}.`,
          privacyTag: 'Consentimento LGPD OK',
          leadScore,
        }
      );
    });
    showToast(`Perfil qualificado enviado para ${sponsor.name} com consentimento LGPD.`);
  };

  const handleChangeOriginCity = (city: string) => {
    setState((prev) =>
      emitEvent(
        { ...prev, originCity: city },
        {
          idempotencyKey: `city-${city}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Audiência ao Vivo',
          title: `Origem geográfica atualizada: ${city}`,
          detail: 'Dado enviado exclusivamente de forma estatística agregada.',
          privacyTag: 'Anônimo Agregado',
        }
      )
    );
  };

  const handleToggleSponsorConsent = (sponsorId: string) => {
    const sponsor = blueprint.sponsors.find((s) => s.id === sponsorId);
    setState((prev) => {
      const nextVal = !(prev.sponsorConsents[sponsorId] !== false);
      return emitEvent(
        {
          ...prev,
          sponsorConsents: { ...prev.sponsorConsents, [sponsorId]: nextVal },
        },
        {
          idempotencyKey: `consent-${sponsorId}-${nextVal}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Governança LGPD',
          title: nextVal
            ? `Permissão ativada: ${sponsor?.name ?? sponsorId}`
            : `Permissão revogada: ${sponsor?.name ?? sponsorId}`,
          detail: 'Sincronizado imediatamente com as regras de disparo do patrocinador.',
          privacyTag: nextVal ? 'Consentimento LGPD OK' : 'Bloqueio LGPD Ativo',
        }
      );
    });
  };

  const handleToggleGlobalOptOut = () => {
    setState((prev) => {
      const nextOptOut = !prev.globalOptOut;
      return emitEvent(
        {
          ...prev,
          globalOptOut: nextOptOut,
          activeZonePush: nextOptOut ? null : prev.activeZonePush,
          pendingSoftHandoff: nextOptOut ? null : prev.pendingSoftHandoff,
        },
        {
          idempotencyKey: `optout-${nextOptOut}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Governança LGPD',
          title: nextOptOut
            ? 'Opt-Out Global Ativado — Bloqueio imediato em todas as cotas'
            : 'Opt-Out Global Desativado pelo participante',
          detail: nextOptOut
            ? 'Pushes de zona e Soft Handoffs bloqueados em tempo real.'
            : 'Comunicações voltaram a seguir as chaves individuais por patrocinador.',
          privacyTag: nextOptOut ? 'Bloqueio LGPD Ativo' : 'Consentimento LGPD OK',
        }
      );
    });
  };

  // Handlers do Modo Expositor
  const handleAdvanceDealStage = (
    dealId: string,
    stage: ExhibitorDeal['stage'],
    voiceSummary?: string,
    triggerCascade?: boolean
  ) => {
    setState((prev) => {
      const target = prev.exhibitorDeals.find((d) => d.id === dealId);
      if (!target) return prev;

      const updatedDeals = prev.exhibitorDeals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              stage,
              lastVoiceSummary: voiceSummary ?? d.lastVoiceSummary,
              updatedAtIso: new Date().toISOString(),
              cascadeTriggered: Boolean(triggerCascade || d.cascadeTriggered),
              syncStatus: prev.isOffline ? ('offline_pendente' as const) : ('sincronizado' as const),
            }
          : d
      );

      const stageText =
        stage === 'negocio_fechado'
          ? 'Negócio Fechado'
          : stage === 'proposta_fechamento'
            ? 'Proposta em Fechamento'
            : 'Em Negociação';

      return emitEvent(
        { ...prev, exhibitorDeals: updatedDeals },
        {
          idempotencyKey: `deal-${dealId}-${stage}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: target.verticalId,
          channel: triggerCascade ? 'Distribuição em Cascata' : 'Tela Agora (Lead Quente)',
          title: `Expositor avançou para "${stageText}" · ${target.itemTitle}`,
          detail: triggerCascade
            ? `Gatilho enviado à Distribuição em Cascata com vínculo comercial protegido (${target.visitorName}).`
            : `Atualização de etapa registrada para ${target.visitorName}.`,
          privacyTag: 'Consentimento LGPD OK',
          leadScore: target.leadScore,
        }
      );
    });

    showToast(
      triggerCascade
        ? 'Etapa atualizada e Cascata de Patrocinadores disparada!'
        : 'Negociação atualizada.'
    );
  };

  const handleSendQuickMaskedReplyFromExhibitor = (itemId: string, replyText: string) => {
    const item = blueprint.catalog.find((c) => c.id === itemId);
    const msg: MaskedMessage = {
      id: `mm-ex-${Date.now()}`,
      itemId,
      sender: 'expositor',
      senderName: `${item?.exhibitorAdvisor ?? 'Expositor'} · ${item?.exhibitorName ?? blueprint.shortName}`,
      text: replyText,
      timestampIso: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      maskedChats: {
        ...prev.maskedChats,
        [itemId]: [...(prev.maskedChats[itemId] ?? []), msg],
      },
    }));
    showToast('Resposta enviada no Chat Mascarado do visitante.');
  };

  const handleRegisterScannedVisitor = (visitor: {
    name: string;
    code: string;
    city: string;
    itemId: string;
  }) => {
    const item = blueprint.catalog.find((c) => c.id === visitor.itemId) ?? blueprint.catalog[0];
    const newDeal: ExhibitorDeal = {
      id: `deal-${Date.now()}`,
      verticalId: blueprint.id,
      itemId: item.id,
      itemTitle: item.title,
      visitorCode: visitor.code,
      visitorName: visitor.name,
      visitorCity: visitor.city,
      stage: 'em_negociacao',
      leadScore: 86,
      exhibitorLinkProtected: true,
      updatedAtIso: new Date().toISOString(),
      cascadeTriggered: false,
      syncStatus: state.isOffline ? 'offline_pendente' : 'sincronizado',
    };

    setState((prev) =>
      emitEvent(
        { ...prev, exhibitorDeals: [newDeal, ...prev.exhibitorDeals] },
        {
          idempotencyKey: `scan-vis-${visitor.code}-${Date.now()}`,
          direction: 'participante_para_patrocinador',
          verticalId: blueprint.id,
          channel: 'Tela Agora (Lead Quente)',
          title: `Credencial ${visitor.code} lida no estande`,
          detail: `${visitor.name} (${visitor.city}) interessado em ${item.title} · Consentimento LGPD registrado.`,
          privacyTag: 'Consentimento LGPD OK',
          leadScore: 86,
        }
      )
    );
  };

  const handleToggleItemLiveStatus = (item: CatalogItem) => {
    setState((prev) => {
      const curr =
        typeof prev.liveOverrideByItem[item.id] === 'boolean'
          ? prev.liveOverrideByItem[item.id]
          : item.isLiveOnVenue;
      return {
        ...prev,
        liveOverrideByItem: { ...prev.liveOverrideByItem, [item.id]: !curr },
      };
    });
  };

  const handleRespondSoftHandoff = (accept: boolean) => {
    const offer = state.pendingSoftHandoff;
    if (!offer) return;
    setState((prev) =>
      emitEvent(
        {
          ...prev,
          pendingSoftHandoff: null,
          sponsorConsents: accept
            ? { ...prev.sponsorConsents, [offer.toSponsorId]: true }
            : prev.sponsorConsents,
        },
        {
          idempotencyKey: `handoff-resp-${offer.id}-${accept}`,
          direction: 'participante_para_patrocinador',
          verticalId: prev.activeVerticalId,
          channel: 'Distribuição em Cascata',
          title: accept
            ? `Soft Handoff aceito: ${offer.toSponsorName}`
            : `Soft Handoff recusado: ${offer.toSponsorName}`,
          detail: accept
            ? 'Proposta liberada com consentimento explícito LGPD.'
            : 'Recusa registrada; nenhum dado foi compartilhado.',
          privacyTag: accept ? 'Consentimento LGPD OK' : 'Bloqueio LGPD Ativo',
        }
      )
    );
    showToast(
      accept
        ? `Oferta de ${offer.toSponsorName} aceita!`
        : 'Convite recusado com privacidade preservada.'
    );
  };

  return (
    <div className="min-h-screen bg-[#E9EFF6] dark:bg-[#04070E] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Container Responsivo: 100% nativo no mobile, viewport mobile centralizado em desktop */}
      <div className="lg:py-4 lg:px-6 lg:flex lg:items-start lg:justify-center">
        {/* Viewport do App do Participante */}
        <div className="w-full lg:w-[460px] lg:shrink-0 min-h-screen lg:min-h-[calc(100vh-2rem)] lg:max-h-[calc(100vh-2rem)] lg:rounded-[34px] lg:border lg:border-white/90 dark:lg:border-white/15 lg:shadow-2xl bg-[#F4F7FB] dark:bg-[#070B14] flex flex-col relative lg:overflow-hidden">
          <TopHeader
            blueprint={blueprint}
            geofenceMode={state.geofenceMode}
            roleMode={state.roleMode}
            themeMode={state.themeMode}
            isOffline={state.isOffline}
            offlineQueueCount={state.offlineQueue.length}
            liveItemsCount={liveItemsCount}
            minQueueWaitMin={minQueueWaitMin}
            activeZonePush={state.activeZonePush}
            pendingSoftHandoff={state.pendingSoftHandoff}
            onChangeVertical={handleChangeVertical}
            onToggleGeofence={handleToggleGeofence}
            onToggleRole={handleToggleRole}
            onToggleTheme={handleToggleTheme}
            onToggleOffline={handleToggleOffline}
            onDismissZonePush={() => setState((prev) => ({ ...prev, activeZonePush: null }))}
            onRouteFromZonePush={(push) => {
              setState((prev) => ({ ...prev, activeZonePush: null, roleMode: 'visitante' }));
              if (push.targetItemId) setFocusedMapItemId(push.targetItemId);
              setVisitorTab('mapa');
            }}
            onSilenceNotifications={() => {
              handleToggleGlobalOptOut();
              showToast('Notificações silenciadas via Opt-Out Global LGPD.');
            }}
            onRespondSoftHandoff={handleRespondSoftHandoff}
          />

          {/* Toast flutuante discreto */}
          {toastMessage && (
            <div className="fixed lg:absolute bottom-24 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-sm rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-xl text-center">
              {toastMessage}
            </div>
          )}

          {/* Conteúdo rolável da tela ativa */}
          <main className="flex-1 overflow-y-auto">
            <ErrorBoundary fallbackTitle="Erro na tela ativa">
              {state.roleMode === 'expositor' ? (
                <ExhibitorModeView
                  blueprint={blueprint}
                  activeTab={exhibitorTab}
                  deals={state.exhibitorDeals}
                  liveOverrides={state.liveOverrideByItem}
                  isOffline={state.isOffline}
                  onAdvanceDealStage={handleAdvanceDealStage}
                  onSendQuickMaskedReply={handleSendQuickMaskedReplyFromExhibitor}
                  onRegisterScannedVisitor={handleRegisterScannedVisitor}
                  onToggleItemLiveStatus={handleToggleItemLiveStatus}
                />
              ) : visitorTab === 'explorar' ? (
                <ExplorarScreen
                  blueprint={blueprint}
                  geofenceMode={state.geofenceMode}
                  favorites={favoritesForVertical}
                  liveOverrides={state.liveOverrideByItem}
                  isOffline={state.isOffline}
                  onToggleFavorite={handleToggleFavorite}
                  onSelectItem={setDetailItem}
                  onFocusItemOnMap={handleFocusItemOnMap}
                  onSearchLogged={handleSearchLogged}
                />
              ) : visitorTab === 'mapa' ? (
                <MapaEventoScreen
                  blueprint={blueprint}
                  favorites={favoritesForVertical}
                  focusedItemId={focusedMapItemId}
                  utilityPin={state.utilityPinByVertical[blueprint.id]}
                  isOffline={state.isOffline}
                  onSelectItem={setDetailItem}
                  onFocusItem={setFocusedMapItemId}
                  onSaveUtilityPin={handleSaveUtilityPin}
                  onClearUtilityPin={handleClearUtilityPin}
                  onReserveServiceTicket={(spId, svcName) =>
                    handleReserveServiceTicket(spId, svcName)
                  }
                />
              ) : visitorTab === 'scanner' ? (
                <ScannerQrScreen
                  blueprint={blueprint}
                  isOffline={state.isOffline}
                  globalOptOut={state.globalOptOut}
                  onOpenItemDetail={setDetailItem}
                  onOpenDossier={setDossierItem}
                  onOpenMaskedChat={setChatItem}
                  onReserveServiceTicket={handleReserveServiceTicket}
                  onCheckInGate={handleCheckInGate}
                  onActivateSponsorQr={handleActivateSponsorQr}
                />
              ) : visitorTab === 'copiloto' ? (
                <CopilotoIaScreen
                  blueprint={blueprint}
                  messages={state.copilotHistoryByVertical[blueprint.id] ?? []}
                  favorites={favoritesForVertical}
                  isOffline={state.isOffline}
                  onAppendMessages={handleAppendCopilotMessages}
                  onResetConversation={handleResetCopilotConversation}
                  onMarkActionCompleted={handleMarkCopilotActionCompleted}
                  onOpenItem={setDetailItem}
                  onOpenRouteOnMap={() => setVisitorTab('mapa')}
                  onRunQuickPreApproval={(sponsorId, amountBRL, itemId) => {
                    const item = blueprint.catalog.find((c) => c.id === itemId);
                    handleIssuePreApproval({ sponsorId, amountBRL, item });
                  }}
                  onReserveServiceTicket={(spId, svc) => handleReserveServiceTicket(spId, svc)}
                  onSendQualifiedLeadWithLgpd={handleSendQualifiedLeadFromCopilot}
                />
              ) : (
                <PerfilParticipanteScreen
                  blueprint={blueprint}
                  participantName={state.participantName}
                  credentialCode={state.participantCredentialCode}
                  originCity={state.originCity}
                  favorites={favoritesForVertical}
                  preApprovals={state.preApprovals}
                  escrowContracts={state.escrowContracts}
                  serviceTickets={state.serviceTickets}
                  sponsorConsents={state.sponsorConsents}
                  globalOptOut={state.globalOptOut}
                  isOffline={state.isOffline}
                  onChangeOriginCity={handleChangeOriginCity}
                  onQuickPreApproveMaster={() =>
                    handleIssuePreApproval({
                      sponsorId: blueprint.sponsors[0].id,
                      amountBRL:
                        blueprint.sponsors[0].maxLimitBRL ?? blueprint.catalog[0].priceBRL,
                    })
                  }
                  onOpenScheduleModal={setScheduleContract}
                  onOpenItem={setDetailItem}
                  onToggleSponsorConsent={handleToggleSponsorConsent}
                  onToggleGlobalOptOut={handleToggleGlobalOptOut}
                />
              )}
            </ErrorBoundary>
          </main>

          {/* Barra Inferior Thumb-Zone (5 abas Visitante com QR Esmeralda central OU 3 abas Expositor) */}
          <nav
            aria-label="Navegação principal"
            className="fixed lg:sticky bottom-0 inset-x-0 z-30 bg-white/92 dark:bg-slate-950/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-2 pb-[env(safe-area-inset-bottom)]"
          >
            {state.roleMode === 'visitante' ? (
              <div className="grid grid-cols-5 items-center h-[68px]">
                <button
                  type="button"
                  onClick={() => setVisitorTab('explorar')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    visitorTab === 'explorar'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Compass className="w-5 h-5" />
                  <span>Explorar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisitorTab('mapa')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    visitorTab === 'mapa'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <MapIcon className="w-5 h-5" />
                  <span>Mapa</span>
                </button>

                {/* Botão Central Destacado em Esmeralda: Ler QR */}
                <div className="flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setVisitorTab('scanner')}
                    className={`-mt-4 w-14 h-14 rounded-2xl flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 ${
                      visitorTab === 'scanner'
                        ? 'bg-emerald-700 text-white ring-4 ring-emerald-500/25'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30'
                    }`}
                    aria-label="Ler QR Code"
                  >
                    <QrCode className="w-6 h-6" />
                    <span className="text-[9px] font-bold leading-none mt-0.5">Ler QR</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setVisitorTab('copiloto')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    visitorTab === 'copiloto'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Sparkles className="w-5 h-5" />
                  <span>Copiloto IA</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisitorTab('perfil')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors relative ${
                    visitorTab === 'perfil'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <User className="w-5 h-5" />
                  <span>Perfil</span>
                  {state.serviceTickets.some(
                    (t) => t.verticalId === blueprint.id && t.status === 'chamado'
                  ) && (
                    <span className="absolute top-1.5 right-4 w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 items-center h-[68px]">
                <button
                  type="button"
                  onClick={() => setExhibitorTab('negociacoes')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    exhibitorTab === 'negociacoes'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Briefcase className="w-5 h-5" />
                  <span>Negociações</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExhibitorTab('escanear')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    exhibitorTab === 'escanear'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <QrCode className="w-5 h-5" />
                  <span>Escanear Visitante</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExhibitorTab('estande')}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    exhibitorTab === 'estande'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Store className="w-5 h-5" />
                  <span>Meu Estande</span>
                </button>
              </div>
            )}
          </nav>
        </div>
      </div>

      {/* Os 4 Modais Universais de Decisão e Fechamento Seguro */}
      {detailItem && (
        <ErrorBoundary fallbackTitle="Erro nos detalhes da oferta">
          <ItemDetailModal
            item={detailItem}
            blueprint={blueprint}
            isOffline={state.isOffline}
            onClose={() => setDetailItem(null)}
            onOpenMap={handleFocusItemOnMap}
            onOpenDossier={(item) => setDossierItem(item)}
            onOpenChat={(item) => setChatItem(item)}
            onPreApprove={(params) => handleIssuePreApproval(params)}
            onCreateEscrow={handleCreateEscrowContract}
            onScheduleContract={(contract) => {
              setDetailItem(null);
              setScheduleContract(contract);
            }}
          />
        </ErrorBoundary>
      )}

      {dossierItem && (
        <ErrorBoundary fallbackTitle="Erro no Dossiê Verificado">
          <VerificationDossierModal
            item={dossierItem}
            blueprint={blueprint}
            isOffline={state.isOffline}
            onClose={() => setDossierItem(null)}
          />
        </ErrorBoundary>
      )}

      {chatItem && (
        <ErrorBoundary fallbackTitle="Erro no Chat Mascarado">
          <MaskedChatModal
            item={chatItem}
            blueprint={blueprint}
            messages={state.maskedChats[chatItem.id] ?? []}
            isOffline={state.isOffline}
            onClose={() => setChatItem(null)}
            onSendMessage={handleSendMaskedMessage}
            onSummonMasterSpecialist={handleSummonMasterSpecialist}
          />
        </ErrorBoundary>
      )}

      {scheduleContract && (
        <ErrorBoundary fallbackTitle="Erro no Agendamento Pós-Fechamento">
          <ScheduleClosingModal
            contract={scheduleContract}
            blueprint={blueprint}
            onClose={() => setScheduleContract(null)}
            onConfirmSchedule={handleConfirmScheduleDelivery}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}
