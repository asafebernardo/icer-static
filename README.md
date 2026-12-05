# ICER Chapecó — site estático

Versão pública do site, independente da API e do MongoDB. O conteúdo é mantido neste repositório; horários, endereço e contato devem ser confirmados antes da publicação. A galeria aponta para o Google Drive. Login, formulários e postagens dinâmicas não estão disponíveis.

## Desenvolvimento

```powershell
npm ci
npm run dev
```

Para testar o build de produção, execute `npm run build` e `npm run preview`. Para executar os testes, instale o navegador com `npm run test:install` e execute `npm test`.

O conteúdo e os estilos estão em `static-site/`. A página de história usa os dados em `src/components/historia/history/` e as imagens estão em `public/`; a foto de capa do site original ainda não foi incorporada.

## GitHub Pages

Em **Settings → Pages**, selecione **GitHub Actions** como fonte. O workflow publica os pushes na branch `main` e pode ser executado manualmente pela aba **Actions**. O build é gerado em `dist-pages/` e usa caminhos relativos, compatíveis com o endereço do repositório no GitHub Pages ou um domínio próprio.
