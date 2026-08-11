# Meta Ads Agent Slack Bot

Socket Mode Slack bot for `#meta-ad-agent`.

## Slack App Settings

Enable **Socket Mode** and subscribe to bot events:

- `app_mention`
- `message.groups`

Bot token scopes:

- `app_mentions:read`
- `chat:write`
- `groups:history`
- `groups:read`

If the channel is public instead of private, also subscribe to `message.channels` and add `channels:history` plus `channels:read`.

## Local Setup

```bash
cp .env.example .env
npm install
npm start
```

Put the real `xoxb-...` and `xapp-...` tokens in `.env`.
`DASHBOARD_COOKIE` is optional. If omitted, the bot still answers from the approved baked Q&A set.

Invite the bot to Slack:

```text
/invite @Meta Ads Agent
```

In `#meta-ad-agent`, people can either mention the bot or ask one of the 10 baked questions directly. The bot replies in-thread and always asks for approval before actions.

## Railway Deployment

Create a Railway service from the GitHub repository and set these service variables:

```env
SLACK_BOT_TOKEN=xoxb-...
SLACK_APP_TOKEN=xapp-...
SLACK_CHANNEL_ID=C0BPGPG9N5S
AGENT_NAME=Meta Ads Agent
```

Railway will run `npm start` from `railway.toml`. The service exposes `GET /healthz` for deployment health checks while the Slack bot listens through Socket Mode.
