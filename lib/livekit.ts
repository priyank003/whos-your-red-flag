import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { canSpeak, LOBBY_MS, MAX_SEATS, type HearingSeat } from "./hearing";

/**
 * The voice provider. LiveKit carries the audio; this site only creates the
 * room and signs a pass for each person. Nothing here records anything.
 *
 * Voice is switched on by setting LIVEKIT_URL, LIVEKIT_API_KEY and
 * LIVEKIT_API_SECRET. Without them the feature is hidden.
 */

type VoiceConfig = { url: string; key: string; secret: string };

function config(): VoiceConfig | null {
  const url = process.env.LIVEKIT_URL;
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  return url && key && secret ? { url, key, secret } : null;
}

export function voiceEnabled(): boolean {
  return config() !== null && process.env.COURT_CLOSED !== "1";
}

/** The address browsers connect to. */
export function voiceUrl(): string {
  return config()?.url ?? "";
}

function roomName(id: string): string {
  return `rfb-${id}`;
}

function service(): RoomServiceClient {
  const c = config();
  if (!c) throw new Error("Voice is not configured");
  // The admin API speaks HTTP on the same host the browsers reach over WebSocket.
  return new RoomServiceClient(c.url.replace(/^ws/, "http"), c.key, c.secret);
}

/** Create the room up front. If the provider refuses (plan used up), this throws and no hearing is opened. */
export async function createVoiceRoom(id: string): Promise<void> {
  await service().createRoom({
    name: roomName(id),
    maxParticipants: MAX_SEATS,
    emptyTimeout: Math.round(LOBBY_MS / 1000),
    departureTimeout: 60,
  });
}

/** A pass into one room for one seat. Jurors get a listen-only pass; nobody can publish video. */
export async function voiceToken(id: string, seat: HearingSeat, validForSeconds: number): Promise<string> {
  const c = config();
  if (!c) throw new Error("Voice is not configured");
  const token = new AccessToken(c.key, c.secret, {
    identity: seat.identity,
    name: seat.by,
    attributes: { role: seat.role },
    ttl: Math.max(60, Math.round(validForSeconds)),
  });
  token.addGrant({
    roomJoin: true,
    room: roomName(id),
    canSubscribe: true,
    canPublish: canSpeak(seat.role),
    canPublishSources: [TrackSource.MICROPHONE],
    canPublishData: true,
  });
  return token.toJwt();
}

export async function removeFromVoiceRoom(id: string, identity: string): Promise<void> {
  await service()
    .removeParticipant(roomName(id), identity)
    .catch(() => {});
}

/** End the room for everyone. Safe to call more than once. */
export async function closeVoiceRoom(id: string): Promise<void> {
  await service()
    .deleteRoom(roomName(id))
    .catch(() => {});
}
