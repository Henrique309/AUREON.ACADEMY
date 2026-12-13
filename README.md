# AUREON Academy Enterprise

Aplicação administrativa privada com frontend PWA, backend Node.js/Express, SQLite, sessão administrativa, cadastro de alunos/cursos, emissão manual e impressão de certificados.

## Requisitos
- Node.js 20 ou superior
- Hospedagem que execute Node.js e ofereça **armazenamento persistente** para `DATA_DIR`
- HTTPS obrigatório em produção

## Instalação local
1. Extraia o ZIP.
2. Instale Node.js 20+.
3. No diretório do projeto, execute `npm install`.
4. Defina as variáveis de ambiente `SESSION_SECRET`, `ADMIN_ACCESS_CODE` e `ADMIN_PASSWORD` (mínimo 12 caracteres).
5. Execute `npm run init-admin`.
6. Execute `npm start` e abra `http://localhost:3000`.

No Windows PowerShell, por exemplo:
```powershell
$env:SESSION_SECRET="gere-um-segredo-longo-e-aleatorio"
$env:ADMIN_ACCESS_CODE="SEU-CODIGO"
$env:ADMIN_PASSWORD="SENHA-FORTE-COM-12-OU-MAIS"
npm run init-admin
npm start
```

## Publicação
Não publique somente em GitHub Pages: ele hospeda arquivos estáticos e não executa este servidor nem o banco SQLite. Escolha um serviço que rode Node.js e mantenha um volume/disco persistente. Configure as variáveis acima no painel da hospedagem e defina `DATA_DIR` para o diretório persistente. Configure HTTPS. Não envie `.env`, banco de dados ou credenciais ao GitHub.

## Funcionalidades
- Login administrativo com hash bcrypt e limitação de tentativas.
- Sessões guardadas em SQLite.
- Cadastro e exclusão de alunos e cursos.
- Campo de e-mail com fallback “Não Se Aplica”.
- Emissão manual com código de autenticidade.
- Certificado A4 horizontal pronto para impressão/salvar em PDF.
- Backup JSON dos registros.
- Manifest e service worker para instalação PWA.

## Limitações importantes
Esta é uma base funcional de aplicação, mas ainda requer configuração e teste no ambiente de hospedagem antes de uso real. O PWA mantém apenas a estrutura básica em cache; operações administrativas exigem conexão. O backup exportado não substitui cópias automáticas externas. O certificado contém código gerado, mas não há página pública de validação implementada. O app não oferece múltiplos perfis, recuperação automática de senha ou envio de e-mail.
