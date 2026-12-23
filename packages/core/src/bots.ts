export interface AiBot {
  /** The name used in robots.txt. */
  name: string;
  owner: string;
  /** answers = used when someone asks a question now; training = used to improve future models. */
  use: 'answers' | 'training';
  about: string;
}

export const AI_BOTS: AiBot[] = [
  { name: 'OAI-SearchBot', owner: 'OpenAI', use: 'answers', about: 'Finds pages for ChatGPT search' },
  { name: 'ChatGPT-User', owner: 'OpenAI', use: 'answers', about: 'Opens a page when a ChatGPT user asks about it' },
  { name: 'Claude-SearchBot', owner: 'Anthropic', use: 'answers', about: 'Finds pages for Claude’s search' },
  { name: 'PerplexityBot', owner: 'Perplexity', use: 'answers', about: 'Finds pages for Perplexity answers' },
  { name: 'Bingbot', owner: 'Microsoft', use: 'answers', about: 'Bing search, which Copilot also uses' },
  { name: 'GPTBot', owner: 'OpenAI', use: 'training', about: 'Collects pages for OpenAI’s models' },
  { name: 'ClaudeBot', owner: 'Anthropic', use: 'training', about: 'Collects pages for Anthropic’s models' },
  { name: 'Google-Extended', owner: 'Google', use: 'training', about: 'A setting that lets Gemini use your pages' },
  { name: 'Applebot-Extended', owner: 'Apple', use: 'training', about: 'A setting that lets Apple’s AI use your pages' },
];
