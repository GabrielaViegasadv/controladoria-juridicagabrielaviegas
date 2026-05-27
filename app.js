// ─── SUPABASE CONFIG ─────────────────────────────────────────────────────────
// SUBSTITUA os valores abaixo pelas suas credenciais do Supabase:
// Project Settings → API → Project URL e anon/public key
const SUPABASE_URL = 'https://joblgkirhqkdjqqejrnl.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpvYmxna2lyaHFrZGpxcWVqcm5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4NjQwMjAsImV4cCI6MjA5NTQ0MDAyMH0._mZp_z3yzsDhU8DhuUXE6elOKtIS0JE1NSkxc72II2U';

const { createClient } = supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

// Mapeamento: módulo local → tabela Supabase + campos
const TABLE_MAP = {
  falta:       { table: 'falta_protocolar', map: r => ({ num:r.num, processo:r.processo, autora:r.autora, re:r.re, tipo:r.tipo, comarca:r.comarca, advogado:r.advogado, prazo:r.prazo||null, prioridade:r.prioridade, valor:parseFloat(r.valor)||null, docs:r.docs, obs:r.obs }), from: r => ({ id:r.id, num:r.num, processo:r.processo, autora:r.autora, re:r.re, tipo:r.tipo, comarca:r.comarca, advogado:r.advogado, prazo:r.prazo, prioridade:r.prioridade, valor:r.valor, docs:r.docs, obs:r.obs }) },
  protocolado: { table: 'protocolado',       map: r => ({ num:r.num, processo:r.processo, parte:r.parte, tipo:r.tipo, comarca:r.comarca, advogado:r.advogado, data_proto:r.dataProto||null, ultima_mov:r.ultimaMov||null, prox_aud:r.proxAud||null, fase:r.fase, situacao:r.situacao, valor_causa:parseFloat(r.valorCausa)||null, obs:r.obs }), from: r => ({ id:r.id, num:r.num, processo:r.processo, parte:r.parte, tipo:r.tipo, comarca:r.comarca, advogado:r.advogado, dataProto:r.data_proto, ultimaMov:r.ultima_mov, proxAud:r.prox_aud, fase:r.fase, situacao:r.situacao, valorCausa:r.valor_causa, obs:r.obs }) },
  situacao:    { table: 'situacao',          map: r => ({ num:r.num, processo:r.processo, parte:r.parte, tipo:r.tipo, resultado:r.resultado, fase:r.fase, advogado:r.advogado, valor_disputa:parseFloat(r.valorDisputa)||null, valor_acordado:parseFloat(r.valorAcordado)||null, risco:r.risco, notas:r.notas }), from: r => ({ id:r.id, num:r.num, processo:r.processo, parte:r.parte, tipo:r.tipo, resultado:r.resultado, fase:r.fase, advogado:r.advogado, valorDisputa:r.valor_disputa, valorAcordado:r.valor_acordado, risco:r.risco, notas:r.notas }) },
  honorarios:  { table: 'honorarios',        map: r => ({ num:r.num, processo:r.processo, cliente:r.cliente, advogado:r.advogado, tipo:r.tipo, valor:parseFloat(r.valor)||null, status_pag:r.statusPag, vencimento:r.vencimento||null, data_pag:r.dataPag||null, valor_pago:parseFloat(r.valorPago)||0, obs:r.obs }), from: r => ({ id:r.id, num:r.num, processo:r.processo, cliente:r.cliente, advogado:r.advogado, tipo:r.tipo, valor:r.valor, statusPag:r.status_pag, vencimento:r.vencimento, dataPag:r.data_pag, valorPago:r.valor_pago, obs:r.obs }) },
  agenda:      { table: 'agenda',            map: r => ({ num:r.num, processo:r.processo, tipo:r.tipo, descricao:r.desc, data:r.data||null, hora:r.hora||null, local:r.local, advogado:r.advogado, status:r.status, obs:r.obs }), from: r => ({ id:r.id, num:r.num, processo:r.processo, tipo:r.tipo, desc:r.descricao, data:r.data, hora:r.hora, local:r.local, advogado:r.advogado, status:r.status, obs:r.obs }) },
  clientes:    { table: 'clientes',          map: r => ({ num:r.num, nome:r.nome, cpf_cnpj:r.cpfCnpj, tipo:r.tipo, tel:r.tel, email:r.email, advogado:r.advogado, obs:r.obs }), from: r => ({ id:r.id, num:r.num, nome:r.nome, cpfCnpj:r.cpf_cnpj, tipo:r.tipo, tel:r.tel, email:r.email, advogado:r.advogado, obs:r.obs }) },
  documentos:  { table: 'documentos',        map: r => ({ num:r.num, processo:r.processo, tipo:r.tipo, descricao:r.desc, emissao:r.emissao||null, enviado_por:r.enviadoPor, status:r.status, obs:r.obs }), from: r => ({ id:r.id, num:r.num, processo:r.processo, tipo:r.tipo, desc:r.descricao, emissao:r.emissao, enviadoPor:r.enviado_por, status:r.status, obs:r.obs }) },
};

// ─── STATE ───────────────────────────────────────────────────────────────────
let currentPage = 'dashboard';
let editingModule = null;
let editingIdx = null;
let editingId = null; // Supabase row id

const db = { falta:[], protocolado:[], situacao:[], honorarios:[], agenda:[], clientes:[], documentos:[] };

// ─── SUPABASE CRUD ───────────────────────────────────────────────────────────
async function loadModule(mod) {
  const cfg = TABLE_MAP[mod];
  const { data, error } = await sb.from(cfg.table).select('*').order('id');
  if (error) { console.error(mod, error); return; }
  db[mod] = (data || []).map(cfg.from);
}

async function loadAll() {
  showLoading(true);
  await Promise.all(Object.keys(TABLE_MAP).map(loadModule));
  showLoading(false);
  renderPage(currentPage);
  updateBadges();
}

async function insertRecord(mod, obj) {
  const cfg = TABLE_MAP[mod];
  const payload = cfg.map(obj);
  const { data, error } = await sb.from(cfg.table).insert([payload]).select().single();
  if (error) { alert('Erro ao salvar: ' + error.message); return null; }
  return cfg.from(data);
}

async function updateRecord(mod, id, obj) {
  const cfg = TABLE_MAP[mod];
  const payload = cfg.map(obj);
  const { error } = await sb.from(cfg.table).update(payload).eq('id', id);
  if (error) { alert('Erro ao atualizar: ' + error.message); return false; }
  return true;
}

async function deleteRecordDB(mod, id) {
  const cfg = TABLE_MAP[mod];
  const { error } = await sb.from(cfg.table).delete().eq('id', id);
  if (error) { alert('Erro ao excluir: ' + error.message); return false; }
  return true;
}

// Realtime: recarrega módulo afetado quando outro usuário altera dados
function subscribeRealtime() {
  const tables = Object.values(TABLE_MAP).map(c => c.table);
  tables.forEach(tbl => {
    sb.channel('rt-' + tbl)
      .on('postgres_changes', { event: '*', schema: 'public', table: tbl }, async () => {
        const mod = Object.keys(TABLE_MAP).find(k => TABLE_MAP[k].table === tbl);
        if (mod) { await loadModule(mod); renderPage(currentPage); updateBadges(); }
      })
      .subscribe();
  });
}

// ─── UI LOADING ──────────────────────────────────────────────────────────────
function showLoading(on) {
  let el = document.getElementById('loading-bar');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loading-bar';
    el.style.cssText = 'position:fixed;top:0;left:0;right:0;height:3px;background:var(--accent);z-index:999;transition:opacity .3s';
    document.body.appendChild(el);
  }
  el.style.opacity = on ? '1' : '0';
}

// ─── NAVIGATION ──────────────────────────────────────────────────────────────
const PAGE_META = {
  dashboard:  { title:'Dashboard',            desc:'Visão geral do escritório' },
  falta:      { title:'Falta Protocolar',      desc:'Processos aguardando protocolo' },
  protocolado:{ title:'Protocolado',           desc:'Processos distribuídos e em andamento' },
  situacao:   { title:'Situação',              desc:'Acompanhamento e resultados' },
  honorarios: { title:'Honorários',            desc:'Controle de cobranças e pagamentos' },
  financeiro: { title:'Relatório Financeiro',  desc:'Consolidado financeiro' },
  agenda:     { title:'Prazos e Agenda',       desc:'Prazos processuais e audiências' },
  clientes:   { title:'Clientes',              desc:'Cadastro de clientes e partes' },
  documentos: { title:'Documentos',            desc:'Gestão de peças e certidões' },
};

function goPage(el, pg) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('pg-' + pg).classList.add('active');
  const meta = PAGE_META[pg] || {};
  document.getElementById('page-title').textContent = meta.title || pg;
  document.getElementById('page-desc').textContent = meta.desc || '';
  currentPage = pg;
  renderPage(pg);
  updateBadges();
}

function renderPage(pg) {
  const fn = { dashboard:renderDash, falta:renderFalta, protocolado:renderProto, situacao:renderSit, honorarios:renderHon, financeiro:renderFin, agenda:renderAgenda, clientes:renderClientes, documentos:renderDocs };
  if (fn[pg]) fn[pg]();
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function daysTo(ds) {
  if (!ds) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const d = new Date(ds + 'T00:00:00'); d.setHours(0,0,0,0);
  return Math.round((d - today) / 86400000);
}
function daysBadge(d) {
  if (d === null) return '';
  if (d < 0)  return `<span class="badge badge-red">${d}d</span>`;
  if (d === 0) return `<span class="badge badge-red">Hoje</span>`;
  if (d <= 3)  return `<span class="badge badge-red">${d}d</span>`;
  if (d <= 7)  return `<span class="badge badge-amber">${d}d</span>`;
  return `<span class="badge badge-green">${d}d</span>`;
}
function prioBadge(p)   { const m={Urgente:'badge-red',Alta:'badge-amber',Média:'badge-accent',Baixa:'badge-gray'}; return `<span class="badge ${m[p]||'badge-gray'}">${p||'—'}</span>`; }
function resultBadge(r) { const m={Ganho:'badge-green',Perdido:'badge-red',Acordo:'badge-amber','Em Andamento':'badge-accent',Arquivado:'badge-gray','Ganho Parcial':'badge-green'}; return `<span class="badge ${m[r]||'badge-gray'}">${r||'—'}</span>`; }
function statusBadge(s) { const m={Pago:'badge-green',Vencido:'badge-red','Em Aberto':'badge-amber',Parcial:'badge-purple',Cancelado:'badge-gray',Negociando:'badge-accent'}; return `<span class="badge ${m[s]||'badge-gray'}">${s||'—'}</span>`; }
function riscoBadge(r)  { const m={Baixo:'badge-green',Médio:'badge-amber',Alto:'badge-red',Crítico:'badge-red'}; return `<span class="badge ${m[r]||'badge-gray'}">${r||'—'}</span>`; }
function faseBadge(f)   { const m={'Trânsito em Julgado':'badge-green',Execução:'badge-purple',Arquivado:'badge-gray',Sentença:'badge-amber',Recurso:'badge-amber',Ativo:'badge-green','Aguardando Julgamento':'badge-accent','Em Recurso':'badge-amber'}; return `<span class="badge ${m[f]||'badge-accent'}">${f||'—'}</span>`; }
function fmtMoney(v)    { return parseFloat(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function actionBtns(mod, idx, id) { return `<span style="display:flex;gap:4px"><button class="action-btn" onclick="editRecord('${mod}',${idx},${id})" title="Editar"><i class="ti ti-edit"></i></button><button class="action-btn danger" onclick="deleteRecord('${mod}',${idx},${id})" title="Excluir"><i class="ti ti-trash"></i></button></span>`; }
function emptyRow(cols, msg) { return `<tr><td colspan="${cols}" class="empty-state"><i class="ti ti-mood-empty"></i><p>${msg}</p></td></tr>`; }
function updateBadges() {
  document.getElementById('nb-falta').textContent = db.falta.length;
  document.getElementById('nb-proto').textContent = db.protocolado.length;
  const urg = db.agenda.filter(a => { const d = daysTo(a.data); return d !== null && d <= 7 && a.status === 'Pendente'; }).length;
  document.getElementById('nb-agenda').textContent = urg;
  document.getElementById('sidebar-footer').textContent = 'Atualizado ' + new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
}

// ─── RENDER PAGES ────────────────────────────────────────────────────────────
function renderDash() {
  const urg = db.agenda.filter(a => { const d = daysTo(a.data); return d !== null && d <= 7 && a.status === 'Pendente'; }).length;
  const ganhos = db.situacao.filter(s => s.resultado === 'Ganho').length;
  const total = db.falta.length + db.protocolado.length;
  const honAberto = db.honorarios.filter(h => h.statusPag === 'Em Aberto' || h.statusPag === 'Vencido').reduce((s,h) => s+parseFloat(h.valor||0), 0);
  const vencido = db.honorarios.filter(h => h.statusPag === 'Vencido').length;
  document.getElementById('kpi-grid').innerHTML = `
    <div class="kpi accent"><div class="kpi-label"><i class="ti ti-files"></i> Total de Processos</div><div class="kpi-value">${total}</div><div class="kpi-sub">cadastrados</div></div>
    <div class="kpi" style="border-left:3px solid var(--amber)"><div class="kpi-label"><i class="ti ti-clipboard-list"></i> Falta Protocolar</div><div class="kpi-value" style="color:var(--amber)">${db.falta.length}</div><div class="kpi-sub">aguardando</div></div>
    <div class="kpi green"><div class="kpi-label"><i class="ti ti-circle-check"></i> Protocolados</div><div class="kpi-value">${db.protocolado.length}</div><div class="kpi-sub">em andamento</div></div>
    <div class="kpi red"><div class="kpi-label"><i class="ti ti-alert-triangle"></i> Prazos Urgentes</div><div class="kpi-value">${urg}</div><div class="kpi-sub">próximos 7 dias</div></div>
    <div class="kpi green"><div class="kpi-label"><i class="ti ti-trophy"></i> Processos Ganhos</div><div class="kpi-value">${ganhos}</div><div class="kpi-sub">resultados</div></div>
    <div class="kpi" style="border-left:3px solid var(--red)"><div class="kpi-label"><i class="ti ti-coin"></i> Hon. a Receber</div><div class="kpi-value" style="color:var(--red);font-size:18px">${fmtMoney(honAberto)}</div><div class="kpi-sub">${vencido} vencido(s)</div></div>
  `;
  const urgList = db.agenda.filter(a => { const d = daysTo(a.data); return d !== null && d <= 7 && a.status === 'Pendente'; }).sort((a,b) => new Date(a.data)-new Date(b.data));
  document.getElementById('tb-urg').innerHTML = urgList.length
    ? urgList.map(a => { const d = daysTo(a.data); return `<tr class="${d<=0?'row-urgent':''}"><td class="mono">${a.processo}</td><td>${a.tipo}: ${a.desc}</td><td>${a.data||'—'}</td><td>${a.advogado}</td><td>${daysBadge(d)}</td></tr>`; }).join('')
    : emptyRow(5, 'Nenhum prazo urgente nos próximos 7 dias');
  const recentes = [...db.falta.map(p=>({...p,mod:'Falta Protocolar'})),...db.protocolado.map(p=>({...p,mod:'Protocolado'}))].slice(-6).reverse();
  document.getElementById('tb-recentes').innerHTML = recentes.length
    ? recentes.map(p => `<tr><td class="mono">${p.processo}</td><td>${p.autora||p.parte||'—'}</td><td>${p.tipo}</td><td><span class="badge badge-gray">${p.mod}</span></td><td>${faseBadge(p.situacao||p.fase||'—')}</td></tr>`).join('')
    : emptyRow(5, 'Nenhum processo cadastrado ainda');
}

function renderFalta() {
  const busca = (document.getElementById('f-falta-busca')||{value:''}).value.toLowerCase();
  const prio  = (document.getElementById('f-falta-prio')||{value:''}).value;
  const tipo  = (document.getElementById('f-falta-tipo')||{value:''}).value;
  const list = db.falta.filter(p => (!busca||(p.processo+p.autora+p.re).toLowerCase().includes(busca))&&(!prio||p.prioridade===prio)&&(!tipo||p.tipo===tipo));
  document.getElementById('tb-falta').innerHTML = list.length
    ? list.map(p => { const d=daysTo(p.prazo); return `<tr class="${d!==null&&d<=3?'row-urgent':''}"><td>${p.num}</td><td class="mono">${p.processo}</td><td>${p.autora}</td><td>${p.re}</td><td>${p.tipo}</td><td>${p.advogado}</td><td>${p.prazo||'—'}</td><td>${daysBadge(d)}</td><td>${prioBadge(p.prioridade)}</td><td>${actionBtns('falta',db.falta.indexOf(p),p.id)}</td></tr>`; }).join('')
    : emptyRow(10, 'Nenhum processo encontrado');
}

function renderProto() {
  const busca = (document.getElementById('f-proto-busca')||{value:''}).value.toLowerCase();
  const fase  = (document.getElementById('f-proto-fase')||{value:''}).value;
  const sit   = (document.getElementById('f-proto-sit')||{value:''}).value;
  const list = db.protocolado.filter(p => (!busca||(p.processo+p.parte).toLowerCase().includes(busca))&&(!fase||p.fase===fase)&&(!sit||p.situacao===sit));
  document.getElementById('tb-proto').innerHTML = list.length
    ? list.map(p => `<tr><td>${p.num}</td><td class="mono">${p.processo}</td><td>${p.parte}</td><td>${p.tipo}</td><td>${p.comarca}</td><td>${p.advogado}</td><td>${p.dataProto||'—'}</td><td>${p.proxAud||'—'}</td><td>${faseBadge(p.fase)}</td><td>${faseBadge(p.situacao)}</td><td>${actionBtns('protocolado',db.protocolado.indexOf(p),p.id)}</td></tr>`).join('')
    : emptyRow(11, 'Nenhum processo encontrado');
}

function renderSit() {
  const busca  = (document.getElementById('f-sit-busca')||{value:''}).value.toLowerCase();
  const res    = (document.getElementById('f-sit-resultado')||{value:''}).value;
  const risco  = (document.getElementById('f-sit-risco')||{value:''}).value;
  const list = db.situacao.filter(p => (!busca||(p.processo+p.parte).toLowerCase().includes(busca))&&(!res||p.resultado===res)&&(!risco||p.risco===risco));
  document.getElementById('tb-sit').innerHTML = list.length
    ? list.map(p => `<tr><td>${p.num}</td><td class="mono">${p.processo}</td><td>${p.parte}</td><td>${p.tipo}</td><td>${resultBadge(p.resultado)}</td><td>${p.fase}</td><td>${p.advogado}</td><td class="mono">${fmtMoney(p.valorDisputa)}</td><td class="mono">${p.valorAcordado?fmtMoney(p.valorAcordado):'—'}</td><td>${riscoBadge(p.risco)}</td><td>${actionBtns('situacao',db.situacao.indexOf(p),p.id)}</td></tr>`).join('')
    : emptyRow(11, 'Nenhum processo encontrado');
}

function renderHon() {
  const busca = (document.getElementById('f-hon-busca')||{value:''}).value.toLowerCase();
  const st    = (document.getElementById('f-hon-status')||{value:''}).value;
  const tipo  = (document.getElementById('f-hon-tipo')||{value:''}).value;
  const list = db.honorarios.filter(h => (!busca||(h.processo+h.cliente).toLowerCase().includes(busca))&&(!st||h.statusPag===st)&&(!tipo||h.tipo===tipo));
  document.getElementById('tb-hon').innerHTML = list.length
    ? list.map(h => { const saldo=parseFloat(h.valor||0)-parseFloat(h.valorPago||0); return `<tr><td>${h.num}</td><td class="mono">${h.processo}</td><td>${h.cliente}</td><td>${h.advogado}</td><td>${h.tipo}</td><td class="mono">${fmtMoney(h.valor)}</td><td class="mono" style="color:var(--green)">${fmtMoney(h.valorPago)}</td><td class="mono" style="color:${saldo>0?'var(--red)':'var(--green)'};font-weight:600">${fmtMoney(saldo)}</td><td>${h.vencimento||'—'}</td><td>${statusBadge(h.statusPag)}</td><td>${actionBtns('honorarios',db.honorarios.indexOf(h),h.id)}</td></tr>`; }).join('')
    : emptyRow(11, 'Nenhum honorário encontrado');
}

function renderFin() {
  const totalContr = db.honorarios.reduce((s,h)=>s+parseFloat(h.valor||0),0);
  const totalPago  = db.honorarios.reduce((s,h)=>s+parseFloat(h.valorPago||0),0);
  const saldo      = totalContr - totalPago;
  const vencido    = db.honorarios.filter(h=>h.statusPag==='Vencido').reduce((s,h)=>s+parseFloat(h.valor||0),0);
  const ganhos     = db.situacao.filter(s=>s.resultado==='Ganho').length;
  const perdidos   = db.situacao.filter(s=>s.resultado==='Perdido').length;
  const acordos    = db.situacao.filter(s=>s.resultado==='Acordo').length;
  const total      = db.falta.length+db.protocolado.length+db.situacao.length;
  const taxa       = ganhos+perdidos>0?Math.round(ganhos/(ganhos+perdidos)*100):0;
  document.getElementById('fin-content').innerHTML = `
    <div class="fin-block"><div class="fin-block-title"><i class="ti ti-coin"></i> Honorários</div>
      <div class="fin-row"><span>Total Contratado</span><span class="fin-val">${fmtMoney(totalContr)}</span></div>
      <div class="fin-row"><span>Total Recebido</span><span class="fin-val" style="color:var(--green)">${fmtMoney(totalPago)}</span></div>
      <div class="fin-row"><span>Saldo a Receber</span><span class="fin-val" style="color:var(--accent)">${fmtMoney(saldo)}</span></div>
      <div class="fin-row"><span style="color:var(--red)">Vencidos</span><span class="fin-val" style="color:var(--red)">${fmtMoney(vencido)}</span></div>
      <div class="fin-row" style="border-top:2px solid var(--border);padding-top:12px;margin-top:4px"><span>Inadimplência</span><span class="fin-val">${totalContr>0?Math.round((saldo/totalContr)*100):0}%</span></div>
    </div>
    <div class="fin-block"><div class="fin-block-title"><i class="ti ti-chart-pie"></i> Processos</div>
      <div class="fin-row"><span>Total</span><span class="fin-val">${total}</span></div>
      <div class="fin-row"><span style="color:var(--green)">Ganhos</span><span class="fin-val" style="color:var(--green)">${ganhos}</span></div>
      <div class="fin-row"><span style="color:var(--red)">Perdidos</span><span class="fin-val" style="color:var(--red)">${perdidos}</span></div>
      <div class="fin-row"><span style="color:var(--amber)">Acordos</span><span class="fin-val" style="color:var(--amber)">${acordos}</span></div>
      <div class="fin-row"><span>Em Andamento</span><span class="fin-val">${db.situacao.filter(s=>s.resultado==='Em Andamento').length}</span></div>
      <div class="fin-row" style="border-top:2px solid var(--border);padding-top:12px;margin-top:4px"><span>Taxa de Êxito</span><span class="fin-val" style="color:var(--green);font-size:18px;font-weight:700">${taxa}%</span></div>
    </div>
    <div class="fin-block" style="grid-column:1/-1"><div class="fin-block-title"><i class="ti ti-list"></i> Status de Honorários</div>
      ${['Pago','Em Aberto','Vencido','Parcial','Cancelado'].map(s=>{const c=db.honorarios.filter(h=>h.statusPag===s).length;const t=db.honorarios.filter(h=>h.statusPag===s).reduce((a,h)=>a+parseFloat(h.valor||0),0);return`<div class="fin-row"><span>${statusBadge(s)}</span><span>${c} registro(s)</span><span class="fin-val">${fmtMoney(t)}</span></div>`;}).join('')}
    </div>
  `;
}

function renderAgenda() {
  const busca = (document.getElementById('f-ag-busca')||{value:''}).value.toLowerCase();
  const tipo  = (document.getElementById('f-ag-tipo')||{value:''}).value;
  const st    = (document.getElementById('f-ag-status')||{value:''}).value;
  const list  = db.agenda.filter(a=>(!busca||(a.processo+a.desc).toLowerCase().includes(busca))&&(!tipo||a.tipo===tipo)&&(!st||a.status===st)).sort((a,b)=>new Date(a.data)-new Date(b.data));
  document.getElementById('tb-agenda').innerHTML = list.length
    ? list.map(a=>{const d=daysTo(a.data);return`<tr class="${d!==null&&d<=3&&a.status==='Pendente'?'row-urgent':''}"><td>${a.num}</td><td class="mono">${a.processo}</td><td><span class="badge badge-accent">${a.tipo}</span></td><td>${a.desc}</td><td>${a.data||'—'}</td><td>${a.hora||'—'}</td><td>${a.local||'—'}</td><td>${a.advogado}</td><td>${daysBadge(d)}</td><td>${statusBadge(a.status)}</td><td>${actionBtns('agenda',db.agenda.indexOf(a),a.id)}</td></tr>`;}).join('')
    : emptyRow(11,'Nenhum evento encontrado');
}

function renderClientes() {
  const busca = (document.getElementById('f-cli-busca')||{value:''}).value.toLowerCase();
  const tipo  = (document.getElementById('f-cli-tipo')||{value:''}).value;
  const list  = db.clientes.filter(c=>(!busca||c.nome.toLowerCase().includes(busca))&&(!tipo||c.tipo===tipo));
  document.getElementById('tb-clientes').innerHTML = list.length
    ? list.map(c=>`<tr><td>${c.num}</td><td><strong>${c.nome}</strong></td><td class="mono">${c.cpfCnpj||'—'}</td><td><span class="badge badge-accent">${c.tipo}</span></td><td>${c.tel||'—'}</td><td style="color:var(--accent)">${c.email||'—'}</td><td>${c.advogado||'—'}</td><td>${actionBtns('clientes',db.clientes.indexOf(c),c.id)}</td></tr>`).join('')
    : emptyRow(8,'Nenhum cliente encontrado');
}

function renderDocs() {
  const busca = (document.getElementById('f-doc-busca')||{value:''}).value.toLowerCase();
  const tipo  = (document.getElementById('f-doc-tipo')||{value:''}).value;
  const list  = db.documentos.filter(d=>(!busca||(d.processo+d.desc).toLowerCase().includes(busca))&&(!tipo||d.tipo===tipo));
  document.getElementById('tb-docs').innerHTML = list.length
    ? list.map(d=>`<tr><td>${d.num}</td><td class="mono">${d.processo}</td><td><span class="badge badge-gray">${d.tipo}</span></td><td>${d.desc}</td><td>${d.emissao||'—'}</td><td>${d.enviadoPor||'—'}</td><td>${statusBadge(d.status)}</td><td>${actionBtns('documentos',db.documentos.indexOf(d),d.id)}</td></tr>`).join('')
    : emptyRow(8,'Nenhum documento encontrado');
}

// ─── MODAL / CRUD ─────────────────────────────────────────────────────────────
const FORMS = {
  falta:       { title:'Processo – Falta Protocolar', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'autora',l:'Parte Autora'},{k:'re',l:'Parte Ré'},{k:'tipo',l:'Tipo',type:'select',opts:['Trabalhista','Cível','Criminal','Tributário','Administrativo','Família','Previdenciário','Outro']},{k:'comarca',l:'Comarca / Vara'},{k:'advogado',l:'Advogado Responsável'},{k:'prazo',l:'Prazo Fatal',type:'date'},{k:'prioridade',l:'Prioridade',type:'select',opts:['Urgente','Alta','Média','Baixa']},{k:'valor',l:'Valor da Causa (R$)',type:'number'},{k:'docs',l:'Documentos Pendentes'},{k:'obs',l:'Observações',type:'textarea',full:true}] },
  protocolado: { title:'Processo Protocolado', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'parte',l:'Parte'},{k:'tipo',l:'Tipo',type:'select',opts:['Trabalhista','Cível','Criminal','Tributário','Administrativo','Família','Previdenciário']},{k:'comarca',l:'Comarca / Vara'},{k:'advogado',l:'Advogado'},{k:'dataProto',l:'Data do Protocolo',type:'date'},{k:'proxAud',l:'Próxima Audiência',type:'date'},{k:'fase',l:'Fase Processual',type:'select',opts:['Inicial','Citação','Contestação','Instrução','Sentença','Recurso','Trânsito em Julgado','Execução','Arquivado']},{k:'situacao',l:'Situação',type:'select',opts:['Ativo','Suspenso','Arquivado','Aguardando Julgamento','Em Recurso','Execução']},{k:'valorCausa',l:'Valor da Causa (R$)',type:'number'},{k:'obs',l:'Observações',type:'textarea',full:true}] },
  situacao:    { title:'Situação do Processo', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'parte',l:'Parte'},{k:'tipo',l:'Tipo de Ação'},{k:'advogado',l:'Advogado'},{k:'resultado',l:'Resultado',type:'select',opts:['Em Andamento','Ganho','Perdido','Acordo','Arquivado','Ganho Parcial']},{k:'fase',l:'Fase Atual'},{k:'valorDisputa',l:'Valor em Disputa (R$)',type:'number'},{k:'valorAcordado',l:'Valor Acordado/Cond. (R$)',type:'number'},{k:'risco',l:'Nível de Risco',type:'select',opts:['Baixo','Médio','Alto','Crítico']},{k:'notas',l:'Notas Estratégicas',type:'textarea',full:true}] },
  honorarios:  { title:'Honorários', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'cliente',l:'Cliente'},{k:'advogado',l:'Advogado'},{k:'tipo',l:'Tipo',type:'select',opts:['Fixo','Êxito','Misto','Consultoria','Retainer Mensal','Ad Hoc']},{k:'valor',l:'Valor Contratado (R$)',type:'number'},{k:'valorPago',l:'Valor Pago (R$)',type:'number'},{k:'statusPag',l:'Status',type:'select',opts:['Em Aberto','Pago','Parcial','Vencido','Cancelado','Negociando']},{k:'vencimento',l:'Vencimento',type:'date'},{k:'dataPag',l:'Data de Pagamento',type:'date'},{k:'obs',l:'Observações',type:'textarea',full:true}] },
  agenda:      { title:'Prazo / Evento', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'tipo',l:'Tipo',type:'select',opts:['Audiência','Prazo Fatal','Prazo Recursal','Protocolo','Julgamento','Perícia','Depoimento','Reunião','Outro']},{k:'desc',l:'Descrição',full:true},{k:'data',l:'Data',type:'date'},{k:'hora',l:'Horário',type:'time'},{k:'local',l:'Local / Vara'},{k:'advogado',l:'Advogado'},{k:'status',l:'Status',type:'select',opts:['Pendente','Concluído','Cancelado','Adiado']},{k:'obs',l:'Observações',type:'textarea',full:true}] },
  clientes:    { title:'Cliente / Parte', fields:[{k:'nome',l:'Nome / Razão Social',full:true},{k:'cpfCnpj',l:'CPF / CNPJ'},{k:'tipo',l:'Tipo',type:'select',opts:['Pessoa Física','Pessoa Jurídica','Ente Público','Terceiro']},{k:'tel',l:'Telefone'},{k:'email',l:'E-mail'},{k:'advogado',l:'Advogado Responsável'},{k:'obs',l:'Observações',type:'textarea',full:true}] },
  documentos:  { title:'Documento', fields:[{k:'processo',l:'Nº do Processo',full:true},{k:'tipo',l:'Tipo',type:'select',opts:['Petição Inicial','Contestação','Recurso','Certidão','Contrato','Procuração','Laudo','Ofício','Sentença','Acórdão','Outro']},{k:'desc',l:'Descrição',full:true},{k:'emissao',l:'Data de Emissão',type:'date'},{k:'enviadoPor',l:'Enviado por'},{k:'status',l:'Status',type:'select',opts:['Pendente','Protocolado','Arquivado','Cancelado']},{k:'obs',l:'Observações',type:'textarea',full:true}] },
};

function openModal(mod, data) {
  const m = mod || currentPage;
  if (!FORMS[m]) return;
  editingModule = m;
  const cfg = FORMS[m];
  document.getElementById('modal-title').textContent = (editingId ? 'Editar ' : 'Novo ') + cfg.title;
  document.getElementById('modal-body').innerHTML = `<div class="form-grid">${cfg.fields.map(f=>`<div class="fg ${f.full?'full':''}"><label>${f.l}</label>${f.type==='select'?`<select id="mf_${f.k}"><option value="">Selecione...</option>${f.opts.map(o=>`<option value="${o}"${data&&data[f.k]===o?' selected':''}>${o}</option>`).join('')}</select>`:f.type==='textarea'?`<textarea id="mf_${f.k}">${data?data[f.k]||'':''}</textarea>`:`<input id="mf_${f.k}" type="${f.type||'text'}" value="${data?data[f.k]||':''}">`}</div>`).join('')}</div>`;
  document.getElementById('overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('overlay').classList.remove('open');
  editingIdx = null; editingId = null; editingModule = null;
}

async function saveModal() {
  const m = editingModule;
  if (!FORMS[m]) return;
  const obj = {};
  FORMS[m].fields.forEach(f => { const el=document.getElementById('mf_'+f.k); if(el) obj[f.k]=el.value; });
  obj.num = editingId ? db[m][editingIdx].num : String(db[m].length+1).padStart(3,'0');
  if (editingId) {
    const ok = await updateRecord(m, editingId, obj);
    if (ok) { await loadModule(m); toast('Atualizado com sucesso'); }
  } else {
    const inserted = await insertRecord(m, obj);
    if (inserted) { await loadModule(m); toast('Adicionado com sucesso'); }
  }
  closeModal();
  renderPage(currentPage);
  updateBadges();
}

function editRecord(mod, idx, id) {
  editingIdx = idx; editingId = id; editingModule = mod;
  openModal(mod, db[mod][idx]);
}

async function deleteRecord(mod, idx, id) {
  if (!confirm('Confirma a exclusão deste registro?')) return;
  const ok = await deleteRecordDB(mod, id);
  if (ok) { await loadModule(mod); renderPage(currentPage); updateBadges(); toast('Registro excluído'); }
}

// ─── EXPORT ──────────────────────────────────────────────────────────────────
function exportJSON() {
  const data = { sistema:'Controladoria Jurídica', exportadoEm:new Date().toLocaleString('pt-BR'), ...db };
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a = document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download=`controladoria_${new Date().toISOString().split('T')[0]}.json`; a.click();
  toast('Dados exportados');
}
function importJSON() { document.getElementById('import-file').click(); }

// ─── TOAST ───────────────────────────────────────────────────────────────────
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2500);
}

document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });

// ─── INIT ────────────────────────────────────────────────────────────────────
if (SUPABASE_URL === 'COLE_SUA_URL_AQUI') {
  document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;flex-direction:column;gap:16px;background:#F7F6F3">
    <div style="background:#fff;border:1px solid #E2DDD6;border-radius:12px;padding:32px 40px;max-width:480px;text-align:center">
      <div style="font-size:32px;margin-bottom:12px">⚙️</div>
      <h2 style="font-size:18px;margin-bottom:8px">Configure o Supabase</h2>
      <p style="color:#6B6760;font-size:14px;line-height:1.6">Abra o arquivo <code style="background:#F0EEE9;padding:2px 6px;border-radius:4px">app.js</code> e substitua <strong>COLE_SUA_URL_AQUI</strong> e <strong>COLE_SUA_ANON_KEY_AQUI</strong> pelas credenciais do seu projeto no Supabase.</p>
      <p style="color:#6B6760;font-size:13px;margin-top:12px">Encontre em: <strong>Project Settings → API</strong></p>
    </div>
  </div>`;
} else {
  loadAll().then(() => subscribeRealtime());
}
