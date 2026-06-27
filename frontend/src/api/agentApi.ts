/**
 * agentApi.ts – API client for the pydantic-ai agent endpoint.
 *
 * The agent accepts a free-text command and returns a human-friendly
 * German confirmation of what it did. Uses the shared Axios client so
 * the Bearer JWT is attached automatically.
 *
 * Note: the agent is stateless – each request is self-contained.
 */
import apiClient from './client';

/**
 * Send a natural language command to the inventory agent.
 * POST /api/agent/command → { command } → { response }
 *
 * @param command - Free-text command, e.g. "Ich habe 1L Milch gekauft."
 * @returns The agent's German confirmation string.
 */
export async function sendAgentCommand(command: string): Promise<string> {
  const { data } = await apiClient.post<{ response: string }>('/api/agent/command', { command });
  return data.response;
}
