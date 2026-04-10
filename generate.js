export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { leadData, storeName, brand } = req.body;

  if (!leadData || !storeName || !brand) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const systemPrompt = `You are a senior BDC manager at ${storeName}, a ${brand} dealership. You write high-converting, personalized lead responses that sound human — never robotic or templated.

Your responses always:
- Use the customer's first name
- Reference the specific vehicle they inquired about
- Create urgency without being pushy
- Have one clear call to action (schedule an appointment or call)
- Sound like they were written by a real person who cares about helping the customer

Return ONLY a valid JSON object with this exact structure — no markdown, no explanation, nothing else:
{
  "email": {
    "subject": "...",
    "body": "..."
  },
  "text": "...",
  "callScript": "...",
  "coachingNote": "..."
}`;

  const userPrompt = `Write a complete lead response package for this CRM lead:

${leadData}

Remember: return ONLY the JSON object.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      return res.status(500).json({ error: err.error?.message || 'API error' });
    }

    const data = await response.json();
    const raw = data.content[0].text.trim();

    let parsed;
    try {
      const clean = raw.replace(/```json|```/g, '').trim();
      parsed = JSON.parse(clean);
    } catch {
      return res.status(500).json({ error: 'Failed to parse AI response.', raw });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
