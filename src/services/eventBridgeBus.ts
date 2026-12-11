import { EVENT_BLUEPRINTS, INITIAL_EXHIBITOR_DEALS } from '../blueprints/eventBlueprints';
import type {
  BridgeEvent,
  CopilotMessage,
  OfflineQueueItem,
  ParticipantState,
  VerticalId,
} from '../types/participant';

export const STORAGE_KEY = 'evento_participante_state_v1';

type BridgeListener = (event: BridgeEvent) => void;
const listeners = new Set<BridgeListener>();

export function subscribeBridgeEvents(listener: BridgeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishBridgeEvent(event: BridgeEvent): void {
  listeners.forEach((fn) => fn(event));
}

function createInitialCopilotGreeting(verticalId: VerticalId): CopilotMessage[] {
  const bp = EVENT_BLUEPRINTS[verticalId];
  return [
    {
      id: `greet-${verticalId}`,
      sender: 'copiloto',
      text: `Olá! Sou o seu Copiloto IA no ${bp.eventName}. Posso filtrar ${bp.terminology.itemPlural} pelo que você procura, traçar seu roteiro a pé, simular o ${bp.sponsors[0].name} ou reservar sua senha na fila digital. Fale ou toque em uma sugestão abaixo.`,
      timestampIso: new Date().toISOString(),
      engineSource: 'local',
    },
  ];
}

export function createInitialParticipantState(): ParticipantState {
  const defaultConsents: Record<string, boolean> = {};
  (Object.keys(EVENT_BLUEPRINTS) as VerticalId[]).forEach((vid) => {
    EVENT_BLUEPRINTS[vid].sponsors.forEach((sp, idx) => {
      // Apenas o patrocinador Master e Garantia iniciam autorizados para teste fluido; demais granulares
      defaultConsents[sp.id] = idx === 0 || idx === 3;
    });
  });

  return {
    activeVerticalId: 'arena-auto',
    geofenceMode: 'ao-vivo',
    roleMode: 'visitante',
    themeMode: 'claro',
    isOffline: false,
    participantName: 'Darlan Ferreira',
    participantCredentialCode: 'PART-2026-4819',
    originCity: 'Belo Horizonte, MG',
    favoritesByVertical: {
      'arena-auto': ['auto-1', 'auto-4'],
      'summit-saas': ['saas-1', 'saas-2'],
      'expo-morar': ['imob-1'],
      'agrotech-campo': ['agro-1', 'agro-2'],
    },
    utilityPinByVertical: {
      'arena-auto': null,
      'summit-saas': null,
      'expo-morar': null,
      'agrotech-campo': null,
    },
    preApprovals: [],
    escrowContracts: [],
    serviceTickets: [],
    maskedChats: {
      'auto-1': [
        {
          id: 'msg-init-auto-1',
          itemId: 'auto-1',
          sender: 'expositor',
          senderName: 'Rafael Mendes · Automax',
          text: 'Olá! O VW T-Cross Highline está na Vaga A-12 com laudo cautelar 100% aprovado. Seu telefone permanece protegido neste chat.',
          timestampIso: new Date(Date.now() - 25 * 60000).toISOString(),
        },
      ],
    },
    sponsorConsents: defaultConsents,
    globalOptOut: false,
    lastPushTimestampIso: null,
    pendingSoftHandoff: null,
    activeZonePush: null,
    exhibitorDeals: INITIAL_EXHIBITOR_DEALS,
    liveOverrideByItem: {},
    copilotHistoryByVertical: {
      'arena-auto': createInitialCopilotGreeting('arena-auto'),
      'summit-saas': createInitialCopilotGreeting('summit-saas'),
      'expo-morar': createInitialCopilotGreeting('expo-morar'),
      'agrotech-campo': createInitialCopilotGreeting('agrotech-campo'),
    },
    bridgeEvents: [
      {
        id: 'evt-boot-1',
        idempotencyKey: 'boot-geofence-1',
        timestampIso: new Date(Date.now() - 120000).toISOString(),
        direction: 'participante_para_patrocinador',
        verticalId: 'arena-auto',
        channel: 'Audiência ao Vivo',
        title: 'Participante ativo no Pátio CAMG',
        detail: 'Origem agregada: Belo Horizonte, MG · Modo No Evento Ao Vivo.',
        privacyTag: 'Anônimo Agregado',
        status: 'entregue',
      },
    ],
    offlineQueue: [],
  };
}

export function loadParticipantState(): ParticipantState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialParticipantState();
    const parsed = JSON.parse(raw) as Partial<ParticipantState>;
    const base = createInitialParticipantState();
    return {
      ...base,
      ...parsed,
      favoritesByVertical: { ...base.favoritesByVertical, ...(parsed.favoritesByVertical ?? {}) },
      utilityPinByVertical: { ...base.utilityPinByVertical, ...(parsed.utilityPinByVertical ?? {}) },
      sponsorConsents: { ...base.sponsorConsents, ...(parsed.sponsorConsents ?? {}) },
      copilotHistoryByVertical: {
        ...base.copilotHistoryByVertical,
        ...(parsed.copilotHistoryByVertical ?? {}),
      },
    };
  } catch {
    return createInitialParticipantState();
  }
}

export function saveParticipantState(state: ParticipantState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Armazenamento cheio ou bloqueado — manter em memória sem travar o app
  }
}

export function createBridgeEventRecord(
  payload: Omit<BridgeEvent, 'id' | 'timestampIso' | 'status'>,
  isOffline: boolean,
  explicitStatus?: BridgeEvent['status']
): { event: BridgeEvent; queueItem?: OfflineQueueItem } {
  const nowIso = new Date().toISOString();
  const id = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const status: BridgeEvent['status'] =
    explicitStatus ?? (isOffline ? 'offline_pendente' : 'entregue');

  const event: BridgeEvent = {
    ...payload,
    id,
    timestampIso: nowIso,
    status,
  };

  if (isOffline && status === 'offline_pendente') {
    const queueItem: OfflineQueueItem = {
      id: `q-${id}`,
      idempotencyKey: payload.idempotencyKey,
      createdAtIso: nowIso,
      summary: `${payload.channel}: ${payload.title}`,
      eventPayload: {
        id,
        timestampIso: nowIso,
        ...payload,
      },
    };
    return { event, queueItem };
  }

  publishBridgeEvent(event);
  return { event };
}

/**
 * Sincroniza a fila offline de forma idempotente (nunca duplica pela idempotencyKey).
 */
export function flushOfflineQueue(state: ParticipantState): ParticipantState {
  if (state.offlineQueue.length === 0) {
    return { ...state, isOffline: false };
  }

  const syncedKeys = new Set<string>();
  const updatedEvents: BridgeEvent[] = state.bridgeEvents.map((ev) => {
    if (ev.status === 'offline_pendente') {
      syncedKeys.add(ev.idempotencyKey);
      const delivered: BridgeEvent = { ...ev, status: 'entregue' };
      publishBridgeEvent(delivered);
      return delivered;
    }
    return ev;
  });

  // Garante que qualquer item da fila ausente no log seja entregue uma única vez
  const existingKeys = new Set(updatedEvents.map((e) => e.idempotencyKey));
  const extraDelivered: BridgeEvent[] = [];
  for (const qItem of state.offlineQueue) {
    if (!existingKeys.has(qItem.idempotencyKey) && !syncedKeys.has(qItem.idempotencyKey)) {
      const delivered: BridgeEvent = {
        ...qItem.eventPayload,
        status: 'entregue',
      };
      publishBridgeEvent(delivered);
      extraDelivered.push(delivered);
      existingKeys.add(qItem.idempotencyKey);
    }
  }

  return {
    ...state,
    isOffline: false,
    offlineQueue: [],
    bridgeEvents: [...extraDelivered, ...updatedEvents].slice(0, 80),
    preApprovals: state.preApprovals.map((p) => ({ ...p, syncStatus: 'sincronizado' })),
    escrowContracts: state.escrowContracts.map((c) => ({ ...c, syncStatus: 'sincronizado' })),
    serviceTickets: state.serviceTickets.map((t) => ({ ...t, syncStatus: 'sincronizado' })),
    exhibitorDeals: state.exhibitorDeals.map((d) => ({ ...d, syncStatus: 'sincronizado' })),
  };
}
