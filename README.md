# ICER Chapecó — site estático

Versão pública do site, independente da API e do MongoDB. O conteúdo é mantido neste repositório; horários, endereço e contato devem ser confirmados antes da publicação. A galeria aponta para o Google Drive. Login, formulários e postagens dinâmicas não estão disponíveis.

O site usa uma paleta clara. O Início reúne Sobre nós e Contato; Galeria e Apps compartilham outra página no menu. Cultos e História continuam em páginas próprias, com transição lateral. A rolagem funciona normalmente dentro de cada página, e a animação respeita a preferência do dispositivo por movimento reduzido.
Na página inicial e em Cultos, as fotos podem ser ampliadas ao clicar ou tocar. Quando há várias fotos, a apresentação continua no visualizador, respeitando a preferência por movimento reduzido. A Galeria apresenta um mosaico e um botão de acesso ao Google Drive.
Ao clicar em História no menu, Movimento dos Irmãos apresenta uma linha do tempo com imagens, locais quando disponíveis e detalhes expansíveis. A opção Nossa História está desativada enquanto seu conteúdo não estiver disponível.

## Desenvolvimento

```powershell
npm ci
npm run dev
```

Para testar o build de produção, execute `npm run build` e `npm run preview`. Para executar os testes, instale o navegador com `npm run test:install` e execute `npm test`.

O conteúdo e os estilos estão em `static-site/`. A seção Apps reúne a Coletânea de Louvor, a Bíblia Aletos Strong e Hinos & Cânticos; seus nomes, descrições e links são mantidos manualmente. A página de história usa os dados em `src/components/historia/history/`. As fotos da capa e dos cultos estão em `public/images/igreja/`; sua ordem e os tempos da apresentação ficam em `static-site/site-media.json`. Elas são uma cópia estática das imagens públicas do site original, não são sincronizadas automaticamente.

Os ícones da Bíblia Strong e de Hinos e Cânticos em `public/images/apps/` foram obtidos das respectivas páginas oficiais no Google Play: [Bíblia Strong](https://play.google.com/store/apps/details?id=com.labmcs.freebibliastrong) e [Hinos e Cânticos](https://play.google.com/store/apps/details?id=br.com.ace.hc). As cópias locais não são atualizadas automaticamente.

Os ícones de Google Maps, WhatsApp e Instagram em `public/images/contato/` são do [Simple Icons](https://simpleicons.org/), distribuídos sob [CC0](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md). O cartão de WhatsApp usa o número cadastrado no contato.

## GitHub Pages

Em **Settings → Pages**, selecione **GitHub Actions** como fonte. O workflow publica os pushes na branch `main` e pode ser executado manualmente pela aba **Actions**. O build é gerado em `dist-pages/` e usa caminhos relativos, compatíveis com o endereço do repositório no GitHub Pages ou um domínio próprio.
