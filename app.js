const tela = document.querySelector('#tela');
const aviso = document.querySelector('#aviso');
const menu = document.querySelector('#menu');
const STATUS = { quero_ler: 'Quero ler', lendo: 'Lendo', lido: 'Lido' };
let filtro = '';

// Evita que texto digitado pelo usuário vire HTML
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const sair = () => { localStorage.removeItem('token'); location.hash = 'login'; };
document.querySelector('#sair').onclick = sair;

async function api(rota, metodo = 'GET', corpo) {
  const token = localStorage.getItem('token');
  let res;
  try {
    res = await fetch(API_URL + rota, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Sem conexão com a API. Verifique a internet e tente de novo.');
  }
  const dados = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !rota.startsWith('/auth')) sair();
    throw new Error([dados?.erro || 'Não foi possível concluir'].flat().join(', '));
  }
  return dados;
}

// Executa uma ação mostrando o erro na tela, se houver
const tentar = async (acao) => {
  aviso.textContent = '';
  try { await acao(); } catch (e) { aviso.textContent = e.message; }
};

const aoEnviar = (acao) => {
  const form = tela.querySelector('form');
  form.onsubmit = (ev) => {
    ev.preventDefault();
    const botao = form.querySelector('.principal');
    botao.disabled = true;
    tentar(() => acao(Object.fromEntries(new FormData(form)))).finally(() => (botao.disabled = false));
  };
};

const campo = (rotulo, nome, valor = '', extra = '') =>
  `<label>${rotulo}<input name="${nome}" value="${h(valor)}" ${extra}></label>`;

function acesso(registro) {
  tela.innerHTML = `<h1>${registro ? 'Criar conta' : 'Entrar'}</h1><form>
    ${registro ? campo('Nome', 'nome', '', 'required') : ''}
    ${campo('E-mail', 'email', '', 'type="email" required')}
    ${campo('Senha', 'senha', '', 'type="password" required minlength="6"')}
    <button class="principal">${registro ? 'Criar conta' : 'Entrar'}</button>
  </form><p><a href="#${registro ? 'login' : 'registro'}">${registro ? 'Já tenho conta' : 'Criar uma conta'}</a></p>`;
  aoEnviar(async (dados) => {
    const r = await api(`/auth/${registro ? 'registro' : 'login'}`, 'POST', dados);
    localStorage.setItem('token', r.token);
    location.hash = 'livros';
  });
}

async function livros() {
  const lista = await api('/livros' + (filtro && `?status=${filtro}`));
  tela.innerHTML = `<div class="topo"><h1>Livros</h1><a class="botao principal" href="#livro">Adicionar livro</a></div>
    <select aria-label="Filtrar por situação"><option value="">Todos</option>
      ${Object.entries(STATUS).map(([v, t]) => `<option value="${v}" ${v === filtro ? 'selected' : ''}>${t}</option>`).join('')}
    </select>
    <ul>${lista.map((l) => `<li class="${l.status}"><span><b>${h(l.titulo)}</b>
      <small>${h(l.autor)}, ${STATUS[l.status].toLowerCase()}${l.nota ? `, nota ${l.nota}` : ''}</small></span>
      <a href="#livro/${l.id}">Editar</a></li>`).join('')}</ul>
    ${lista.length ? '' : '<p>Nenhum livro aqui. Adicione o primeiro.</p>'}`;
  tela.querySelector('select').onchange = (e) => { filtro = e.target.value; tentar(livros); };
}

async function livro(id) {
  const l = id ? await api(`/livros/${id}`) : { status: 'quero_ler' };
  tela.innerHTML = `<h1>${id ? 'Editar livro' : 'Novo livro'}</h1><form>
    ${campo('Título', 'titulo', l.titulo, 'required')}
    ${campo('Autor', 'autor', l.autor, 'required')}
    ${campo('Páginas', 'paginas', l.paginas, 'type="number" min="1"')}
    <label>Situação<select name="status">${Object.entries(STATUS).map(([v, t]) =>
      `<option value="${v}" ${v === l.status ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${campo('Nota (1 a 5)', 'nota', l.nota, 'type="number" min="1" max="5"')}
    <button class="principal">Salvar livro</button>
    ${id ? '<button type="button" class="perigo">Remover livro</button>' : ''}
  </form>`;
  aoEnviar(async (d) => {
    d.paginas = d.paginas || null;
    d.nota = d.nota || null;
    await api(id ? `/livros/${id}` : '/livros', id ? 'PUT' : 'POST', d);
    location.hash = 'livros';
  });
  remover(`/livros/${id}`, 'livros');
}

function remover(rota, destino) {
  const botao = tela.querySelector('.perigo');
  if (botao) botao.onclick = () => {
    if (confirm('Remover de vez?')) tentar(async () => { await api(rota, 'DELETE'); location.hash = destino; });
  };
}

async function estantes() {
  const lista = await api('/estantes');
  tela.innerHTML = `<div class="topo"><h1>Estantes</h1><a class="botao principal" href="#estante">Criar estante</a></div>
    <ul>${lista.map((e) => `<li><span><b>${h(e.nome)}</b><small>${h(e.descricao)} (${e.livros.length} livros)</small></span>
      <a href="#estante/${e.id}">Abrir</a></li>`).join('')}</ul>
    ${lista.length ? '' : '<p>Nenhuma estante ainda. Crie a primeira.</p>'}`;
}

async function estante(id) {
  const [e, todos] = await Promise.all([id ? api(`/estantes/${id}`) : { livros: [] }, id ? api('/livros') : []]);
  const fora = todos.filter((l) => !e.livros.some((x) => x.id === l.id));
  tela.innerHTML = `<h1>${id ? h(e.nome) : 'Nova estante'}</h1><form>
      ${campo('Nome', 'nome', e.nome, 'required')}
      ${campo('Descrição', 'descricao', e.descricao)}
      <button class="principal">Salvar estante</button>
      ${id ? '<button type="button" class="perigo">Remover estante</button>' : ''}
    </form>
    ${id ? `<h2>Livros nesta estante</h2>
      <ul>${e.livros.map((l) => `<li class="${l.status}"><span>${h(l.titulo)}</span>
        <button class="link" data-tirar="${l.id}">Tirar</button></li>`).join('')}</ul>
      ${fora.length ? `<label>Colocar um livro<select id="novo"><option value="">Escolha</option>
        ${fora.map((l) => `<option value="${l.id}">${h(l.titulo)}</option>`).join('')}</select></label>` : ''}` : ''}`;
  aoEnviar(async (d) => {
    await api(id ? `/estantes/${id}` : '/estantes', id ? 'PUT' : 'POST', d);
    location.hash = 'estantes';
  });
  remover(`/estantes/${id}`, 'estantes');
  const mudar = (livroId, metodo) => tentar(async () => {
    await api(`/estantes/${id}/livros/${livroId}`, metodo);
    await estante(id);
  });
  tela.querySelectorAll('[data-tirar]').forEach((b) => (b.onclick = () => mudar(b.dataset.tirar, 'DELETE')));
  const novo = tela.querySelector('#novo');
  if (novo) novo.onchange = () => novo.value && mudar(novo.value, 'POST');
}

function navegar() {
  const [rota, id] = location.hash.slice(1).split('/');
  const logado = !!localStorage.getItem('token');
  menu.hidden = !logado;
  aviso.textContent = '';
  if (!logado) return acesso(rota === 'registro');
  const telas = { livros, livro, estantes, estante };
  tela.innerHTML = '<p>Carregando...</p>';
  tentar(() => (telas[rota] || livros)(id));
}

addEventListener('hashchange', navegar);
navegar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
