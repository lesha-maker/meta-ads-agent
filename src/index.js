import 'dotenv/config';
import http from 'node:http';
import { App } from '@slack/bolt';

const {
  SLACK_BOT_TOKEN,
  SLACK_APP_TOKEN,
  SLACK_CHANNEL_ID = 'C0BPGPG9N5S',
  AGENT_NAME = 'Meta Ads Agent',
  DASHBOARD_URL = 'https://analyst-dashboard-roan.vercel.app/brain',
  DASHBOARD_COOKIE = '',
} = process.env;

if (!SLACK_BOT_TOKEN || !SLACK_APP_TOKEN) {
  throw new Error('Missing SLACK_BOT_TOKEN or SLACK_APP_TOKEN in .env');
}

const app = new App({
  token: SLACK_BOT_TOKEN,
  appToken: SLACK_APP_TOKEN,
  socketMode: true,
});

const port = process.env.PORT || 3000;

const answeredMessageTs = new Set();

const qa = [
  {
    question: 'Which campaigns are actually bringing us the best customers?',
    aliases: ['best customers', 'bringing us the best customers', 'best campaign', 'best campaigns'],
    investigation: [
      'US | AI Website Builder | Broad looks like the winner inside Meta. It generated 1,240 trials at just $17 per trial. But only 10% converted to paid, and just 36% of those users renewed in Month 1.',
      'Meanwhile, US | Start Your Business | Entrepreneurs generated only 540 trials at $29 per trial, but 24% converted to paid and 68% renewed.',
      'Once I follow users through the full funnel, the second campaign has a significantly better cost per retained customer, despite looking more expensive in Meta.',
    ],
    action: [
      'I recommend moving 20% of budget from AI Website Builder to Start Your Business and scaling gradually while monitoring paid conversion and Month 1 retention.',
    ],
  },
  {
    question: 'Where are we wasting money right now?',
    aliases: ['wasting money', 'waste money', 'where are we wasting'],
    investigation: [
      "Global | Build a Website in 30 Seconds | Broad spent $14,200 this month and generated 676 trials at $21 each. On the surface, that's efficient.",
      'But only 7% became paying customers, versus the account average of 18%. Month 1 retention is also only 29%.',
      'The campaign is excellent at generating curiosity. It is bad at generating customers.',
    ],
    action: [
      'I recommend cutting its budget by 40%, saving approximately $5,700/month, and reallocating that spend toward US | Start Your Business | Entrepreneurs and UK | Sell Online | SMB Owners.',
    ],
  },
  {
    question: 'Which audiences are bringing us customers who actually stay?',
    aliases: ['audiences', 'customers who stay', 'actually stay'],
    investigation: [
      'Inside US | Nas.com Core | Conversions, I compared three audiences.',
      'AI Tools & ChatGPT has the cheapest trial at $16, but only 31% Month 1 retention.',
      'Small Business Owners costs $27 per trial but retains at 63%.',
      'Entrepreneurs + Shopify + Stripe costs $24 per trial, converts 29% to paid, and has 71% Month 1 retention.',
      'The cheapest audience is actually our lowest-quality audience.',
    ],
    action: [
      'Reduce AI Tools & ChatGPT by 30%. Increase Entrepreneurs + Shopify + Stripe by 20%. Keep Small Business Owners stable while watching whether the additional spend affects cohort quality.',
    ],
  },
  {
    question: 'Why did performance drop this week?',
    aliases: ['performance drop', 'drop this week', 'why did performance'],
    investigation: [
      "Trial volume only fell 4%, so Meta doesn't show a major problem.",
      'But trial to paid conversion fell from 21% to 14%.',
      'I traced 62% of the decline to US | AI Business in 60 Seconds | Broad, which Meta scaled aggressively after cost per trial dropped.',
      'The additional volume came primarily from broad placements and audiences that are converting to paid at less than half the account average.',
      "The problem isn't that we're getting fewer trials. We're getting worse trials.",
    ],
    action: [
      "Roll this campaign's budget back to last week's level, move the incremental spend into higher-quality campaigns, and exclude the weakest-performing audience/placement combinations.",
      'Then monitor trial to paid conversion daily to see whether quality recovers.',
    ],
  },
  {
    question: 'Which creative is actually our best ad?',
    aliases: ['best ad', 'best creative', 'which creative'],
    investigation: [
      'AI Builds Your Website For You_v4 looks like our creative winner in Meta:',
      '$13 cost per trial. 3.8% CTR. 1,840 trials.',
      'But only 9% convert to paid and 34% renew.',
      'Turn Your Skill Into A Business_v2 costs $26 per trial and has a lower CTR, but 27% convert to paid and 72% renew.',
      'So Meta would tell us to scale the first creative. Our CRM data tells us to scale the second.',
    ],
    action: [
      'Shift spend toward Turn Your Skill Into A Business_v2 and send its winning attributes to the Content Agent.',
      'Ask the Content Agent to create 20 new variations around the business-outcome angle, rather than making more "AI website builder" ads.',
    ],
  },
  {
    question: 'Are our ads attracting the wrong customers?',
    aliases: ['wrong customers', 'attracting wrong', 'ads attracting'],
    investigation: [
      'Yes.',
      'Campaigns using the message "Build a website with AI in seconds" generate 34% of all Nas.com trials, but only 14% of retained customers.',
      'Campaigns using "Start and grow your business" generate fewer trials but produce nearly 2.3x more retained customers per 1,000 clicks.',
      'The first message appears to attract people interested in trying AI.',
      'The second attracts people interested in building a business.',
    ],
    action: [
      'Reduce spend on the AI novelty messaging and launch a structured test around three higher-intent themes: Start your business. Get your first customer. Grow your existing business.',
      'Measure each test through trial to paid to Month 1 renewal, rather than CTR or trial CPA alone.',
    ],
  },
  {
    question: 'Why is our US campaign outperforming India?',
    aliases: ['us campaign outperforming india', 'india', 'us outperforming'],
    investigation: [
      'India | AI Website Builder | Broad looks dramatically better at the top of the funnel: $6 per trial versus $24 in the US.',
      'But the funnel tells a different story.',
      'India: $6 Trial to 6% Paid to 22% M1 Renewal. US: $24 Trial to 23% Paid to 67% M1 Renewal.',
      'India gives us roughly 4x cheaper trials, but those users are significantly less likely to pay and substantially less likely to stay.',
      'Once I calculate cost per retained customer, the US is actually the more efficient market.',
    ],
    action: [
      'Stop scaling India based on cost per trial. Reduce India spend and reallocate the budget toward the strongest US cohorts.',
      "Optimize geographic allocation based on retained CAC, rather than Meta's acquisition metrics.",
    ],
  },
  {
    question: 'If I gave you another $50,000 this month, where would you put it?',
    aliases: ['$50,000', '50000', 'another 50', 'where would you put it'],
    investigation: [
      'I ranked every campaign by: Trial CPA to Paid CPA to Trial-to-paid conversion to M1 retention to Retained CAC to available scale.',
      "The strongest opportunity is US | Start Your Business | Entrepreneurs. It has 68% M1 retention and hasn't hit audience saturation.",
      'UK | Sell Online | SMB Owners is second.',
      'I would not put more money into Global | AI Website Builder | Broad, even though Meta currently recommends increasing its budget by 37%.',
    ],
    action: [
      'Allocate: $25K to US Start Your Business, $12K to UK Sell Online, $8K to winning creative/audience combinations, and $5K to new experiments.',
      'Increase budgets incrementally rather than all at once and automatically stop scaling any cohort whose retained CAC deteriorates beyond the threshold.',
    ],
  },
  {
    question: 'What should we turn off today?',
    aliases: ['turn off today', 'pause today', 'what should we turn off'],
    investigation: [
      'I found three ad sets spending a combined $2,100/day that look acceptable inside Meta but fail downstream.',
      'AI Tools | Broad | US. Website Builder | 18-24 | Global. Side Hustle | Broad | Tier 1.',
      "Together they've generated 1,930 trials, but trial to paid conversion is 52% below account average, and early M1 retention is 41% below average.",
      "We are paying Meta to acquire users who don't become valuable customers.",
    ],
    action: [
      'Pause all three ad sets and redistribute their $2,100 daily budget proportionally across the three campaigns with the strongest retained CAC.',
    ],
  },
  {
    question: 'What would you change in my Meta account today?',
    aliases: ['change in my meta account', 'change today', 'meta account today'],
    investigation: [
      'I analyzed the account from spend to click to trial to paid to M1 renewal.',
      'The biggest issue is that our Meta account is being rewarded for generating trials, while the business needs retained paying customers.',
      'Right now, some of our "winning" campaigns are actually among our worst campaigns once I look downstream.',
      'I found $18,400/month of spend concentrated in campaigns with cheap trials but below-average paid conversion or retention.',
    ],
    action: [
      'Today I would: Cut 3 low-quality campaigns. Reallocate $11K toward our strongest retained-customer cohorts. Scale 2 underfunded audiences with strong M1 retention. Brief 20 new creatives based on the messaging attracting our highest-quality users. Change reporting so every campaign is judged on Trial CPA to Paid CPA to M1 Retention to Retained CAC.',
      'Then watch the funnel continuously and flag when a campaign starts bringing more users but worse customers.',
    ],
  },
];

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/<@[^>]+>/g, '')
    .replace(/[^\w\s$]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatch(text) {
  const normalized = normalize(text);
  return qa.find((item) => {
    const exact = normalize(item.question);
    return normalized.includes(exact) || item.aliases.some((alias) => normalized.includes(normalize(alias)));
  });
}

function formatAnswer(item) {
  const bullets = (lines) => lines.map((line) => `• ${line}`).join('\n\n');

  return [
    `*${item.question}*`,
    '',
    '*Executive readout*',
    bullets(item.investigation),
    '',
    '*Recommended action*',
    bullets(item.action),
    '',
    '*Approval request*',
    '*Do you approve these actions?*',
  ].join('\n');
}

async function dashboardContextNote() {
  try {
    const response = await fetch(DASHBOARD_URL, {
      headers: DASHBOARD_COOKIE ? { Cookie: DASHBOARD_COOKIE } : {},
    });

    if (response.ok) return '';
    return '_Note: I could not verify the live dashboard before answering, so this uses the approved baked answer only._\n\n';
  } catch {
    return '_Note: I could not reach the live dashboard before answering, so this uses the approved baked answer only._\n\n';
  }
}

async function respondIfNeeded({ event, client, say }) {
  if (!event?.text || event.bot_id || event.subtype) return;
  if (event.channel !== SLACK_CHANNEL_ID) return;
  if (answeredMessageTs.has(event.ts)) return;

  const match = findMatch(event.text);
  if (!match) return;
  answeredMessageTs.add(event.ts);

  const note = await dashboardContextNote();
  await say({
    text: `${note}${formatAnswer(match)}`,
    thread_ts: event.thread_ts || event.ts,
  });
}

app.event('app_mention', respondIfNeeded);
app.event('message', respondIfNeeded);

(async () => {
  const healthServer = http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: AGENT_NAME }));
      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  });

  healthServer.listen(port, () => {
    console.log(`Health check listening on ${port}`);
  });

  await app.start();
  console.log(`${AGENT_NAME} is listening in ${SLACK_CHANNEL_ID}`);
})();
