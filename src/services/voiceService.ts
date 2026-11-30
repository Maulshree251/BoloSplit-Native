import type { VoiceCommandRequest, VoiceIngestResponse } from '../types/models';
import { toLocalISOString } from '../utils/date';
import type { APIClient } from './apiClient';

/**
 * Networking service for POST /voice/audio and POST /voice/text.
 */
export class VoiceService {
  private readonly apiClient: APIClient;

  constructor(apiClient: APIClient) {
    this.apiClient = apiClient;
  }

  sendVoiceAudio(fileUri: string, groupId?: string | null): Promise<VoiceIngestResponse> {
    const fields: Record<string, string> = {
      client_timestamp_iso: toLocalISOString(),
    };
    if (groupId) {
      fields.group_id = groupId;
    }

    return this.apiClient.uploadAudio<VoiceIngestResponse>('/voice/audio', fileUri, fields);
  }

  sendVoiceText(text: string, groupId?: string | null): Promise<VoiceIngestResponse> {
    const payload: VoiceCommandRequest = {
      text,
      client_timestamp_iso: toLocalISOString(),
      group_id: groupId ?? null,
    };

    return this.apiClient.request<VoiceIngestResponse>('/voice/text', {
      method: 'POST',
      body: payload,
    });
  }
}
