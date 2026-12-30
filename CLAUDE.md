# Técnica ao Vivo: guia para continuar o desenvolvimento

PWA sem build que conta repetições e avalia a execução pela câmera. Leia antes o `README.md`,
`docs/NOVO-EXERCICIO.md` e `docs/REFERENCIAS.md`. Converse com o usuário em português do Brasil.

## Regras do projeto

- **O repositório é público** (o Pages gratuito exige isso). Não grave aqui nomes, altura, peso, cargas,
  treinos por pessoa, credenciais nem vídeos de pessoas. Única exceção, escolhida pelo usuário: `dados/treinos.json`, cifrado. Perfis e ajustes ficam no `localStorage` do aparelho.
- Nenhum vídeo sai do celular. A CSP `connect-src 'self'` do `index.html` garante isso; não a afrouxe.
- Na dúvida, "não avaliada". Nunca aprovar o que não foi visto, e dizer na tela o que o exercício não permite avaliar (`notSeen`).
- Um módulo por exercício. Pesquisar referências antes de definir limites, registrar em `docs/REFERENCIAS.md`
  o que é da fonte e o que é escolha do app, e dizer o que foi lido só no resumo.
- Não copiar código sem licença.
- Speediance por MCP: só leitura (`saved_workouts`, `saved_workout_detail`, `scheduled_workouts`). Não alterar treinos nem perfis.
- Os treinos abertos e o código que os decifra ficam em `privado/`, que o Git ignora. Antes de cada commit, confira com `git status` que nada dali entrou.

## Testar

- `npm test`: esqueleto sintético, sem câmera. Todo exercício novo precisa de casos bons, de cada defeito e de ponto tapado.
- `ferramentas/manequim.py` gera um vídeo com ângulos conhecidos e `ferramentas/navegador.cjs` passa esse vídeo pelo app com o modelo real.
- O usuário testou no Android dele e o básico funciona. Falta ele confirmar a correção do calcanhar (`Rep.heelRise`) e a troca de lente (`js/camera.js`).

## Binários

`vendor/`, `models/` e os PNG de `icons/` são gerados pela Action `binarios.yml`, que confere `SHA256SUMS`.
Para mudar a versão do MediaPipe: altere a Action, o `SHA256SUMS` e o nome do cache `BIG` em `sw.js`.

## Estado

Prontos: os 36 módulos de `js/exercises/index.js` (partes 1a, 1b e 2 completas, da parte 4 as duas pranchas, o Pallof press e o cachorro, e a parte 3 menos o Mat Single-Leg Circle: os supinos, o desenvolvimento sentado, as elevações de quadril, os abdominais na corda, o desenvolvimento alternado, o dead bug, o bird dog, os toques de ponta de pé, a ponte com extensão de perna, a elevação lateral da perna e a concha).

Treino do dia:

- `js/core/treino.js`: cifra, validação e lista de séries. `js/core/guia.js`: conduz o treino sem toque. `js/dia.js`: tela inicial (perfil → lista por data → exercícios).
- A máquina já conta e marca as pausas: no treino guiado a voz só diz correções, próximo exercício e quando virar.
- `js/nomes.js`: nome em inglês da máquina → módulo e nome em português.
- Atualizar treinos, quando o usuário pedir: ler `scheduled_workouts` e `saved_workout_detail` dos dois perfis (o conteúdo muda mesmo com o nome igual),
  atualizar `privado/treinos.json` (sem cargas), rodar `node ferramentas/gerar-treinos.mjs` e publicar. Não apagar `privado/codigo.txt` nem `dados/treinos.json`: o sal e o código têm de continuar os mesmos.
- Falta o usuário confirmar no celular: o sinal do braço, os tempos de aviso e preparo no início de `guia.js`, se o
  relógio acompanha o da máquina, se a máquina conta por lado ou por par (`perCount`) e os trinta e quatro exercícios novos.

## Próximo passo

O mapeamento chegou ao fim do que a câmera mede com confiança. Antes de acrescentar mais, o usuário precisa testar no celular.
Para um exercício novo: pesquisar, criar o módulo, testar com o manequim, registrar as referências.

Ficam só guiados, sem nota (já funcionam no treino guiado):

- **Medido e reprovado:** Standing Quad Stretch. Com a canela dobrada atrás da coxa, o modelo inventa uma perna esticada (completo e leve).
- **Falta saber a variante que a máquina mostra** (perguntar ao usuário): Hamstring, Hip Flexor, Glutes, Lat, Chest, Shoulder, Triceps e Spinal Stretch.
  Cuidado: por tempo, se a posição inicial não bater, o relógio só começa depois de `BLIND_START_S`. Avaliar no palpite piora o treino guiado.
- **Rotação, coluna ou fora do plano da imagem:** Standing Cable External Rotation, Standing Horizontal Woodchops, Mat Cat & Cow, Dynamic Shoulder Circles,
  Dynamic Standing Hip Circles, Mat Knee Pressure, Mat Open Book, Mat Standing Roll Down & Up, Mat Scapula Isolation, Mat Low Swan, Mat Mermaid,
  Mat Single-Leg Circle, Punch With Speed, Dynamic Whole Body Rotation (Boxing), Sprinter Arm Swing.

Também previsto, depois do mapeamento do corpo: vozes gravadas no lugar da voz do aparelho. O usuário gera os áudios num
site a partir de uma lista de frases (já fez isso em outro projeto); falta listar as falas fixas, os números e os nomes de `nomes.js`.

Também previsto: limites separados por perfil. `settings.limits` hoje é único; migre sem perder os ajustes já feitos.
