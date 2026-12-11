export type VerticalId = 'arena-auto' | 'summit-saas' | 'expo-morar' | 'agrotech-campo';

export type GeofenceMode = 'pre-evento' | 'ao-vivo';

export type UserRoleMode = 'visitante' | 'expositor';

export type ThemeMode = 'claro' | 'auditorio';

export type VisitorTab = 'explorar' | 'mapa' | 'scanner' | 'copiloto' | 'perfil';

export type ExhibitorTab = 'negociacoes' | 'escanear' | 'estande';

export type ZoneColorKey = 'azul' | 'laranja' | 'verde' | 'ouro';

export type AiEngineSource = 'gemini' | 'local';

export interface MapCoordinate {
  x: number; // 0..1000 SVG coordinate space
  y: number; // 0..640 SVG coordinate space
}

export interface EventZone {
  id: ZoneColorKey;
  name: string;
  shortLabel: string;
  description: string;
  rect: { x: number; y: number; width: number; height: number };
  accentHex: string;
  softBgHex: string;
}

export interface ZonePoi {
  id: string;
  name: string;
  kind: 'patrocinador' | 'alimentacao' | 'banheiro' | 'saida' | 'portaria';
  zoneId: ZoneColorKey | 'central';
  coord: MapCoordinate;
  waitMinutes?: number;
  sponsorId?: string;
  serviceLabel?: string;
}

export interface SponsorQuota {
  id: string;
  name: string;
  tier: 'Master' | 'Ouro' | 'Técnico' | 'Garantia';
  serviceTitle: string;
  headlineBenefit: string;
  maxLimitBRL?: number;
  defaultRateMonthlyPct?: number;
  queueWaitMinutes: number;
  poiId: string;
  cascadeTriggerLabel: string;
}

export interface DossierCheckItem {
  label: string;
  status: 'aprovado' | 'atencao';
  detail: string;
}

export interface CatalogItem {
  id: string;
  verticalId: VerticalId;
  title: string;
  subtitle: string;
  category: string;
  priceBRL: number;
  priceSuffix?: string; // e.g., '' or '/mês'
  benchmarkValueBRL: number; // FIPE or market average
  benchmarkNote: string; // e.g., '6,8% abaixo da Tabela FIPE' or 'Payback em 4 meses'
  locationCode: string; // e.g., 'Vaga B-14' or 'Estande A-08'
  maskedCode: string; // e.g., 'Placa R*G-4*82' or 'Homologação #BR-904'
  zoneId: ZoneColorKey;
  coord: MapCoordinate;
  imageUrl?: string;
  visualAccent: string;
  visualSpecs: string[];
  studioCaption: string;
  liveVenueCaption: string;
  isLiveOnVenue: boolean;
  verifiedDossier: boolean;
  specialDeal: boolean;
  sponsorBenefit: string;
  exhibitorName: string;
  exhibitorAdvisor: string;
  maskedPhoneLabel: string;
  highlights: string[];
  dossierScore: number;
  dossierCode: string;
  dossierChecklist: DossierCheckItem[];
  guardianSummaryPoints: string[];
}

export interface QuickDemoAudio {
  id: string;
  label: string;
  durationSec: number;
  transcript: string;
}

export interface DemoQrShortcut {
  id: string;
  label: string;
  subtitle: string;
  kind: 'item' | 'patrocinador' | 'portaria';
  itemId?: string;
  sponsorId?: string;
  code: string;
}

export interface EventBlueprint {
  id: VerticalId;
  eventName: string;
  shortName: string;
  sectorLabel: string;
  venueName: string;
  cityState: string;
  dateRangeLabel: string;
  officialUrl: string;
  accentColorHex: string;
  accentSoftClass: string;
  accentTextClass: string;
  accentBgClass: string;
  maxSliderPrice: number;
  sliderStep: number;
  defaultDownPaymentPct: number;
  termOptionsMonths: number[];
  terminology: {
    itemSingular: string;
    itemPlural: string;
    dossierName: string;
    locationNoun: string;
    deliveryActionLabel: string;
    insuranceLabel: string;
    warrantyLabel: string;
    escrowTitle: string;
    simulatorTitle: string;
  };
  categories: string[];
  zones: EventZone[];
  userStartPos: MapCoordinate;
  centralPois: ZonePoi[];
  sponsors: SponsorQuota[];
  catalog: CatalogItem[];
  copilotChips: string[];
  demoAudios: QuickDemoAudio[];
  demoQrs: DemoQrShortcut[];
}

export interface PreApprovalRecord {
  id: string;
  verticalId: VerticalId;
  sponsorId: string;
  sponsorName: string;
  approvedAmountBRL: number;
  monthlyRatePct: number;
  termMonths: number;
  estimatedInstallmentBRL: number;
  protocol: string;
  createdAtIso: string;
  itemId?: string;
  itemTitle?: string;
  syncStatus: 'sincronizado' | 'offline_pendente';
}

export interface EscrowContract {
  id: string;
  verticalId: VerticalId;
  itemId: string;
  itemTitle: string;
  exhibitorName: string;
  totalValueBRL: number;
  escrowDepositBRL: number;
  includeInsurance: boolean;
  warrantyPlan: 'nenhuma' | '90-dias' | '1-ano';
  protocol: string;
  status: 'garantia_ativa' | 'entrega_agendada' | 'concluido';
  createdAtIso: string;
  scheduledDelivery?: {
    dateBR: string;
    period: 'Manhã (09h–12h)' | 'Tarde (13h–17h)' | 'Noite (18h–20h)';
    location: string;
    notes?: string;
  };
  syncStatus: 'sincronizado' | 'offline_pendente';
}

export interface ServiceTicket {
  id: string;
  verticalId: VerticalId;
  sponsorId: string;
  serviceName: string;
  ticketCode: string;
  waitMinutes: number;
  status: 'aguardando' | 'chamado' | 'concluido';
  itemTitle?: string;
  createdAtIso: string;
  syncStatus: 'sincronizado' | 'offline_pendente';
}

export interface MaskedMessage {
  id: string;
  itemId: string;
  sender: 'participante' | 'expositor' | 'especialista_master';
  senderName: string;
  text: string;
  timestampIso: string;
  isVoiceNote?: boolean;
  voiceDurationSec?: number;
}

export interface SoftHandoffOffer {
  id: string;
  verticalId: VerticalId;
  fromSponsorName: string;
  toSponsorId: string;
  toSponsorName: string;
  toSponsorTier: string;
  title: string;
  description: string;
  benefitHighlight: string;
  createdAtIso: string;
  status: 'pendente' | 'aceito' | 'recusado';
}

export interface ZonePushAlert {
  id: string;
  title: string;
  message: string;
  zoneName: string;
  sponsorName: string;
  targetItemId?: string;
  targetPoiId?: string;
  createdAtIso: string;
}

export interface UtilityPin {
  label: string;
  coord: MapCoordinate;
  savedAtIso: string;
}

export interface ExhibitorDeal {
  id: string;
  verticalId: VerticalId;
  itemId: string;
  itemTitle: string;
  visitorCode: string;
  visitorName: string;
  visitorCity: string;
  stage: 'novo_interesse' | 'em_negociacao' | 'proposta_fechamento' | 'negocio_fechado';
  leadScore: number;
  exhibitorLinkProtected: boolean;
  lastVoiceSummary?: string;
  updatedAtIso: string;
  cascadeTriggered: boolean;
  syncStatus: 'sincronizado' | 'offline_pendente';
}

export interface CopilotActionCard {
  id: string;
  type: 'item' | 'rota_mapa' | 'pre_aprovacao' | 'fila_digital' | 'qualificacao_lgpd';
  title: string;
  subtitle: string;
  ctaLabel: string;
  itemId?: string;
  sponsorId?: string;
  serviceName?: string;
  estimatedAmountBRL?: number;
  completed?: boolean;
}

export interface CopilotMessage {
  id: string;
  sender: 'usuario' | 'copiloto';
  text: string;
  timestampIso: string;
  isVoiceNote?: boolean;
  voiceDurationSec?: number;
  engineSource?: AiEngineSource;
  actions?: CopilotActionCard[];
}

export interface BridgeEvent {
  id: string;
  idempotencyKey: string;
  timestampIso: string;
  direction: 'participante_para_patrocinador' | 'patrocinador_para_participante';
  verticalId: VerticalId;
  channel:
    | 'Audiência ao Vivo'
    | 'Top Buscas & Oportunidades'
    | 'Tela Agora (Lead Quente)'
    | 'Distribuição em Cascata'
    | 'Governança LGPD'
    | 'Fila Digital de Serviços'
    | 'Push de Zona';
  title: string;
  detail: string;
  privacyTag: 'Anônimo Agregado' | 'Consentimento LGPD OK' | 'Bloqueio LGPD Ativo';
  leadScore?: number;
  status: 'entregue' | 'bloqueado_lgpd' | 'bloqueado_antifadiga' | 'offline_pendente';
}

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  createdAtIso: string;
  summary: string;
  eventPayload: Omit<BridgeEvent, 'status'>;
}

export interface CuratorFilterResult {
  category?: string;
  maxPriceBRL?: number;
  onlyLive?: boolean;
  onlyVerified?: boolean;
  onlySpecialDeal?: boolean;
  onlySponsorBenefit?: boolean;
  querySummary: string;
  matchedItemIds: string[];
  matchScores: Record<string, number>;
  engineSource: AiEngineSource;
}

export interface ParticipantState {
  activeVerticalId: VerticalId;
  geofenceMode: GeofenceMode;
  roleMode: UserRoleMode;
  themeMode: ThemeMode;
  isOffline: boolean;
  participantName: string;
  participantCredentialCode: string;
  originCity: string;
  favoritesByVertical: Record<VerticalId, string[]>;
  utilityPinByVertical: Record<VerticalId, UtilityPin | null>;
  preApprovals: PreApprovalRecord[];
  escrowContracts: EscrowContract[];
  serviceTickets: ServiceTicket[];
  maskedChats: Record<string, MaskedMessage[]>;
  sponsorConsents: Record<string, boolean>; // sponsorId -> allowed
  globalOptOut: boolean;
  lastPushTimestampIso: string | null;
  pendingSoftHandoff: SoftHandoffOffer | null;
  activeZonePush: ZonePushAlert | null;
  exhibitorDeals: ExhibitorDeal[];
  liveOverrideByItem: Record<string, boolean>;
  copilotHistoryByVertical: Record<VerticalId, CopilotMessage[]>;
  bridgeEvents: BridgeEvent[];
  offlineQueue: OfflineQueueItem[];
}
