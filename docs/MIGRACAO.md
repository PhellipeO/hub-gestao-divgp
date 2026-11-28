# Roteiro de migração — conta pessoal → conta comum

Data prevista: fim de semana 24–26/10/2026 (D11). Decisões: `docs/BACKLOG.md` (D9–D13).

## Antes (durante a semana)

### Script de conferência de entrega (P7)
No **Gmail comum**: script.google.com → Novo projeto → colar, trocar os e-mails, Executar `testeEntrega` e autorizar.
```javascript
function testeEntrega() {
  const para = ['colega1@ebserh.gov.br', 'colega2@ebserh.gov.br'].join(',');
  MailApp.sendEmail({ to: para, subject: 'Teste de envio — HUB DIVGP', name: 'HUB DIVGP',
    body: 'Teste de entrega do HUB DIVGP. Por favor, responda dizendo se chegou na Caixa de Entrada ou no Spam.' });
  Logger.log('Enviado. Cota restante hoje: ' + MailApp.getRemainingDailyQuota());
}
```
Olhar em cada caixa: Entrada · Spam/Lixo eletrônico · não chegou. Anotar o resultado no BACKLOG (P7).

- [ ] **Conferência de entrega (P7):** do Gmail comum, rodar o script acima para 2–3 colegas @ebserh (Outlook). Se cair no Lixo Eletrônico, pedir que marquem "Não é lixo eletrônico" e ajustar o texto.
- [ ] Ativar verificação em duas etapas no Gmail comum.
- [ ] **Planilha da USOST** (`ID_DA_PLANILHA_USOST`) também passa para a conta nova (D14). Só o **dono atual** consegue transferir a propriedade: se for você, entra no passo 1; se for alguém da USOST, essa pessoa faz a transferência (ou, no mínimo, dá acesso de Editor à conta nova). A equipe da USOST continua editando normalmente.
- [ ] Anotar todas as Propriedades do Script (Editor → Configurações do projeto) — conferência depois.
- [ ] Avisar quem usa o app que o link vai mudar.
- [ ] Backup: cópia local do `src/` já existe; fazer uma cópia da Planilha Mestre (Arquivo → Fazer uma cópia) só por segurança.

## No dia
1. **Drive (conta pessoal):** compartilhar como Editor com a conta nova e depois **transferir a propriedade** de:
   - Planilha Mestre `ID_DA_PLANILHA_MESTRE`
   - pastas DIVGP [01]–[03] e a pasta-mãe da UAP `ID_DA_PASTA_MAE_UAP` (com subpastas)
   - a planilha da USOST (se você for o dono; senão, o dono faz)
   - o projeto Apps Script `ID_DO_SCRIPT`
   *(A transferência entre contas Google pessoais é feita por convite: a conta nova precisa aceitar.)*
2. **Conta nova:** abrir o editor do projeto, rodar qualquer função (ex.: `sincronizarAfastamentosGeral`) e **autorizar** Drive/Planilhas/Gmail.
3. **Conferir as Propriedades do Script** com a lista anotada.
4. **Nova implantação** (Implantar → Nova implantação → App da Web; executar como: eu; acesso: o atual). Anotar a URL `/exec` e a `/dev` nova.
5. **clasp:** no computador, `clasp logout` e `clasp login` com a conta nova; `clasp pull` em pasta temporária e conferir com o `src/`.
6. **Central de Comunicações › Configurações:** nome do remetente "HUB DIVGP" (responder-para vazio = respostas voltam para o próprio Gmail comum).
7. **Testes:** Sincronizar · abrir os 5 relatórios · enviar 1 aviso de teste (Banco de Horas) para o próprio e-mail comum · Afastamentos Geral → Atualizar dados.
8. Enviar o link novo a quem usa. Atualizar `MEMORIA.md`, `CLAUDE.md` e este roteiro com o que aconteceu.

## Depois
- [ ] A conta pessoal perde o acesso de editor (ou fica como reserva, decidir).
- [ ] Gatilhos (envio diário da fila) passam a ser criados só na conta nova.

## Transferência em lote (pastas com subpastas) — script

O Drive não transfere o conteúdo quando se transfere só a pasta. Estes dois scripts percorrem a pasta e **todas** as subpastas. A estrutura (pastas, subpastas, IDs) continua igual: muda só o dono.

Os dois rodam num **projeto novo e separado** (script.google.com → Novo projeto), não no projeto do HUB. Em cada projeto: Serviços (+) → **Drive API** (v3) → Adicionar.

### Parte 1 — na conta PESSOAL (propõe a transferência)
```javascript
const PASTA_RAIZ = 'ID_DA_PASTA_MAE_UAP';
const NOVO_DONO = 'COLOQUE_O_GMAIL_COMUM@gmail.com';
const EXTRAS = ['ID_DA_PLANILHA_MESTRE', 'ID_DO_SCRIPT']; // Planilha Mestre e projeto do código, se estiverem fora da pasta

// 1º rode este: só LISTA o que seria transferido (não muda nada)
function listar() { const ids = coletar_(); Logger.log(ids.length + ' itens'); ids.forEach(i => Logger.log(DriveApp.getFileById(i.id) ? i.nome : i.id)); }

// 2º rode este: propõe a transferência de tudo (sem enviar e-mail de notificação)
function propor() {
  const ids = coletar_(); let ok = 0, erro = [];
  ids.forEach(i => { try { Drive.Permissions.create({ role: 'writer', type: 'user', emailAddress: NOVO_DONO, pendingOwner: true }, i.id, { sendNotificationEmail: false }); ok++; } catch (e) { erro.push(i.nome + ': ' + e.message); } });
  Logger.log(ok + ' propostos. Erros: ' + erro.length); erro.forEach(x => Logger.log(x));
}

function coletar_() {
  const out = [], eu = Session.getEffectiveUser().getEmail();
  const visitar = pasta => {
    if (pasta.getOwner() && pasta.getOwner().getEmail() === eu) out.push({ id: pasta.getId(), nome: '[pasta] ' + pasta.getName() });
    const f = pasta.getFiles(); while (f.hasNext()) { const a = f.next(); if (a.getOwner() && a.getOwner().getEmail() === eu) out.push({ id: a.getId(), nome: a.getName() }); }
    const s = pasta.getFolders(); while (s.hasNext()) visitar(s.next());
  };
  visitar(DriveApp.getFolderById(PASTA_RAIZ));
  EXTRAS.forEach(id => { try { const a = DriveApp.getFileById(id); if (!out.some(x => x.id === id)) out.push({ id, nome: a.getName() }); } catch (e) {} });
  return out;
}
```

### Parte 2 — na conta COMUM (aceita tudo)
```javascript
function aceitarTudo() {
  const eu = Session.getEffectiveUser().getEmail().toLowerCase(); let ok = 0, erro = [];
  let pagina;
  do {
    const r = Drive.Files.list({ q: "sharedWithMe and trashed = false", fields: 'nextPageToken, files(id,name)', pageSize: 200, pageToken: pagina });
    (r.files || []).forEach(f => {
      try {
        const p = (Drive.Permissions.list(f.id, { fields: 'permissions(id,emailAddress,pendingOwner)' }).permissions || [])
          .filter(x => (x.emailAddress || '').toLowerCase() === eu && x.pendingOwner)[0];
        if (!p) return;
        Drive.Permissions.update({ role: 'owner' }, f.id, p.id, { transferOwnership: true }); ok++;
      } catch (e) { erro.push(f.name + ': ' + e.message); }
    });
    pagina = r.nextPageToken;
  } while (pagina);
  Logger.log(ok + ' aceitos. Erros: ' + erro.length); erro.forEach(x => Logger.log(x));
}
```
Depois: no Drive da conta comum, a pasta raiz aparece em "Compartilhados comigo" → Organizar → **Adicionar atalho** ou **Mover** para "Meu Drive". A estrutura de subpastas vem junto.
