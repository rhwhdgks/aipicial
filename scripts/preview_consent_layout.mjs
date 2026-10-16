// Local, read-only entry and eight-state consent preview. No APIs, uploads or AI.
import {createServer} from 'node:http';
import {build,stop} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const built = await build({entryPoints:[resolve(root,'backend/src/prototype/web-page.ts')],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const entry = prototypePage();
const css = entry.match(/<style>([\s\S]*?)<\/style>/u)?.[1];
const component = entry.match(/<div class="consent-box" id="consentBox">([\s\S]*?)<\/div>/u)?.[0];
if (!css || !component) throw Error('Missing production consent component');
const names = ['default','hover','focus','active','disabled','loading','error','success'];
const states = names.map(state=>{
  let html = component.replaceAll(/id="([^"]+)"/g,(_,id)=>`id="${state}-${id}"`)
    .replace('for="baseConsent"',`for="${state}-baseConsent"`)
    .replace('aria-describedby="consentError"',`aria-describedby="${state}-consentError"`)
    .replace('class="consent-box"',`class="consent-box is-${state}"`);
  if (state === 'disabled' || state === 'loading') html = html.replace('type="checkbox"','type="checkbox" disabled aria-disabled="true"');
  if (state === 'loading') html = html.replace('class="consent-box is-loading"','class="consent-box is-loading" aria-busy="true"');
  if (state === 'success') html = html.replace('type="checkbox"','type="checkbox" checked');
  if (state === 'error') html = html.replace('class="consent-box is-error"','class="consent-box is-error" data-state="error"')
    .replace('type="checkbox"','type="checkbox" aria-invalid="true"')
    .replace('class="consent-details"','class="consent-details" hidden')
    .replace('role="alert" hidden','role="alert"');
  return `<section class="panel entry-panel"><h2 class="entry-title">${state}</h2>${html}</section>`;
}).join('');
// Forced interaction states exist only in this local QA wrapper.
const demoCss = '#landing{display:grid;gap:var(--space-md)}#landing .entry-title{margin-bottom:var(--space-sm)}#landing .is-hover .entry-consent{color:var(--color-ink)}#landing .is-hover input{border-color:var(--color-ink)}#landing .is-focus input{outline:var(--rule-fine) solid var(--color-focus);outline-offset:var(--space-2xs)}#landing .is-active input{background:var(--color-paper-3)}';
const preview = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI피셜 동의 영역 · 로컬 검증</title><style>${css}${demoCss}</style></head><body><main class="app" id="landing">${states}</main></body></html>`;
const server = createServer((request,response)=>{
  const path = new URL(request.url,'http://localhost').pathname;
  if (request.method !== 'GET' || !['/','/states'].includes(path)) {response.writeHead(404);response.end();return;}
  response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  response.end(path === '/states' ? preview : entry);
});
server.listen(0,'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}`));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{
  server.close(()=>stop());
  server.closeAllConnections();
});
