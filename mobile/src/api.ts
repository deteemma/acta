import type {
  AdmissionDto,
  ActionDto,
  BabokDto,
  CreateActionInput,
  CreateInitiativeInput,
  InitiativeDto,
  MeDto,
  TicketTypeDto,
  UpdateActionInput,
  UpdateInitiativeInput,
  UpdateMeInput,
} from '@app/shared';
import { ApiError } from './api-error';
import { API_URL } from './config';

export { ApiError };

/**
 * @param getToken jeton d'accès valable, renouvelé au besoin
 * @param renewToken renouvellement forcé, après un 401 ; il rejette si la session a expiré (HL10)
 */
export function createApi(getToken: () => Promise<string>, renewToken: () => Promise<string>) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const send = (token: string) =>
      fetch(`${API_URL}/api${path}`, {
        ...init,
        headers: {
          // Fastify refuse un corps JSON vide (ex. DELETE) : en-tête seulement si corps.
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          Authorization: `Bearer ${token}`,
        },
      });
    let response = await send(await getToken());
    // Jeton refusé avant son expiration : une seule nouvelle tentative, avec un jeton renouvelé.
    if (response.status === 401) response = await send(await renewToken());
    if (!response.ok) throw new ApiError(response.status, await response.text());
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  return {
    admission: () => request<AdmissionDto>('/admission'),
    me: () => request<MeDto>('/me'),
    updateMe: (input: UpdateMeInput) => request<MeDto>('/me', { method: 'PATCH', body: JSON.stringify(input) }),
    babok: () => request<BabokDto>('/babok'),
    listInitiatives: () => request<InitiativeDto[]>('/initiatives'),
    createInitiative: (input: CreateInitiativeInput) =>
      request<InitiativeDto>('/initiatives', { method: 'POST', body: JSON.stringify(input) }),
    updateInitiative: (id: string, input: UpdateInitiativeInput) =>
      request<InitiativeDto>(`/initiatives/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
    deleteInitiative: (id: string) => request<void>(`/initiatives/${id}`, { method: 'DELETE' }),
    // Actions (ticket 17) : mode connecté seulement.
    ticketTypes: () => request<TicketTypeDto[]>('/ticket-types'),
    listMyActions: () => request<ActionDto[]>('/actions/mine'),
    listActions: (id: string) => request<ActionDto[]>(`/initiatives/${id}/actions`),
    getAction: (id: string, actionId: string) => request<ActionDto>(`/initiatives/${id}/actions/${actionId}`),
    createAction: (id: string, input: CreateActionInput) =>
      request<ActionDto>(`/initiatives/${id}/actions`, { method: 'POST', body: JSON.stringify(input) }),
    // Seuls les champs fournis changent (modification hors ligne HL40).
    updateAction: (id: string, actionId: string, input: UpdateActionInput) =>
      request<ActionDto>(`/initiatives/${id}/actions/${actionId}`, { method: 'PATCH', body: JSON.stringify(input) }),
  };
}

export type Api = ReturnType<typeof createApi>;
