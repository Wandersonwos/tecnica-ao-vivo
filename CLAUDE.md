# Técnica ao Vivo: guia para continuar o desenvolvimento

PWA sem build que conta repetições e avalia a execução pela câmera. Leia antes o `README.md`,
`docs/NOVO-EXERCICIO.md` e `docs/REFERENCIAS.md`. Converse com o usuário em português do Brasil.

## Regras do projeto

- **O repositório é público** (o Pages gratuito exige isso). Não grave aqui nomes, altura, peso, cargas,
  treinos por pessoa, credenciais nem vídeos de pessoas. Perfis e ajustes ficam no `localStorage` do aparelho.
- Nenhum vídeo sai do celular. A CSP `connect-src 'self'` do `index.html` garante isso; não a afrouxe.
- Na dúvida, "não avaliada". Nunca aprovar o que não foi visto, e dizer na tela o que o exercício não permite avaliar (`notSeen`).
- Um módulo por exercício. Pesquisar referências antes de definir limites, registrar em `docs/REFERENCIAS.md`
  o que é da fonte e o que é escolha do app, e dizer o que foi lido só no resumo.
- Não copiar código sem licença.
- Speediance por MCP: só leitura (`saved_workouts`, `saved_workout_detail`, `scheduled_workouts`). Não alterar treinos nem perfis.
- Treinos e links ficam em `privado/`, que o Git ignora. Antes de cada commit, confira com `git status` que nada dali entrou.

## Testar

- `npm test`: esqueleto sintético, sem câmera. Todo exercício novo precisa de casos bons, de cada defeito e de ponto tapado.
- `ferramentas/manequim.py` gera um vídeo com ângulos conhecidos e `ferramentas/navegador.cjs` passa esse vídeo pelo app com o modelo real.
- O usuário testou no Android dele e o básico funciona. Falta ele confirmar a correção do calcanhar (`Rep.heelRise`) e a troca de lente (`js/camera.js`).

## Binários

`vendor/`, `models/` e os PNG de `icons/` são gerados pela Action `binarios.yml`, que confere `SHA256SUMS`.
Para mudar a versão do MediaPipe: altere a Action, o `SHA256SUMS` e o nome do cache `BIG` em `sw.js`.

## Estado

Prontos, de lado: agachamento com barra atrás, terra romeno, a parte 1a (sem carga, goblet, caixa, passada) e quatro da parte 1b (remada curvada, rosca direta, tríceps na corda, puxada com braços estendidos).

Treino do dia:

- `js/core/treino.js`: formato do link, validação e lista de séries. `js/core/guia.js`: conduz o treino sem toque. `js/dia.js`: tela inicial.
- `js/nomes.js`: nome em inglês da máquina → módulo e nome em português.
- Novo link: ler `scheduled_workouts` e `saved_workout_detail` dos dois perfis, atualizar `privado/treinos.json` (sem cargas) e rodar `ferramentas/gerar-link.mjs`.
- Falta o usuário confirmar no celular: o sinal do braço, os tempos de aviso e preparo no início de `guia.js`, se o
  relógio acompanha o da máquina e os oito exercícios novos.

## Próximo passo: mais exercícios

Os nomes foram confirmados no MCP. Acrescente em partes, para o usuário testar cada uma no celular: pesquisar, criar o
módulo, testar, registrar as referências. A classificação é uma previsão, ainda sem pesquisa.

| Parte | Exercícios (nome na máquina) | O que falta no núcleo |
|---|---|---|
| 1b. Em pé, de lado, braços (restam) | Standing Dual-Handle Chest Press, Dual-Handle Thruster | Nada: `bracos.js`, `points` e `counts` já existem |
| 2. De frente | Standing Dual-Handle Lateral Raise, Bent-Over Dual-Handle Reverse Fly, Standing Tricep Rope Face Pull (Rear Delts), Kneeling Barbell Lat Pulldown, Seated Dual-Handle Lat Pulldown | Vista de frente (hoje `naoLateral` recusa) e medidas dos dois lados. Exige virar o corpo ou mudar o celular no meio do treino: ver antes se a vista de lado basta |
| 3. Banco e chão | Barbell Bench Press, Incline Barbell Bench Press, Barbell Narrow Grip Bench Press, Seated Barbell Shoulder Press, Seated Alternating Shoulder Press, Belt Hip Thrust, Supine Hip Thrust, Mat Shoulder Bridg, Bridge With Leg Extension, Dead Bug, Bird Dog, Kneeling Tricep Rope Crunch, Mat Side-Lying Clam, Mat Side-Leg Lift, Mat Lying Toe Taps, Mat Single-Leg Circle | Posição inicial sentada ou deitada: usar `startPose` |
| 4. Parados | Bodyweight Plank, Mat Side Knee Plank, Pallof Press, Dynamic Downward Dog with Heel Raises e os alongamentos (Chest, Triceps, Shoulder, Lat, Standing Quad, Hamstring, Hip Flexor, Glutes, Spinal) | Avaliar postura durante o tempo; o cronômetro já existe em `guia.js` |
| 5. Só guiados, sem nota | Standing Cable External Rotation, Standing Horizontal Woodchops, Mat Cat & Cow, Dynamic Shoulder Circles, Dynamic Standing Hip Circles, Mat Knee Pressure, Mat Open Book, Mat Standing Roll Down & Up, Mat Scapula Isolation, Mat Low Swan, Mat Mermaid, Punch With Speed, Dynamic Whole Body Rotation (Boxing), Sprinter Arm Swing | Nada: já funcionam no treino guiado. A câmera não mede bem rotação nem coluna |

Também previsto, depois do mapeamento do corpo: vozes gravadas no lugar da voz do aparelho. O usuário gera os áudios num
site a partir de uma lista de frases (já fez isso em outro projeto); falta listar as falas fixas, os números e os nomes de `nomes.js`.

Também previsto: limites separados por perfil. `settings.limits` hoje é único; migre sem perder os ajustes já feitos.
