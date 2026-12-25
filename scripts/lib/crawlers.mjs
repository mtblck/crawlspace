// crawlers.mjs: the search and AI crawlers the scripts know, in one place. Check
// the operator's own docs before changing a name or a kind.
//
// kind decides how a robots.txt block is graded and how a log line is counted:
//   search         a search engine; blocking it is a P1
//   ai-search      builds the index an AI product cites from
//   ai-user        fetches a page because someone asked an assistant
//   ai-training    collects text to train models
//   control-token  a robots.txt name that never makes requests
// ignoresRobots: the operator says robots.txt may not apply to it.
// logOnly: worth finding in access logs, not listed in the robots.txt table.

export const CRAWLERS = [
  { agent: 'Googlebot', kind: 'search', operator: 'Google' },
  { agent: 'Bingbot', kind: 'search', operator: 'Microsoft' },
  { agent: 'Applebot', kind: 'search', operator: 'Apple' },
  { agent: 'DuckDuckBot', kind: 'search', operator: 'DuckDuckGo' },
  { agent: 'YandexBot', kind: 'search', operator: 'Yandex' },
  { agent: 'OAI-SearchBot', kind: 'ai-search', operator: 'OpenAI' },
  { agent: 'ChatGPT-User', kind: 'ai-user', operator: 'OpenAI', ignoresRobots: true, searchAgent: 'OAI-SearchBot' },
  { agent: 'Claude-SearchBot', kind: 'ai-search', operator: 'Anthropic' },
  { agent: 'Claude-User', kind: 'ai-user', operator: 'Anthropic' },
  { agent: 'PerplexityBot', kind: 'ai-search', operator: 'Perplexity' },
  { agent: 'Perplexity-User', kind: 'ai-user', operator: 'Perplexity', ignoresRobots: true, searchAgent: 'PerplexityBot' },
  { agent: 'DuckAssistBot', kind: 'ai-search', operator: 'DuckDuckGo' },
  { agent: 'MistralAI-User', kind: 'ai-user', operator: 'Mistral' },
  { agent: 'GPTBot', kind: 'ai-training', operator: 'OpenAI' },
  { agent: 'ClaudeBot', kind: 'ai-training', operator: 'Anthropic' },
  { agent: 'CCBot', kind: 'ai-training', operator: 'Common Crawl' },
  { agent: 'Meta-ExternalAgent', kind: 'ai-training', operator: 'Meta' },
  { agent: 'Bytespider', kind: 'ai-training', operator: 'ByteDance' },
  { agent: 'Amazonbot', kind: 'ai-training', operator: 'Amazon' },
  { agent: 'Google-Extended', kind: 'control-token', operator: 'Google' },
  { agent: 'Applebot-Extended', kind: 'control-token', operator: 'Apple' },
  { agent: 'Google-Agent', kind: 'ai-user', operator: 'Google', ignoresRobots: true, logOnly: true },
  { agent: 'Google-GeminiNotebook', kind: 'ai-user', operator: 'Google', ignoresRobots: true, logOnly: true },
  { agent: 'Google-NotebookLM', kind: 'ai-user', operator: 'Google', ignoresRobots: true, logOnly: true },
]
