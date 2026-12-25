// WebMCP: hands an AI agent in the visitor's browser a page's tools. The API is a draft; without it (nearly every
// browser, and any page that is not on https or localhost) nothing happens. options.signal takes them back.
export async function offerTools(tools, options) {
  const registry = document.modelContext;
  if (typeof registry?.registerTool !== 'function') return;
  await Promise.all(tools.map((tool) => Promise.resolve()
    .then(() => registry.registerTool(tool, options))
    .catch(() => { /* one refused tool must not take the others with it */ })));
}

// The browser does not check an agent's input against inputSchema, so every tool starts from here.
export const given = (input) => (input && typeof input === 'object' && !Array.isArray(input) ? input : {});
// Errors are answers: a throw reaches the agent as an opaque UnknownError it cannot learn from.
export const refuse = (error, extra) => ({ ok: false, error, ...extra });
