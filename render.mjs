const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function html({run,messages,saved,limitations}){
  return [`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Channel ${esc(run.id)}</title><style>
  body{max-width:780px;margin:40px auto;padding:0 20px;font:16px/1.55 system-ui;color:#242640;overflow-wrap:anywhere}
  small,aside{color:#626781}article{border-top:1px solid #ddd;padding:18px 0}p{white-space:pre-wrap;margin:6px 0}
  a,b{color:#5042ba}input{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #bbb;padding:14px;font:inherit;margin:20px 0;position:sticky;top:4px}
  </style><body><b>CHANNEL LEDGER</b><h1>Channel ${esc(run.id)}</h1>
  <aside>${messages.length} messages · Saved ${esc(saved)} · ${esc(run.state)}<br>${esc(run.note)} ${esc(run.warnings.join(' '))}<br>${esc(limitations)}</aside>
  <input type="search" placeholder="Filter by author, date, ID or text" aria-label="Filter messages">`,
  ...messages.map(m=>`<article id="m${esc(m.id)}"><b>${esc(m.author.display||m.author.username||'Unknown')}</b>
  <small>@${esc(m.author.username)} · ${esc(m.author.id)} · ${esc(m.timestamp)} · ${esc(m.id)}</small>
  <p>${esc(m.text)}</p>${m.attachments.map(a=>a.url?`<a rel="noreferrer noopener" target="_blank" href="${esc(a.url)}">${esc(a.filename||'Attachment')}</a><br>`:esc(a.filename)).join('')}
  <small>${esc(m.missing.join(' · '))}</small></article>`),
  `<script>document.querySelector('input').oninput=function(){const q=this.value.toLowerCase();for(const a of document.querySelectorAll('article'))a.hidden=!a.textContent.toLowerCase().includes(q)}</script></body></html>`]
}
