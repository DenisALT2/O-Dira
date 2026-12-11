/**
 * Serverless Function: /api/turn-credentials
 *
 * Generates ephemeral Cloudflare Realtime TURN credentials (including
 * `turns:turn.cloudflare.com:443?transport=tcp` for strict corporate/school NATs)
 * reading `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_API_TOKEN` strictly on the server.
 * Falls back to `stun:stun.cloudflare.com:3478` when env vars are not configured.
 */

export interface IceServerEntry {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface TurnCredentialsResponse {
  iceServers: IceServerEntry[];
  provider: 'cloudflare-turn' | 'cloudflare-stun-fallback';
  ttlSec: number;
}

const FALLBACK_STUN: TurnCredentialsResponse = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
  provider: 'cloudflare-stun-fallback',
  ttlSec: 3600,
};

interface ServerlessReq {
  method?: string;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

export default async function handler(
  req: ServerlessReq,
  res: ServerlessRes
): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim();

  if (!keyId || !apiToken) {
    res.status(200).json(FALLBACK_STUN);
    return;
  }

  try {
    const ttl = 3600;
    const cfRes = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl }),
      }
    );

    if (!cfRes.ok) {
      res.status(200).json(FALLBACK_STUN);
      return;
    }

    const data = (await cfRes.json()) as { iceServers?: IceServerEntry[] };
    const servers = Array.isArray(data.iceServers) && data.iceServers.length > 0
      ? data.iceServers
      : FALLBACK_STUN.iceServers;

    const payload: TurnCredentialsResponse = {
      iceServers: servers,
      provider: 'cloudflare-turn',
      ttlSec: ttl,
    };
    res.status(200).json(payload);
  } catch {
    res.status(200).json(FALLBACK_STUN);
  }
}
