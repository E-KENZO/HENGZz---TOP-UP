/**
 * E-KENZO Roblox username lookup Worker
 * Deploy this file as the Cloudflare Worker source for:
 * jn-roblox-lookup.azhary01966.workers.dev
 * Website calls POST /lookup with JSON { "username": "RobloxName" }.
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
  'Content-Type': 'application/json; charset=utf-8'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS_HEADERS });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (url.pathname !== '/lookup') return json({ success: false, message: 'Not found. Use POST /lookup.' }, 404);
    if (request.method !== 'POST') return json({ success: false, message: 'Method not allowed. Use POST.' }, 405);

    try {
      const body = await request.json();
      const username = String(body.username || body.userName || '').trim();
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
        return json({ success: false, message: 'Please enter a valid Roblox username (3–20 characters).' }, 400);
      }

      const userResponse = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
      });
      if (!userResponse.ok) return json({ success: false, message: 'Roblox user lookup is temporarily unavailable.' }, 502);
      const userPayload = await userResponse.json();
      const user = userPayload.data && userPayload.data[0];
      if (!user) return json({ success: false, message: 'Roblox username was not found.' }, 404);

      let avatarUrl = '';
      const avatarEndpoint = new URL('https://thumbnails.roblox.com/v1/users/avatar-headshot');
      avatarEndpoint.search = new URLSearchParams({
        userIds: String(user.id), size: '150x150', format: 'Png', isCircular: 'false'
      }).toString();
      const avatarResponse = await fetch(avatarEndpoint.toString(), { headers: { 'Accept': 'application/json' } });
      if (avatarResponse.ok) {
        const avatarPayload = await avatarResponse.json();
        avatarUrl = avatarPayload.data?.[0]?.imageUrl || '';
      }

      return json({
        success: true,
        user: {
          id: user.id,
          username: user.name,
          displayName: user.displayName || user.name,
          avatarUrl
        }
      });
    } catch (error) {
      return json({ success: false, message: 'Unable to process the Roblox lookup request.' }, 500);
    }
  }
};
